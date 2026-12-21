import { Env } from '../types';
import { jsonResponse } from './subscription';
import { fetchLinkPreviewMetadata } from '../../src/shared/linkPreviewServer';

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
