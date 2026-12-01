import { Env } from '../types';
import { jsonResponse } from './subscription';
import { parseServiceAccount, fromFirestoreValue } from '../firestore';
import { getEntitlementFromFirestore, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';

const HANDLE_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * GET /api/public-profile?handle=<identifier>
 * Public endpoint returning ONLY an explicit allowlist of sanitized public profile fields
 * from `public_profiles/{handle}` (never falls back to private `profiles/{handle}` and never returns phone/email).
 */
export async function handleGetPublicProfile(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const rawHandle = url.searchParams.get('handle')?.trim().toLowerCase() || '';

  if (!rawHandle || !HANDLE_REGEX.test(rawHandle)) {
    return jsonResponse({ error: 'Invalid or missing handle parameter' }, 400, request, env);
  }

  const rawCreds = env.FIREBASE_SERVICE_ACCOUNT;
  const creds = rawCreds ? parseServiceAccount(rawCreds) : null;
  const projectId = creds?.project_id || env.FIREBASE_PROJECT_ID || 'crestflow-14f4b';

  let foundProfile: Record<string, any> | null = null;

  try {
    const publicUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/public_profiles/${encodeURIComponent(rawHandle)}`;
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
      const ent = await getEntitlementFromFirestore(creds, String(foundProfile.userId));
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

  return jsonResponse({ success: true, profile: foundProfile, acceptingRequests }, 200, request, env);
}
