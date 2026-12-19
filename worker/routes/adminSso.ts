import { Env, ServiceAccountCredentials } from '../types';
import { getFirestoreDoc, parseServiceAccount } from '../firestore';
import { verifyAdminCaller } from './adminSubscriptions';
import { jsonResponse } from './subscription';
import { SUPER_ADMIN_EMAIL } from '../../src/lib/adminConfig';

const SSO_COOKIE_NAME = 'cf_admin_sso';
const SSO_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeStr(input: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(input));
}

function base64UrlDecodeStr(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  return atob(padded);
}

function pemToDer(pem: string): Uint8Array {
  const clean = pem.replace(/-----BEGIN[ A-Z_-]+-----/g, '').replace(/-----END[ A-Z_-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveSsoKey(creds: ServiceAccountCredentials): Promise<CryptoKey> {
  const seed = new TextEncoder().encode(`${creds.private_key}:cf_admin_sso_v1`);
  const digest = await crypto.subtle.digest('SHA-256', seed);
  return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function parseCookieHeader(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie') || request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    if (trimmed.slice(0, idx).trim() === name) {
      return decodeURIComponent(trimmed.slice(idx + 1).trim());
    }
  }
  return null;
}

function resolveCookieDomain(request: Request): string {
  const host = (request.headers.get('Host') || '').toLowerCase().replace(/:\d+$/, '');
  if (host === 'crestflow.space' || host.endsWith('.crestflow.space')) {
    return '; Domain=.crestflow.space; Secure';
  }
  if (host === 'crestflow.app' || host.endsWith('.crestflow.app')) {
    return '; Domain=.crestflow.app; Secure';
  }
  return '';
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function isStillAdminEmail(creds: ServiceAccountCredentials, email: string): Promise<boolean> {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === SUPER_ADMIN_EMAIL.toLowerCase()) return true;
  const doc = await getFirestoreDoc(creds, `admin_users/${encodeURIComponent(normalized)}`).catch(() => null);
  return Boolean(doc);
}

/**
 * Mints a standard Firebase Auth Custom Token (RS256 JWT) using the service account key.
 */
async function mintFirebaseCustomToken(creds: ServiceAccountCredentials, uid: string, email: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncodeStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncodeStr(
    JSON.stringify({
      iss: creds.client_email,
      sub: creds.client_email,
      aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
      iat: now,
      exp: now + 3600,
      uid,
      claims: { email, admin: true },
    }),
  );
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(creds.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(sig))}`;
}

/**
 * POST /api/admin/sso-cookie — issued ONLY to verified admins on crestflow.space.
 */
export async function handleSetAdminSsoCookie(request: Request, env: Env): Promise<Response> {
  try {
    const { creds, verifiedUser } = await verifyAdminCaller(request, env);
    const exp = Math.floor(Date.now() / 1000) + SSO_TTL_SECONDS;
    const payloadB64 = base64UrlEncodeStr(
      JSON.stringify({ uid: verifiedUser.uid, email: (verifiedUser.email || '').toLowerCase(), exp }),
    );
    const hmacKey = await deriveSsoKey(creds);
    const sigBytes = await crypto.subtle.sign('HMAC', hmacKey, new TextEncoder().encode(payloadB64));
    const token = `${payloadB64}.${base64UrlEncodeBytes(new Uint8Array(sigBytes))}`;
    const cookieDomain = resolveCookieDomain(request);

    return jsonResponse(
      { ok: true },
      200,
      request,
      env,
      {
        'Access-Control-Allow-Credentials': 'true',
        'Set-Cookie': `${SSO_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SSO_TTL_SECONDS}${cookieDomain}`,
        'Cache-Control': 'no-store',
      },
    );
  } catch (err: any) {
    const msg = err?.message || 'Forbidden';
    const status = msg.includes('Missing') || msg.includes('JWT') || msg.includes('token') ? 401 : 403;
    return jsonResponse({ error: msg }, status, request, env, { 'Access-Control-Allow-Credentials': 'true' });
  }
}

/**
 * DELETE /api/admin/sso-cookie — clears the cross-subdomain admin SSO cookie on sign-out.
 */
export async function handleClearAdminSsoCookie(request: Request, env: Env): Promise<Response> {
  const cookieDomain = resolveCookieDomain(request);
  return jsonResponse(
    { ok: true },
    200,
    request,
    env,
    {
      'Access-Control-Allow-Credentials': 'true',
      'Set-Cookie': `${SSO_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${cookieDomain}`,
      'Cache-Control': 'no-store',
    },
  );
}

/**
 * GET /api/admin/sso-exchange — exchanges a valid HttpOnly cf_admin_sso cookie
 * for a short-lived Firebase Custom Token on admin.crestflow.space.
 */
export async function handleExchangeAdminSso(request: Request, env: Env): Promise<Response> {
  const extraHeaders = {
    'Access-Control-Allow-Credentials': 'true',
    'Cache-Control': 'no-store',
  };
  const rawToken = parseCookieHeader(request, SSO_COOKIE_NAME);
  if (!rawToken || !rawToken.includes('.')) {
    return jsonResponse({ customToken: null }, 200, request, env, extraHeaders);
  }

  try {
    const [payloadB64, sigB64] = rawToken.split('.');
    if (!payloadB64 || !sigB64) {
      return jsonResponse({ customToken: null }, 200, request, env, extraHeaders);
    }

    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const hmacKey = await deriveSsoKey(creds);
    const expectedSig = await crypto.subtle.sign('HMAC', hmacKey, new TextEncoder().encode(payloadB64));
    const expectedB64 = base64UrlEncodeBytes(new Uint8Array(expectedSig));
    if (!constantTimeEqual(sigB64, expectedB64)) {
      return jsonResponse({ customToken: null }, 200, request, env, extraHeaders);
    }

    const payload = JSON.parse(base64UrlDecodeStr(payloadB64)) as { uid?: string; email?: string; exp?: number };
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload?.uid || !payload?.email || !payload?.exp || payload.exp < nowSec) {
      return jsonResponse({ customToken: null }, 200, request, env, extraHeaders);
    }

    const stillAdmin = await isStillAdminEmail(creds, payload.email);
    if (!stillAdmin) {
      return jsonResponse({ customToken: null }, 200, request, env, extraHeaders);
    }

    const customToken = await mintFirebaseCustomToken(creds, payload.uid, payload.email);
    return jsonResponse({ customToken }, 200, request, env, extraHeaders);
  } catch {
    return jsonResponse({ customToken: null }, 200, request, env, extraHeaders);
  }
}
