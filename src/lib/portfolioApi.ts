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
    return fetch(url, { ...init, headers });
  };

  const firstRes = await sendWithToken(false);
  if (firstRes.status !== 401) {
    return firstRes;
  }

  try {
    return await sendWithToken(true);
  } catch {
    return firstRes;
  }
}

function shouldFallbackFromWorkerStatus(status: number): boolean {
  return status === 401 || status === 404 || status >= 500;
}

/**
 * Loads the authenticated paid subscriber's portfolio and works.
 * Tries the Worker API first and falls back transparently to Firestore when unavailable.
 */
export async function loadOwnerPortfolio(
  user: User,
  preferredHandle?: string,
): Promise<{ profile: PublicPortfolioProfile | null; works: PortfolioWorkItem[]; handle: string }> {
  const normalizedPreferred = preferredHandle ? normalizePortfolioUsername(preferredHandle) : '';
  const queryParam = normalizedPreferred ? `?handle=${encodeURIComponent(normalizedPreferred)}` : '';

  try {
    const res = await fetchPortfolioApiWithAuth(user, `/api/portfolio/me${queryParam}`);
    const json = await safeReadJson<{
      success?: boolean;
      profile?: PublicPortfolioProfile | null;
      works?: PortfolioWorkItem[];
      handle?: string;
    }>(res);
    if (res.ok && json?.success) {
      return {
        profile: json.profile || null,
        works: Array.isArray(json.works) ? json.works : [],
        handle: json.handle || json.profile?.username || '',
      };
    }
  } catch {
    // Fall back to direct Firestore read
  }

  return loadOwnerPortfolioFromFirestore(user, normalizedPreferred || undefined);
}

/**
 * Saves the authenticated paid subscriber's portfolio profile under a validated
 * lowercase alphanumeric username, migrating works if the handle changed.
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
    const json = await safeReadJson<{ success?: boolean; profile?: PublicPortfolioProfile; error?: string }>(res);
    if (res.ok && json?.success) {
      return json.profile || { ...profile, username: check.handle };
    }
    if (json?.error && !shouldFallbackFromWorkerStatus(res.status)) {
      throw new Error(json.error);
    }
  } catch (err: any) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  return saveOwnerPortfolioToFirestore(user, check.handle, profile, previousHandle);
}

/**
 * Saves a single portfolio work sample.
 * Tries /api/portfolio/works first and falls back to direct Firestore write when unavailable.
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
    const json = await safeReadJson<{ success?: boolean; work?: PortfolioWorkItem; error?: string }>(res);
    if (res.ok && json?.success) {
      return json.work || item;
    }
    if (json?.error && !shouldFallbackFromWorkerStatus(res.status)) {
      throw new Error(json.error);
    }
  } catch (err: any) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  const cleanWork = buildCleanWorkDoc(item, user.uid);
  const workPath = `publicProfiles/${check.handle}/works/${cleanWork.id}`;
  try {
    await setDoc(doc(db, 'publicProfiles', check.handle, 'works', cleanWork.id), cleanWork);
    return cleanWork;
  } catch (err: any) {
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
 * Deletes a portfolio work sample with Firestore fallback when the Worker API is unavailable.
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
    const json = await safeReadJson<{ success?: boolean; error?: string }>(res);
    if (res.ok && json?.success) return;
    if (json?.error && !shouldFallbackFromWorkerStatus(res.status)) {
      throw new Error(json.error);
    }
  } catch (err: any) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  try {
    await deleteDoc(doc(db, 'publicProfiles', check.handle, 'works', workId));
  } catch (err: any) {
    try {
      handleFirestoreError(err, OperationType.DELETE, `publicProfiles/${check.handle}/works/${workId}`);
    } catch {
      throw new Error('Failed to delete work sample.');
    }
  }
}

/**
 * Loads a published public portfolio strictly by validated lowercase alphanumeric username.
 * Random-ID portfolioLinks are disabled and no longer resolved.
 */
export async function loadPublicPortfolio(identifier: string): Promise<PublicPortfolioResponse | null> {
  const check = validatePortfolioUsername(identifier);
  if (!check.valid) return null;

  try {
    const res = await fetch(`/api/public/portfolio/${encodeURIComponent(check.handle)}`);
    const json = await safeReadJson<PublicPortfolioResponse>(res);
    if (res.ok && json?.success && json.profile) {
      return json;
    }
    if (json && json.success === false) {
      return null;
    }
  } catch {
    // Fall back to Firestore direct read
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
    if (res.ok) return;
  } catch {
    // Fall back to direct Firestore update when Worker is unavailable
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
    // Best-effort sync; non-Pro users or uncreated portfolios simply skip
  }
}
