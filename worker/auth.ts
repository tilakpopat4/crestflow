import { Env, VerifiedUser } from './types';
import { getFirestoreDoc, parseServiceAccount, resolveFirestoreDatabaseId } from './firestore';

export class BlockedAccountError extends Error {
  status = 403;
  constructor(message = 'Account blocked') {
    super(message);
    this.name = 'BlockedAccountError';
  }
}

export class AccountStatusUnavailableError extends Error {
  status = 503;
  constructor(message = 'Account status verification unavailable') {
    super(message);
    this.name = 'AccountStatusUnavailableError';
  }
}

const verifiedRequestCache = new WeakMap<Request, VerifiedUser>();

interface JwkKey {
  kty: string;
  alg: string;
  use: string;
  kid: string;
  n: string;
  e: string;
}

interface JwksResponse {
  keys: JwkKey[];
}

let cachedJwks: { keys: JwkKey[]; expiresAt: number } | null = null;

function base64UrlDecode(str: string): Uint8Array {
  // Convert from base64url to standard base64
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlDecodeToString(str: string): string {
  const bytes = base64UrlDecode(str);
  return new TextDecoder().decode(bytes);
}

/**
 * Fetches Google's public JWK keys for Firebase Auth ID token verification.
 * Keys are cached in memory for up to 1 hour and force-refreshed on key rotation (`kid` miss).
 */
async function getGoogleJwks(forceRefresh = false): Promise<JwkKey[]> {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }

  let res: Response;
  try {
    res = await fetch(
      'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
    );
  } catch (err: any) {
    throw new AccountStatusUnavailableError(`Failed to reach Google public keys endpoint: ${err?.message || err}`);
  }
  if (!res.ok) {
    throw new AccountStatusUnavailableError(`Failed to fetch Google public keys: ${res.status}`);
  }

  const data = (await res.json()) as JwksResponse;
  cachedJwks = {
    keys: data.keys || [],
    expiresAt: now + 60 * 60 * 1000, // 1 hour TTL
  };
  return cachedJwks.keys;
}

/**
 * Verifies a Firebase Auth ID token against Google's public keys.
 * Validates cryptographic signature, project ID audience, expiration, and issuer.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string,
  env?: Env
): Promise<VerifiedUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid JWT format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;

  // 1. Decode header and payload
  let header: { alg: string; kid: string };
  let payload: {
    iss: string;
    aud: string;
    exp: number;
    iat: number;
    sub: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    admin?: boolean;
  };

  try {
    header = JSON.parse(base64UrlDecodeToString(headerB64));
    payload = JSON.parse(base64UrlDecodeToString(payloadB64));
  } catch {
    throw new Error('Failed to parse JWT header or payload');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm or missing kid header');
  }

  // 2. Fetch matching public key from Google (bypassing cache once if Google rotated keys)
  let jwks = await getGoogleJwks(false);
  let matchingKey = jwks.find((k) => k.kid === header.kid);
  if (!matchingKey) {
    jwks = await getGoogleJwks(true);
    matchingKey = jwks.find((k) => k.kid === header.kid);
  }
  if (!matchingKey) {
    throw new Error('No matching Google public key found for token kid');
  }

  // 3. Import public key and verify RS256 signature using Web Crypto API
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: matchingKey.kty,
      alg: 'RS256',
      n: matchingKey.n,
      e: matchingKey.e,
      ext: true,
    },
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256',
    },
    false,
    ['verify']
  );

  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signatureBytes = base64UrlDecode(signatureB64);

  const isValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signatureBytes,
    signedData
  );

  if (!isValid) {
    throw new Error('Invalid JWT signature');
  }

  // 4. Validate claims
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (payload.exp <= nowSeconds) {
    throw new Error('Firebase ID token has expired');
  }

  if (payload.iat > nowSeconds + 300) {
    throw new Error('Firebase ID token issued in the future');
  }

  if (payload.aud !== expectedProjectId) {
    throw new Error(
      `Invalid audience: expected ${expectedProjectId}, received ${payload.aud}`
    );
  }

  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  if (payload.iss !== expectedIssuer) {
    throw new Error(
      `Invalid issuer: expected ${expectedIssuer}, received ${payload.iss}`
    );
  }

  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Invalid token subject UID');
  }

  if (env?.FIREBASE_SERVICE_ACCOUNT) {
    let blockedDoc: Record<string, any> | null;
    try {
      const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
      blockedDoc = await getFirestoreDoc(
        creds,
        `blocked_users/${payload.sub}`,
        resolveFirestoreDatabaseId(env)
      );
    } catch (err: any) {
      console.error(`[auth] blocked_users lookup failed for uid=${payload.sub}:`, err?.message || err);
      throw new AccountStatusUnavailableError('Account status verification unavailable');
    }
    if (blockedDoc) {
      throw new BlockedAccountError('Account blocked');
    }
  }

  return {
    uid: payload.sub,
    email: payload.email,
    email_verified: payload.email_verified === true,
    name: payload.name,
    admin: payload.admin === true,
  };
}

/**
 * Checks Bearer token (if present) once per Request, caches VerifiedUser,
 * and throws BlockedAccountError (403) or AccountStatusUnavailableError (503).
 */
export async function enforceNotBlocked(request: Request, env: Env): Promise<VerifiedUser | null> {
  const cached = verifiedRequestCache.get(request);
  if (cached) return cached;

  const header = request.headers.get('Authorization') || request.headers.get('authorization');
  const match = header?.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : null;
  if (!token || !env.FIREBASE_SERVICE_ACCOUNT) return null;
  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const verified = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID || creds.project_id, env);
    verifiedRequestCache.set(request, verified);
    return verified;
  } catch (err) {
    if (err instanceof BlockedAccountError || err instanceof AccountStatusUnavailableError) throw err;
    return null;
  }
}

export function getCachedVerifiedUser(request: Request): VerifiedUser | undefined {
  return verifiedRequestCache.get(request);
}
