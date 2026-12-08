import { Env } from '../types';
import { jsonResponse } from './subscription';
import { enforceNotBlocked } from '../auth';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  getGoogleAccessToken,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
  toFirestoreValue,
} from '../firestore';
import { normalizePortfolioUsername, validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { decodeBase64ToBytes, parseImageDataUrl } from '../../src/shared/avatarUtils';
import { findOwnerPortfolioDoc } from './portfolioMigration';

/**
 * GET /api/public/portfolio/:username/avatar
 * Serves a published portfolio owner's custom uploaded profile photo as raw HTTPS image bytes
 * so OpenGraph and Twitter Card social crawlers can display it in link previews.
 */
export async function handleGetPublicPortfolioAvatar(
  request: Request,
  env: Env,
  rawUsername: string,
): Promise<Response> {
  const check = validatePortfolioUsername(rawUsername);
  if (!check.valid || !env.FIREBASE_SERVICE_ACCOUNT) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const token = await getGoogleAccessToken(creds);
    const base = buildFirestoreDocumentsBase(creds.project_id, resolveFirestoreDatabaseId(env));
    const handle = check.handle;

    const profRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(handle)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!profRes.ok) return new Response('Not found', { status: 404 });
    const profDoc = (await profRes.json()) as { fields?: Record<string, any> };
    if (!profDoc.fields) return new Response('Not found', { status: 404 });

    const isPublished = profDoc.fields.isPublished ? fromFirestoreValue(profDoc.fields.isPublished) === true : false;
    if (!isPublished) return new Response('Not found', { status: 404 });

    const rawPhoto = profDoc.fields.photoURL ? String(fromFirestoreValue(profDoc.fields.photoURL)) : '';
    const parsed = parseImageDataUrl(rawPhoto);
    if (!parsed) return new Response('Not found', { status: 404 });

    const bytes = decodeBase64ToBytes(parsed.base64);
    const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': parsed.mimeType,
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    });
  } catch (err) {
    console.warn('[PublicPortfolioAvatar] fetch failed:', err);
    return new Response('Not found', { status: 404 });
  }
}

/**
 * POST /api/portfolio/sync-avatar
 * Authenticated owner endpoint that mirrors a newly uploaded or removed profile photo
 * into the user's existing publicProfiles/{handle} document without overwriting other fields.
 */
export async function handleSyncPortfolioAvatar(request: Request, env: Env): Promise<Response> {
  const user = await enforceNotBlocked(request, env);
  if (!user) return jsonResponse({ error: 'Unauthorized' }, 401, request, env);
  if (!env.FIREBASE_SERVICE_ACCOUNT) return jsonResponse({ error: 'Service unavailable' }, 503, request, env);

  const body = (await request.json().catch(() => ({}))) as { handle?: string; photoURL?: string };
  const rawHandle = String(body.handle || '').trim();
  const normalizedCheck = validatePortfolioUsername(normalizePortfolioUsername(rawHandle));

  const rawPhoto = typeof body.photoURL === 'string' ? body.photoURL.trim() : '';
  const isAllowedPhoto =
    rawPhoto === '' ||
    (rawPhoto.length <= 1000 && /^https:\/\/.+/.test(rawPhoto)) ||
    (rawPhoto.length <= 250000 && parseImageDataUrl(rawPhoto) !== null);
  if (!isAllowedPhoto) {
    return jsonResponse({ error: 'Invalid profile photo payload.' }, 400, request, env);
  }

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const saToken = await getGoogleAccessToken(creds);
  const databaseId = resolveFirestoreDatabaseId(env);
  const base = buildFirestoreDocumentsBase(creds.project_id, databaseId);

  const found = await findOwnerPortfolioDoc(base, saToken, user.uid, normalizedCheck.valid ? normalizedCheck.handle : undefined);
  if (!found) {
    return jsonResponse({ success: true, synced: false }, 200, request, env);
  }

  const docUrl = `${base}/publicProfiles/${encodeURIComponent(found.handle)}`;
  const patchUrl = `${docUrl}?updateMask.fieldPaths=photoURL&updateMask.fieldPaths=updatedAt`;
  const patchRes = await fetch(patchUrl, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        photoURL: toFirestoreValue(rawPhoto),
        updatedAt: toFirestoreValue(Date.now()),
      },
    }),
  });
  if (!patchRes.ok) {
    return jsonResponse({ error: 'Failed to sync portfolio avatar.' }, 500, request, env);
  }
  return jsonResponse({ success: true, synced: true }, 200, request, env);
}
