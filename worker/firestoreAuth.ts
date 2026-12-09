import { ServiceAccountCredentials } from './types';

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

function base64UrlEncode(data: Uint8Array | string): string {
  const binary =
    typeof data === 'string'
      ? data
      : String.fromCharCode.apply(null, Array.from(data));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToDer(pem: string): Uint8Array {
  const cleanPem = pem
    .replace(/-----BEGIN[ A-Z_-]+-----/g, '')
    .replace(/-----END[ A-Z_-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleanPem);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Escapes raw CR/LF control characters that appear inside JSON string literals
 * (commonly introduced when pasting a Firebase private_key into a dashboard textarea).
 */
function escapeNewlinesInsideStrings(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

function tryParseJsonObject(raw: string): Record<string, any> | null {
  try {
    let parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'string') {
      parsed = JSON.parse(parsed);
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, any>;
    }
  } catch {
    // Fall through to alternative normalizations.
  }
  return null;
}

/**
 * Parses and validates the service account credentials from worker secrets.
 * Tolerates UTF-8 BOM, outer single quotes, double-encoded JSON strings,
 * base64-encoded JSON, and raw newlines inside private_key values.
 */
export function parseServiceAccount(rawJson?: string): ServiceAccountCredentials {
  if (!rawJson || rawJson === 'undefined' || typeof rawJson !== 'string' || !rawJson.trim()) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT secret is missing or empty in the Cloudflare Worker environment. Please configure it using `npx wrangler secret put FIREBASE_SERVICE_ACCOUNT`.'
    );
  }
  try {
    let cleaned = rawJson.replace(/^\uFEFF/, '').trim();
    if (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length > 2) {
      cleaned = cleaned.slice(1, -1).trim();
    }

    let creds = tryParseJsonObject(cleaned);
    if (!creds && cleaned.startsWith('{')) {
      creds = tryParseJsonObject(escapeNewlinesInsideStrings(cleaned));
    }
    if (!creds && !cleaned.startsWith('{')) {
      try {
        const decoded = atob(cleaned.replace(/\s+/g, '')).replace(/^\uFEFF/, '').trim();
        creds = tryParseJsonObject(decoded) || tryParseJsonObject(escapeNewlinesInsideStrings(decoded));
      } catch {
        // Not valid base64; fall through to standard parse error.
      }
    }
    if (!creds) {
      JSON.parse(cleaned);
      throw new Error('Parsed secret is not a JSON object');
    }
    if (!creds.client_email || !creds.private_key || !creds.project_id) {
      throw new Error('Service account missing required fields (client_email, private_key, project_id)');
    }
    return {
      ...(creds as ServiceAccountCredentials),
      private_key: String(creds.private_key).replace(/\\n/g, '\n'),
    };
  } catch (err: any) {
    throw new Error(`Failed to parse FIREBASE_SERVICE_ACCOUNT secret: ${err.message}`);
  }
}

/**
 * Generates an OAuth2 access token for Google Cloud Firestore REST API using Web Crypto.
 */
export async function getGoogleAccessToken(creds: ServiceAccountCredentials): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAt > now + 300) {
    return cachedAccessToken.token;
  }

  // 1. Construct JWT Header and Claims
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: creds.client_email,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const stringToSign = `${encodedHeader}.${encodedPayload}`;

  // 2. Import PKCS#8 private key and sign with RSASSA-PKCS1-v1_5
  const derKey = pemToDer(creds.private_key);
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    derKey,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(stringToSign)
  );

  const signedJwt = `${stringToSign}.${base64UrlEncode(new Uint8Array(signature))}`;

  // 3. Exchange JWT assertion for OAuth2 token
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: signedJwt,
    }),
  });

  if (!tokenRes.ok) {
    const errorText = await tokenRes.text();
    throw new Error(`OAuth2 token exchange failed: ${tokenRes.status} ${errorText}`);
  }

  const tokenData = (await tokenRes.json()) as { access_token: string; expires_in: number };
  cachedAccessToken = {
    token: tokenData.access_token,
    expiresAt: now + (tokenData.expires_in || 3600),
  };

  return cachedAccessToken.token;
}
