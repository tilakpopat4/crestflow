import { User } from 'firebase/auth';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  PortfolioWorkItem,
  PublicPortfolioProfile,
  PublicPortfolioResponse,
} from '../types/portfolio';
import { normalizePortfolioUsername, validatePortfolioUsername } from '../shared/portfolioValidation';
import { safeReadJson } from './safeJson';
import { handleFirestoreError, OperationType } from './firestoreError';
import {
  buildCleanWorkDoc,
  loadOwnerPortfolioFromFirestore,
  loadPublicPortfolioFromFirestore,
  saveOwnerPortfolioToFirestore,
} from './portfolioFirestoreFallback';
import {
  detectFirebaseProjectMismatch,
  FirebaseProjectMismatch,
  isDirectFirestoreFallbackAllowed,
  isProductionSiteOrigin,
  PortfolioProjectMismatchError,
  rethrowIfFallbackForbidden,
  throwWorkerApiError,
  WorkerErrorBody,
} from './portfolioParity';

export { detectFirebaseProjectMismatch, isDirectFirestoreFallbackAllowed, PortfolioProjectMismatchError };
export type { FirebaseProjectMismatch };

/**
 * Calls a portfolio Worker API endpoint with a Firebase ID token, automatically
 * force-refreshing the token once if the server responds with HTTP 401.
 */
export async function fetchPortfolioApiWithAuth(
  user: User,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const sendWithToken = async (forceRefresh: boolean): Promise<Response> => {
    const token = await user.getIdToken(forceRefresh);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return fetch(url, { cache: 'no-store', ...init, headers });
  };

  const firstRes = await sendWithToken(false);
  if (firstRes.status !== 401) return firstRes;
  try {
    return await sendWithToken(true);
  } catch {
    return firstRes;
  }
}

/**
 * Loads the authenticated paid subscriber's portfolio and works.
 * Surfaces Firebase project mismatches explicitly instead of silently reading a different project.
 */
export async function loadOwnerPortfolio(
  user: User,
  preferredHandle?: string,
): Promise<{
  profile: PublicPortfolioProfile | null;
  works: PortfolioWorkItem[];
  handle: string;
  projectMismatch?: FirebaseProjectMismatch | null;
}> {
  const normalizedPreferred = preferredHandle ? normalizePortfolioUsername(preferredHandle) : '';
  const queryParam = normalizedPreferred ? `?handle=${encodeURIComponent(normalizedPreferred)}` : '';

  try {
    const res = await fetchPortfolioApiWithAuth(user, `/api/portfolio/me${queryParam}`);
    const json = await safeReadJson<
      WorkerErrorBody & { success?: boolean; profile?: PublicPortfolioProfile | null; works?: PortfolioWorkItem[]; handle?: string }
    >(res);
    if (res.ok && json?.success) {
      return {
        profile: json.profile || null,
        works: Array.isArray(json.works) ? json.works : [],
        handle: json.handle || json.profile?.username || '',
        projectMismatch: detectFirebaseProjectMismatch(json.firebaseProjectId, json.firebaseDatabaseId),
      };
    }
    if (!isDirectFirestoreFallbackAllowed(res.status)) {
      throwWorkerApiError(res.status, json, 'Unable to load portfolio from the API server.');
    }
  } catch (err: unknown) {
    rethrowIfFallbackForbidden(err);
  }

  return loadOwnerPortfolioFromFirestore(user, normalizedPreferred || undefined);
}

/**
 * Saves the authenticated paid subscriber's portfolio profile under a validated
 * lowercase alphanumeric username, blocking silent cross-project fallback saves.
 */
export async function saveOwnerPortfolio(
  user: User,
  handle: string,
  profile: PublicPortfolioProfile,
  previousHandle?: string,
): Promise<PublicPortfolioProfile> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) throw new Error(check.error || 'Invalid portfolio username.');

  try {
    const res = await fetchPortfolioApiWithAuth(user, '/api/portfolio/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...profile,
        username: check.handle,
        previousHandle: previousHandle || undefined,
        userId: user.uid,
      }),
    });
    const json = await safeReadJson<WorkerErrorBody & { success?: boolean; profile?: PublicPortfolioProfile }>(res);
    if (res.ok && json?.success) {
      const mismatch = detectFirebaseProjectMismatch(json.firebaseProjectId, json.firebaseDatabaseId);
      if (mismatch) throw new PortfolioProjectMismatchError(mismatch);
      return json.profile || { ...profile, username: check.handle };
    }
    if (!isDirectFirestoreFallbackAllowed(res.status)) {
      throwWorkerApiError(res.status, json, 'Could not save portfolio right now.');
    }
  } catch (err: unknown) {
    rethrowIfFallbackForbidden(err);
  }

  return saveOwnerPortfolioToFirestore(user, check.handle, profile, previousHandle);
}

/**
 * Saves a single portfolio work sample, refusing silent cross-project fallbacks on 401/403.
 */
