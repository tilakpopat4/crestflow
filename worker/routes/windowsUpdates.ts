import { UTApi } from 'uploadthing/server';
import { requireEntitlement } from '../entitlements';
import { Env } from '../types';

export const MIN_SIGNED_URL_TTL_SECONDS = 900; // 15 minutes
export const MAX_SIGNED_URL_TTL_SECONDS = 3600; // 1 hour
export const KV_LATEST_RELEASE_KEY = 'win:latest';

export interface StoredWindowsRelease {
  version: string;
  tag?: string;
  sha512: string;
  size: number;
  releaseDate: string;
  fileKeys: {
    exe: string;
    blockmap?: string;
    sha256?: string;
    latestYml?: string;
  };
}

export interface SignedUrlGenerator {
  generateSignedURL: (key: string, opts: { expiresIn: number }) => Promise<{ ufsUrl: string }>;
}

/**
 * Clamps signed URL lifetime to [900s, 3600s] (15 minutes to 1 hour).
 */
export function clampSignedUrlTtl(seconds = MIN_SIGNED_URL_TTL_SECONDS): number {
  return Math.min(MAX_SIGNED_URL_TTL_SECONDS, Math.max(MIN_SIGNED_URL_TTL_SECONDS, Math.floor(seconds)));
}

/**
 * Builds electron-builder compatible latest.yml dynamically from release metadata and signed URL.
 */
export function buildLatestYml(meta: StoredWindowsRelease, signedExeUrl: string): string {
  return [
    `version: ${meta.version}`,
    'files:',
    `  - url: ${signedExeUrl}`,
    `    sha512: ${meta.sha512}`,
    `    size: ${meta.size}`,
    `path: ${signedExeUrl}`,
    `sha512: ${meta.sha512}`,
    `releaseDate: '${meta.releaseDate}'`,
    '',
  ].join('\n');
}

/**
 * GET /api/updates/win/latest.yml
 * Authenticated Windows auto-updater feed backed by private UploadThing files + RELEASES_KV.
 *
 * Security model:
 * - Verifies Firebase ID token and active/trialing/grace Firestore entitlement first.
 * - Never forwards the user's Authorization header to UploadThing.
 * - Generates short-lived private signed URLs (15 min <= expiresIn <= 1 hour).
 * - Returns 503 cleanly if UPLOADTHING_TOKEN, RELEASES_KV, or release metadata is missing.
 */
export async function handleWindowsUpdateFeed(
  request: Request,
  env: Env,
  deps?: {
    requireEntitlementFn?: typeof requireEntitlement;
    createUtApi?: (token: string) => SignedUrlGenerator;
    ttlSeconds?: number;
  },
): Promise<Response> {
  const gate = await (deps?.requireEntitlementFn ?? requireEntitlement)(request, env);
  if (!gate.ok) {
    return gate.response;
  }

  const token = (env.UPLOADTHING_TOKEN || '').trim();
  if (!token || !env.RELEASES_KV) {
    return new Response('Private release storage is not configured.\n', { status: 503 });
  }

  let meta: StoredWindowsRelease | null = null;
  try {
    const raw = await env.RELEASES_KV.get(KV_LATEST_RELEASE_KEY);
    if (raw) {
      meta = JSON.parse(raw) as StoredWindowsRelease;
    }
  } catch {
    return new Response('Release metadata is invalid or unavailable.\n', { status: 503 });
  }

  if (!meta || !meta.version || !meta.sha512 || !meta.fileKeys?.exe) {
    return new Response('No published release metadata available.\n', { status: 503 });
  }

  const ttl = clampSignedUrlTtl(deps?.ttlSeconds ?? MIN_SIGNED_URL_TTL_SECONDS);
  const utapi = deps?.createUtApi ? deps.createUtApi(token) : new UTApi({ token });
  const { ufsUrl } = await utapi.generateSignedURL(meta.fileKeys.exe, { expiresIn: ttl });

  const yamlBody = buildLatestYml(meta, ufsUrl);
  return new Response(yamlBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/yaml; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Signed-TTL-Seconds': String(ttl),
    },
  });
}
