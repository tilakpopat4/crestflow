import { Env } from '../types';
import { jsonResponse } from './subscription';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
} from '../firestore';
import { getEntitlementFromFirestore, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';

const HANDLE_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * GET /api/public-profile?handle=<identifier>
 * Public endpoint returning ONLY an explicit allowlist of sanitized public profile fields
 * from `public_profiles/{handle}` (never falls back to private `profiles/{handle}` or legacy Firebase projects).
 */
export async function handleGetPublicProfile(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const rawHandle = url.searchParams.get('handle')?.trim().toLowerCase() || '';

  if (!rawHandle || !HANDLE_REGEX.test(rawHandle)) {
    return jsonResponse({ error: 'Invalid or missing handle parameter' }, 400, request, env);
  }

  const rawCreds = env.FIREBASE_SERVICE_ACCOUNT;
  const creds = rawCreds ? parseServiceAccount(rawCreds) : null;
  const projectId = creds?.project_id || env.FIREBASE_PROJECT_ID || '';
  if (!projectId) {
    return jsonResponse({ error: 'Service unavailable' }, 503, request, env);
  }
  const databaseId = resolveFirestoreDatabaseId(env);

  let foundProfile: Record<string, any> | null = null;

  try {
    const base = buildFirestoreDocumentsBase(projectId, databaseId);
    const publicUrl = `${base}/public_profiles/${encodeURIComponent(rawHandle)}`;
    const res = await fetch(publicUrl);
    if (res.ok) {
      const doc = (await res.json()) as { fields?: Record<string, any> };
      if (doc.fields) {
        const raw: Record<string, any> = {};
        for (const [k, v] of Object.entries(doc.fields)) {
          raw[k] = fromFirestoreValue(v);
        }
        foundProfile = {
          id: rawHandle,
          userId: typeof raw.userId === 'string' ? raw.userId : undefined,
          username: typeof raw.username === 'string' ? raw.username : rawHandle,
          name: typeof raw.name === 'string' ? raw.name : 'Freelancer',
          professionalTitle: typeof raw.professionalTitle === 'string' ? raw.professionalTitle : '',
          servicesDescription: typeof raw.servicesDescription === 'string' ? raw.servicesDescription : '',
          workExperienceBio: typeof raw.workExperienceBio === 'string' ? raw.workExperienceBio : '',
          photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : '',
          freelanceStartDate: typeof raw.freelanceStartDate === 'string' ? raw.freelanceStartDate : null,
          sampleWorks: Array.isArray(raw.sampleWorks) ? raw.sampleWorks : [],
        };
      }
    }
  } catch (err) {
    console.warn('[PublicProfile] public_profiles fetch error:', err);
  }

  if (!foundProfile) {
    return jsonResponse({ error: 'Profile not found' }, 404, request, env);
  }

  let acceptingRequests = true;
  if (creds && foundProfile.userId) {
    try {
      const ent = await getEntitlementFromFirestore(creds, String(foundProfile.userId), databaseId);
      const effective = resolveEffectiveStatus(ent);
      if (effective === 'suspended') {
        acceptingRequests = false;
      } else if (effective === 'expired' && ent?.validUntil) {
        const expiredMs = Date.now() - new Date(ent.validUntil).getTime();
        if (expiredMs > INACTIVE_REQUEST_PAUSE_DAYS * 86400 * 1000) {
          acceptingRequests = false;
        }
      }
    } catch {}
  }

  return jsonResponse(
    {
      success: true,
      profile: foundProfile,
      acceptingRequests,
      turnstileSiteKey: (env.VITE_TURNSTILE_SITE_KEY || '').trim() || undefined,
      firebaseProjectId: projectId,
      firebaseDatabaseId: databaseId,
    },
    200,
    request,
    env,
    { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
  );
}
