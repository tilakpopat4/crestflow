import { Env } from '../types';
import { verifyFirebaseIdToken } from '../auth';

export const PRESIGNED_URL_TTL_SECONDS = 900; // 15 minutes minimum

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return toHex(hash);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const keyBytes = key instanceof Uint8Array ? key : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(data));
}

/**
 * Generates an S3-compatible AWS Signature V4 presigned GET URL for a private Cloudflare R2 object.
 */
export async function createR2PresignedGetUrl(opts: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  objectKey: string;
  expiresInSeconds?: number;
  now?: Date;
}): Promise<string> {
  const expires = Math.max(PRESIGNED_URL_TTL_SECONDS, opts.expiresInSeconds ?? PRESIGNED_URL_TTL_SECONDS);
  const now = opts.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const host = `${opts.accountId}.r2.cloudflarestorage.com`;
  const encodedKey = opts.objectKey
    .replace(/^\/+/, '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const canonicalUri = `/${encodeURIComponent(opts.bucketName)}/${encodedKey}`;
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${opts.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', 'host'],
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));
  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalRequest = [
    'GET',
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = await hmacSha256(new TextEncoder().encode(`AWS4${opts.secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/**
 * GET /api/updates/win/latest.yml
 * Authenticated Windows auto-updater feed endpoint backed by a private Cloudflare R2 bucket.
 *
 * Security model:
 * - Desktop clients send `Authorization: Bearer <token>` ONLY to this API endpoint.
 * - After verifying the user's token, this endpoint reads `desktop/win/latest.yml` from R2,
 *   mints a short-lived (>= 15 min) presigned R2 GET URL for the installer, and returns it.
 * - Differential `.blockmap` downloads are disabled (`disableDifferentialDownload: true`).
 */
export async function handleWindowsUpdateFeed(request: Request, env: Env): Promise<Response> {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return new Response('Unauthorized: license bearer token required.\n', { status: 401 });
  }

  const projectId = env.FIREBASE_PROJECT_ID || 'crestflow-14f4b';
  const user = await verifyFirebaseIdToken(token, projectId);
  if (!user) {
    return new Response('Unauthorized: invalid or expired license token.\n', { status: 401 });
  }

  if (!env.RELEASES_BUCKET || !env.R2_ACCOUNT_ID || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_BUCKET_NAME) {
    return new Response('Private R2 release storage is not configured.\n', { status: 503 });
  }

  // TODO(release): Query Firestore `users/{uid}/entitlements` to confirm active/trialing status.
  const manifestObj = await env.RELEASES_BUCKET.get('desktop/win/latest.yml');
  if (!manifestObj) {
    return new Response('Update feed not yet published.\n', { status: 404 });
  }

  const rawYaml = await manifestObj.text();
  const versionMatch = rawYaml.match(/^version:\s*['"]?([^\s'"]+)['"]?/m);
  const version = versionMatch?.[1]?.trim();
  if (!version) {
    return new Response('Invalid latest.yml manifest.\n', { status: 500 });
  }

  const installerKey = `desktop/win/v${version.replace(/^v/, '')}/Crestflow-Setup-x64.exe`;
  const presignedUrl = await createR2PresignedGetUrl({
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucketName: env.R2_BUCKET_NAME,
    objectKey: installerKey,
    expiresInSeconds: PRESIGNED_URL_TTL_SECONDS,
  });

  const rewrittenYaml = rawYaml
    .replace(/^(\s*-?\s*url:\s*).+$/m, `$1${presignedUrl}`)
    .replace(/^(path:\s*).+$/m, `$1${presignedUrl}`);

  return new Response(rewrittenYaml, {
    status: 200,
    headers: {
      'Content-Type': 'text/yaml; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Presigned-TTL-Seconds': String(PRESIGNED_URL_TTL_SECONDS),
    },
  });
}