export async function saveOwnerWork(
  user: User,
  handle: string,
  item: PortfolioWorkItem,
): Promise<PortfolioWorkItem> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) throw new Error(check.error || 'Invalid portfolio username.');

  try {
    const res = await fetchPortfolioApiWithAuth(user, '/api/portfolio/works', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: check.handle, work: item }),
    });
    const json = await safeReadJson<WorkerErrorBody & { success?: boolean; work?: PortfolioWorkItem }>(res);
    if (res.ok && json?.success) {
      const mismatch = detectFirebaseProjectMismatch(json.firebaseProjectId, json.firebaseDatabaseId);
      if (mismatch) throw new PortfolioProjectMismatchError(mismatch);
      return json.work || item;
    }
    if (!isDirectFirestoreFallbackAllowed(res.status)) {
      throwWorkerApiError(res.status, json, 'Could not save work sample right now.');
    }
  } catch (err: unknown) {
    rethrowIfFallbackForbidden(err);
  }

  const cleanWork = buildCleanWorkDoc(item, user.uid);
  const workPath = `publicProfiles/${check.handle}/works/${cleanWork.id}`;
  try {
    await setDoc(doc(db, 'publicProfiles', check.handle, 'works', cleanWork.id), cleanWork);
    return cleanWork;
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    try {
      handleFirestoreError(err, OperationType.WRITE, workPath);
    } catch {
      throw new Error(
        rawMsg.toLowerCase().includes('permission')
          ? 'Portfolio works require an active paid CrestFlow Pro subscription.'
          : rawMsg || 'Could not save work sample right now.',
      );
    }
  }
}

/**
 * Deletes a portfolio work sample, refusing silent cross-project fallbacks on 401/403.
 */
export async function deleteOwnerWork(user: User, handle: string, workId: string): Promise<void> {
  const check = validatePortfolioUsername(handle);
  if (!check.valid) throw new Error(check.error || 'Invalid portfolio username.');

  try {
    const res = await fetchPortfolioApiWithAuth(
      user,
      `/api/portfolio/works/${encodeURIComponent(workId)}?handle=${encodeURIComponent(check.handle)}`,
      { method: 'DELETE' },
    );
    const json = await safeReadJson<WorkerErrorBody & { success?: boolean }>(res);
    if (res.ok && json?.success) return;
    if (!isDirectFirestoreFallbackAllowed(res.status)) {
      throwWorkerApiError(res.status, json, 'Failed to delete work sample.');
    }
  } catch (err: unknown) {
    rethrowIfFallbackForbidden(err);
  }

  try {
    await deleteDoc(doc(db, 'publicProfiles', check.handle, 'works', workId));
  } catch (err: unknown) {
    try {
      handleFirestoreError(err, OperationType.DELETE, `publicProfiles/${check.handle}/works/${workId}`);
    } catch {
      throw new Error('Failed to delete work sample.');
    }
  }
}

/**
 * Loads a published public portfolio strictly by validated lowercase alphanumeric username with no-store freshness.
 */
export async function loadPublicPortfolio(identifier: string): Promise<PublicPortfolioResponse | null> {
  const check = validatePortfolioUsername(identifier);
  if (!check.valid) return null;

  try {
    const res = await fetch(`/api/public/portfolio/${encodeURIComponent(check.handle)}`, { cache: 'no-store' });
    const json = await safeReadJson<PublicPortfolioResponse & { error?: string }>(res);
    if (res.ok && json?.success && json.profile) {
      return json;
    }
    if (json && (json.success === false || typeof json.error === 'string')) {
      return null;
    }
    if (!isDirectFirestoreFallbackAllowed(res.status)) {
      return null;
    }
  } catch {
    if (isProductionSiteOrigin()) return null;
  }

  return loadPublicPortfolioFromFirestore(check.handle);
}

/**
 * Syncs an updated profile photo to the user's existing publicProfiles/{handle} document.
 */
export async function syncPortfolioAvatar(
  user: User,
  handle: string,
  photoURL: string,
): Promise<void> {
  const normalized = normalizePortfolioUsername(handle);
  const cleanPhoto = typeof photoURL === 'string' ? photoURL.trim().slice(0, 250000) : '';

  try {
    const res = await fetchPortfolioApiWithAuth(user, '/api/portfolio/sync-avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: normalized, photoURL: cleanPhoto }),
    });
    if (res.ok || !isDirectFirestoreFallbackAllowed(res.status)) return;
  } catch {
    if (isProductionSiteOrigin()) return;
  }

  const check = validatePortfolioUsername(normalized);
  if (!check.valid) return;
  try {
    const profileRef = doc(db, 'publicProfiles', check.handle);
    const snap = await getDoc(profileRef);
    if (!snap.exists()) return;
    const data = snap.data() as Partial<PublicPortfolioProfile>;
    if (data.userId && data.userId !== user.uid) return;
    await setDoc(profileRef, { photoURL: cleanPhoto, updatedAt: Date.now() }, { merge: true });
  } catch {
    // Best-effort sync in preview; non-Pro users or uncreated portfolios simply skip
  }
}
