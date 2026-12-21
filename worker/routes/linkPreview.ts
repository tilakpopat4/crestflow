import { Env } from '../types';
import { jsonResponse } from './subscription';
import { fetchLinkPreviewMetadata } from '../../src/shared/linkPreviewServer';
import { parseSafePublicUrl } from '../../src/shared/linkPreview';

function isSameZoneHost(hostname: string, requestUrl: URL): boolean {
  const clean = hostname.toLowerCase().replace(/^www\./, '');
  const reqClean = requestUrl.hostname.toLowerCase().replace(/^www\./, '');
  return clean === 'crestflow.space' || clean === reqClean;
}

function makeWorkerFetcher(env: Env, requestUrl: URL) {
  return async (targetUrl: string, init: RequestInit): Promise<Response> => {
    const parsed = new URL(targetUrl);
    if (isSameZoneHost(parsed.hostname, requestUrl) && env.ASSETS) {
      return env.ASSETS.fetch(new Request(targetUrl, { method: 'GET' }));
    }
    return fetch(targetUrl, init);
  };
}

/**
 * GET /api/link-preview?url=...
 * Public SSRF-safe metadata & embed resolver for website and document links.
 */
export async function handleLinkPreview(request: Request, url: URL, env: Env): Promise<Response> {
  const targetUrl = url.searchParams.get('url') || '';
  const metadata = await fetchLinkPreviewMetadata(targetUrl, {
    customFetch: makeWorkerFetcher(env, url),
  });
  if (!metadata) {
    return jsonResponse({ error: 'Valid public http(s) URL is required.' }, 400, request, env);
  }
  return jsonResponse({ preview: metadata }, 200, request, env, {
    'Cache-Control': 'public, max-age=300',
  });
}

/**
 * GET /api/link-preview/image?url=...
 * SSRF-safe image proxy enabling same-origin canvas color sampling for external og:image/logos.
 */
export async function handleLinkPreviewImage(request: Request, url: URL, env: Env): Promise<Response> {
  const rawUrl = url.searchParams.get('url') || '';
  const parsed = parseSafePublicUrl(rawUrl);
  if (!parsed) {
    return jsonResponse({ error: 'Valid public image URL is required.' }, 400, request, env);
  }

  try {
    const fetcher = makeWorkerFetcher(env, url);
    const upstream = await fetcher(parsed.toString(), {
      headers: { Accept: 'image/*,*/*;q=0.8' },
    });
    const ct = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!upstream.ok || !ct.startsWith('image/')) {
      return jsonResponse({ error: 'Image unavailable.' }, 404, request, env);
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': ct,
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return jsonResponse({ error: 'Failed to fetch image.' }, 502, request, env);
  }
}
