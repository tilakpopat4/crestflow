/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { deleteField } from 'firebase/firestore';
import { UserProfile } from '../types';
import { safeStringify, sanitizePayload } from '../hooks/useFirestore';

export const PROTECTED_PROFILE_KEYS = [
  'admin', 'isAdmin', 'is_admin', 'plan', 'entitlement', 'entitlementStatus', 'validUntil',
  'subscriptionPlan', 'subscriptionStatus', 'currentPeriodEnd', 'currentPeriodStart',
  'razorpaySubscriptionId', 'cancelAtPeriodEnd', 'accessUntil', 'trialUsed', 'trialClaimed',
  'trialClaimedAt', 'trialStartedAt', 'trialEndsAt', 'hasHadTrial', 'gstProfile',
] as const;

const PROFILE_MAX_LENGTHS: Record<string, number> = {
  id: 128,
  userId: 128,
  username: 100,
  name: 200,
  email: 200,
  phone: 50,
  upiId: 100,
  paypalHandle: 300,
  cardPaymentLink: 300,
  wiseHandle: 300,
  professionalTitle: 200,
  servicesDescription: 2000,
  freelanceStartDate: 50,
  workExperienceBio: 5000,
  photoURL: 250000,
};

/**
 * Clamps string fields to exact Firestore `isValidProfile` max-length bounds so
 * long pasted inputs never trigger opaque security-rule permission denials.
 */
export function clampProfileStrings(data: Record<string, any>): Record<string, any> {
  const next: Record<string, any> = { ...data };
  for (const [key, maxLen] of Object.entries(PROFILE_MAX_LENGTHS)) {
    if (typeof next[key] === 'string' && next[key].length > maxLen) {
      next[key] = next[key].slice(0, maxLen);
    }
  }
  return next;
}

/**
 * Builds a Firestore-rule-compliant update payload for `profiles/{uid}`.
 * Strips server-protected fields, avoids mutating `createdAt` on existing docs,
 * and omits `username`/`sampleWorks` when unchanged so non-entitled users can still save safely.
 */
export function buildFirestoreProfileUpdate(
  publicFields: Record<string, any>,
  userId: string,
  serverProfile: UserProfile | null,
): Record<string, any> {
  const docData: Record<string, any> = clampProfileStrings(
    sanitizePayload({
      ...publicFields,
      id: userId,
      userId,
      isPublicProfile: true,
      updatedAt: Date.now(),
    }),
  );

  for (const key of PROTECTED_PROFILE_KEYS) {
    delete docData[key];
  }

  if (serverProfile) {
    delete docData.createdAt;
  } else if (typeof docData.createdAt !== 'number') {
    docData.createdAt = Date.now();
  }

  const normalizedIncomingUsername =
    typeof docData.username === 'string' ? docData.username.trim().toLowerCase() : '';
  const existingServerUsername = (serverProfile?.username || '').trim().toLowerCase();

  if (!normalizedIncomingUsername || normalizedIncomingUsername === existingServerUsername) {
    delete docData.username;
  } else {
    docData.username = normalizedIncomingUsername;
  }

  if (
    publicFields.sampleWorks === undefined ||
    safeStringify(publicFields.sampleWorks) === safeStringify(serverProfile?.sampleWorks)
  ) {
    delete docData.sampleWorks;
  } else if (Array.isArray(publicFields.sampleWorks)) {
    docData.sampleWorks = sanitizePayload(publicFields.sampleWorks.slice(0, 20));
  }

  if (typeof publicFields.freelanceStartDate === 'string') {
    const trimmedDate = publicFields.freelanceStartDate.trim();
    if (trimmedDate) {
      docData.freelanceStartDate = trimmedDate.slice(0, 50);
    } else if (serverProfile?.freelanceStartDate) {
      docData.freelanceStartDate = deleteField();
    } else {
      delete docData.freelanceStartDate;
    }
  }

  return sanitizePayload(docData);
}

/**
 * Maps Firestore / network errors into clear, actionable messages for profile forms.
 */
