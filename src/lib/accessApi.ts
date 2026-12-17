import { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { TRIAL_DURATION_DAYS } from '../shared/pricing';
import { EntitlementSnapshot, normalizeEntitlementPayload, writeCachedEntitlement } from './accessState';
import { handleFirestoreError, OperationType } from './firestoreError';
import { safeReadJson } from './safeJson';
import { getDeviceTrialSignals, hasLocalDeviceTrialClaimed, markLocalDeviceTrialClaimed } from './deviceId';

export interface ServerAccessSyncResult {
  snapshot: EntitlementSnapshot;
  clockOffsetMs: number | null;
  recurringPlansConfigured?: boolean;
  duePayment: boolean;
}

/**
 * Fetches server-computed entitlement state from /api/me for clock-skew calibration
 * and fallback sync when Firestore onSnapshot is unavailable.
 */
export async function fetchServerEntitlement(user: User): Promise<ServerAccessSyncResult | null> {
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await safeReadJson<Record<string, unknown>>(res);
    if (!data) return null;
    const serverMs = typeof data.serverNow === 'string' ? Date.parse(data.serverNow) : NaN;
    const clockOffsetMs = Number.isFinite(serverMs) ? serverMs - Date.now() : null;
    const snapshot = normalizeEntitlementPayload(data, user.uid);
    writeCachedEntitlement(user.uid, snapshot);
    return {
      snapshot,
      clockOffsetMs,
      recurringPlansConfigured:
        typeof data.recurringPlansConfigured === 'boolean' ? data.recurringPlansConfigured : undefined,
      duePayment: Boolean(data.duePayment),
    };
  } catch {
    return null;
  }
}

/**
 * Atomically activates a one-time 7-day Pro free trial directly in Firestore
 * by committing `entitlements/{uid}` and `trialClaims/{uid}` in a single batch.
 */
async function activateTrialDirectInFirestore(
  user: User,
): Promise<{ ok: true; snapshot: EntitlementSnapshot } | { ok: false; error: string }> {
  const uid = user.uid;
  const entRef = doc(db, 'entitlements', uid);
  const claimRef = doc(db, 'trialClaims', uid);

  try {
    if (await hasLocalDeviceTrialClaimed()) {
      return { ok: false, error: 'A 7-day free trial has already been claimed on this device. Please choose a paid plan.' };
    }
    const existingSnap = await getDoc(entRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      const existingNorm = normalizeEntitlementPayload(existingData, uid);
      if (
        (existingNorm.status === 'active' || existingNorm.status === 'trialing' || existingNorm.status === 'grace') &&
        existingNorm.validUntilMs &&
        existingNorm.validUntilMs > Date.now()
      ) {
        writeCachedEntitlement(uid, existingNorm);
        return { ok: true, snapshot: existingNorm };
      }
      if (existingNorm.trialUsed) {
        return { ok: false, error: 'Free trial already claimed for this account.' };
      }
    }

    const nowMs = Date.now();
    const validUntilMs = nowMs + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;

    const batch = writeBatch(db);
    batch.set(entRef, {
      userId: uid,
      status: 'trialing',
      plan: 'pro_trial',
      billingCycle: 'trial',
      validUntil: Timestamp.fromMillis(validUntilMs),
      trialStartedAt: serverTimestamp(),
      trialUsed: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(claimRef, {
      claimedByUid: uid,
      claimedAt: serverTimestamp(),
    });
    await batch.commit();

    const snapshot = normalizeEntitlementPayload(
      {
        userId: uid,
        status: 'trialing',
        plan: 'pro_trial',
        billingCycle: 'trial',
        validUntil: new Date(validUntilMs).toISOString(),
        trialStartedAt: new Date(nowMs).toISOString(),
        trialUsed: true,
      },
      uid,
    );
    writeCachedEntitlement(uid, snapshot);
    markLocalDeviceTrialClaimed();
    return { ok: true, snapshot };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `entitlements/${uid}`);
    } catch {
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (rawMsg.toLowerCase().includes('permission')) {
        return {
          ok: false,
          error: 'Free trial is unavailable (already claimed or email verification required).',
        };
      }
      return { ok: false, error: 'Could not activate free trial right now. Please try again.' };
    }
  }
}

export async function postActivateTrial(
  user: User,
): Promise<{ ok: true; snapshot: EntitlementSnapshot } | { ok: false; error: string }> {
  const isFreshTestUser =
    typeof window !== 'undefined' && window.sessionStorage.getItem('cf_always_fresh_user') === '1';
  const signals = await getDeviceTrialSignals();
  if (!isFreshTestUser && (await hasLocalDeviceTrialClaimed())) {
    return {
      ok: false,
      error: 'A 7-day free trial has already been claimed on this device. Please choose a paid plan.',
    };
  }

  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/activate-trial', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(signals),
    });
    const data = await safeReadJson<Record<string, unknown>>(res);
    if (res.ok && data) {
      const snapshot = normalizeEntitlementPayload(data, user.uid);
      writeCachedEntitlement(user.uid, snapshot);
      markLocalDeviceTrialClaimed();
      return { ok: true, snapshot };
    }
    if (data?.code === 'TRIAL_ALREADY_CLAIMED' && typeof data.error === 'string' && data.error.toLowerCase().includes('device')) {
      markLocalDeviceTrialClaimed();
    }
    if (data?.error) {
      return { ok: false, error: String(data.error) };
    }
  } catch {
    // Fall through to direct atomic Firestore trial activation
  }

  return activateTrialDirectInFirestore(user);
}

export async function postCancelSubscription(user: User): Promise<void> {
  const token = await user.getIdToken();
  const res = await fetch('/api/cancel-subscription', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  const data = await safeReadJson<{ error?: string }>(res);
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to cancel subscription.');
  }
}
