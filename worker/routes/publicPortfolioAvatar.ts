import { Env } from '../types';
import { jsonResponse } from './subscription';
import { enforceNotBlocked } from '../auth';
import { fromFirestoreValue, getGoogleAccessToken, parseServiceAccount, toFirestoreValue } from '../firestore';
import { validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { decodeBase64ToBytes, parseImageDataUrl } from '../../src/shared/avatarUtils';

/**
 * GET /api/public/portfolio/:portfolioId/avatar
 * Serves a published portfolio owner's custom uploaded profile photo as raw HTTPS image bytes
 * so OpenGraph and Twitter Card social crawlers can display it in link previews.
 */
export async function handleGetPublicPortfolioAvatar(
  request: Request,
  env: Env,
  rawPortfolioId: string,
): Promise<Response> {
  const portfolioId = rawPortfolioId.trim();
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(portfolioId) || !env.FIREBASE_SERVICE_ACCOUNT) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const token = await getGoogleAccessToken(creds);
    const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;

    const linkRes = await fetch(`${base}/portfolioLinks/${encodeURIComponent(portfolioId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!linkRes.ok) return new Response('Not found', { status: 404 });
    const linkDoc = (await linkRes.json()) as { fields?: Record<string, any> };
    const handle = linkDoc.fields?.handle ? String(fromFirestoreValue(linkDoc.fields.handle)) : '';
    if (!handle) return new Response('Not found', { status: 404 });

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
        'Cache-Control': 'public, max-age=300, s-maxage=600',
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
  const check = validatePortfolioUsername(String(body.handle || ''));
  if (!check.valid) return jsonResponse({ error: check.error || 'Invalid handle' }, 400, request, env);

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
  const docUrl = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/publicProfiles/${encodeURIComponent(check.handle)}`;

  const existingRes = await fetch(docUrl, { headers: { Authorization: `Bearer ${saToken}` } });
  if (!existingRes.ok) {
    return jsonResponse({ success: true, synced: false }, 200, request, env);
  }
  const existingDoc = (await existingRes.json()) as { fields?: Record<string, any> };
  const existingUid = existingDoc.fields?.userId ? String(fromFirestoreValue(existingDoc.fields.userId)) : '';
  if (existingUid && existingUid !== user.uid) {
    return jsonResponse({ error: 'This handle belongs to another account.' }, 403, request, env);
  }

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