export function formatProfileSaveError(err: any): string {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  if (code === 'permission-denied' || /missing or insufficient permissions/i.test(msg)) {
    return 'Permission denied while saving profile. If you edited your creator handle, an active plan is required; otherwise refresh and try again.';
  }
  if (code === 'unavailable' || /offline|network/i.test(msg)) {
    return 'You appear to be offline. Please check your connection and try saving again.';
  }
  return msg || 'Failed to save changes. Please try again.';
}

export interface ProfileFormSnapshot {
  name: string;
  username: string;
  phone: string;
  upiId: string;
  professionalTitle: string;
  servicesDescription: string;
  geminiApiKey: string;
  freelanceStartDate: string;
  workExperienceBio: string;
  photoURL: string;
}

/**
 * Normalizes a UserProfile + Firebase user fallback into a form snapshot.
 */
export function toProfileSnapshot(
  profile: UserProfile | null,
  displayName: string | null | undefined,
  defaultHandle: string,
): ProfileFormSnapshot {
  return {
    name: profile?.name || displayName || '',
    username: profile?.username || defaultHandle,
    phone: profile?.phone || '',
    upiId: profile?.upiId || '',
    professionalTitle: profile?.professionalTitle || 'Freelancer',
    servicesDescription: profile?.servicesDescription || 'Freelance Services',
    geminiApiKey: profile?.geminiApiKey || '',
    freelanceStartDate: profile?.freelanceStartDate || '',
    workExperienceBio: profile?.workExperienceBio || '',
    photoURL: profile?.photoURL || '',
  };
}

/**
 * Builds a section-scoped profile save payload so saving one section never leaks
 * unsaved edits from another section or mutates untouched creator handles.
 */
export function buildProfileSectionPayload(
  section: string,
  form: ProfileFormSnapshot,
  saved: ProfileFormSnapshot,
  userId: string,
  fallbackName: string | null | undefined,
  fallbackPhoto: string | null | undefined,
  cleanHandle: string,
  overrides: Partial<ProfileFormSnapshot> = {},
): { snapshot: ProfileFormSnapshot; payload: UserProfile } {
  const nextSnap: ProfileFormSnapshot = { ...saved };
  const payload: Record<string, any> = { id: userId, userId, isPublicProfile: true };

  if (section === 'profile') {
    const hasHandleChange = cleanHandle !== (saved.username || '').trim().toLowerCase();
    nextSnap.name = (overrides.name ?? form.name).trim() || fallbackName || 'Creator';
    nextSnap.username = cleanHandle;
    nextSnap.professionalTitle = (overrides.professionalTitle ?? form.professionalTitle).trim() || 'Freelancer';
    nextSnap.freelanceStartDate = (overrides.freelanceStartDate ?? form.freelanceStartDate).trim();
    nextSnap.workExperienceBio = (overrides.workExperienceBio ?? form.workExperienceBio).trim();
    nextSnap.photoURL = (overrides.photoURL ?? form.photoURL).trim();
    Object.assign(payload, {
      name: nextSnap.name,
      professionalTitle: nextSnap.professionalTitle,
      freelanceStartDate: nextSnap.freelanceStartDate,
      workExperienceBio: nextSnap.workExperienceBio,
      photoURL: nextSnap.photoURL || fallbackPhoto || '',
      ...(hasHandleChange ? { username: cleanHandle } : {}),
    });
  } else if (section === 'invoicing') {
    nextSnap.upiId = form.upiId.trim();
    nextSnap.phone = form.phone.trim();
    nextSnap.servicesDescription = form.servicesDescription.trim() || 'Freelance Services';
    Object.assign(payload, {
      upiId: nextSnap.upiId,
      phone: nextSnap.phone,
      servicesDescription: nextSnap.servicesDescription,
    });
  } else if (section === 'ai') {
    nextSnap.geminiApiKey = form.geminiApiKey.trim();
    payload.geminiApiKey = nextSnap.geminiApiKey;
  }

  return { snapshot: nextSnap, payload: payload as UserProfile };
}

