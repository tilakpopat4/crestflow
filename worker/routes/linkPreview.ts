import { Env } from '../types';
import { jsonResponse } from './subscription';
import { fetchLinkPreviewMetadata } from '../../src/shared/linkPreviewServer';
import { parseSafePublicUrl } from '../../src/shared/linkPreview';

/**
 * GET /api/link-preview?url=...
 * Public SSRF-safe metadata & embed resolver for website and document links.
 */
export async function handleLinkPreview(request: Request, url: URL, env: Env): Promise<Response> {
  const targetUrl = url.searchParams.get('url') || '';
  const metadata = await fetchLinkPreviewMetadata(targetUrl);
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
    const upstream = await fetch(parsed.toString(), {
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
