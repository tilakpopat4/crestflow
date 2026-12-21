import {
  classifyLinkTarget,
  type LinkPreviewKind,
  type LinkPreviewMetadata,
  parseSafePublicUrl,
} from './linkPreview';

const MAX_HTML_BYTES = 200 * 1024;
const FETCH_TIMEOUT_MS = 4500;
const MAX_REDIRECTS = 3;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .trim();
}

function extractMetaTag(html: string, attrName: 'property' | 'name', attrVal: string): string | undefined {
  const escaped = attrVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*>`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*>`,
    'i',
  );
  const match = html.match(re1) || html.match(re2);
  return match?.[1] ? decodeHtmlEntities(match[1]) : undefined;
}

function extractTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1] ? decodeHtmlEntities(match[1].replace(/\s+/g, ' ')) : undefined;
}

function extractFavicon(html: string, baseUrl: string): string {
  const match =
    html.match(/<link[^>]*rel\s*=\s*["'][^"']*icon[^"']*["'][^>]*href\s*=\s*["']([^"']+)["'][^>]*>/i) ||
    html.match(/<link[^>]*href\s*=\s*["']([^"']+)["'][^>]*rel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i);
  const rawHref = match?.[1] ? decodeHtmlEntities(match[1]) : '/favicon.ico';
  try {
    const resolved = new URL(rawHref, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString();
    }
  } catch {
    // Fallback below
  }
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(baseUrl).hostname)}&sz=64`;
}

function resolveImageUrl(rawImage: string | undefined, baseUrl: string): string | undefined {
  if (!rawImage) return undefined;
  try {
    const resolved = new URL(rawImage, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function isFrameBlocked(headers: Headers): boolean {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase();
  if (xfo.includes('deny') || xfo.includes('sameorigin')) {
    return true;
  }
  const csp = (headers.get('content-security-policy') || '').toLowerCase();
  const frameAncestors = csp.match(/frame-ancestors\s+([^;]+)/i)?.[1]?.trim();
  if (frameAncestors) {
    if (frameAncestors.includes("'none'") || frameAncestors.includes("'self'")) {
      return true;
    }
    if (!frameAncestors.includes('*') && !frameAncestors.includes('crestflow.space')) {
      return true;
    }
  }
  return false;
}

async function readLimitedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) {
    const txt = await res.text();
    return txt.slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const merged = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const take = Math.min(chunk.byteLength, merged.byteLength - offset);
    if (take <= 0) break;
    merged.set(chunk.subarray(0, take), offset);
    offset += take;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

export interface LinkPreviewFetchOptions {
  /** Optional override fetcher (e.g. Cloudflare env.ASSETS.fetch for same-zone URLs). */
  customFetch?: (targetUrl: string, init: RequestInit) => Promise<Response>;
}

/**
 * Fetches SSRF-safe OpenGraph / document metadata and iframe capability for a public URL.
 */
export async function fetchLinkPreviewMetadata(
  rawUrl: string,
  options?: LinkPreviewFetchOptions,
): Promise<LinkPreviewMetadata | null> {
  const initialParsed = parseSafePublicUrl(rawUrl);
  if (!initialParsed) return null;

  let currentUrl = initialParsed.toString();
  const classified = classifyLinkTarget(currentUrl);
  let res: Response | null = null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const fetchInit: RequestInit = {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; CrestFlowLinkPreview/1.0; +https://crestflow.space)',
          Accept: 'text/html,application/xhtml+xml,application/pdf,image/*;q=0.9,*/*;q=0.8',
        },
      };
      const candidate = options?.customFetch
        ? await options.customFetch(currentUrl, fetchInit)
        : await fetch(currentUrl, fetchInit);

      if (candidate.status >= 300 && candidate.status < 400) {
        const location = candidate.headers.get('location');
        await candidate.body?.cancel().catch(() => {});
        if (!location) break;
        const nextParsed = parseSafePublicUrl(new URL(location, currentUrl).toString());
        if (!nextParsed) return null;
        currentUrl = nextParsed.toString();
        continue;
      }

      res = candidate;
      break;
    }
  } catch {
    res = null;
  } finally {
    clearTimeout(timer);
  }

  const finalParsed = parseSafePublicUrl(currentUrl) || initialParsed;
  const hostname = finalParsed.hostname.replace(/^www\./i, '');
  const fallbackFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`;

  if (!res || !res.ok) {
    return {
      url: initialParsed.toString(),
      finalUrl: finalParsed.toString(),
      hostname,
      siteName: classified.siteName,
      title: hostname,
      description: finalParsed.pathname && finalParsed.pathname !== '/' ? finalParsed.pathname : finalParsed.toString(),
      favicon: fallbackFavicon,
      kind: classified.kind,
      embedUrl: classified.embedUrl,
      canIframe: Boolean(classified.embedUrl),
    };
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const blockedByHeader = isFrameBlocked(res.headers);
  let kind: LinkPreviewKind = classified.kind;
  let embedUrl = classified.embedUrl;

  if (contentType.includes('application/pdf')) {
    kind = 'pdf';
    embedUrl = finalParsed.toString();
  } else if (contentType.startsWith('image/')) {
    kind = 'image';
    embedUrl = finalParsed.toString();
  } else if (contentType.startsWith('video/')) {
    kind = 'video';
    embedUrl = finalParsed.toString();
  }

  const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml+xml');
  if (!isHtml) {
    await res.body?.cancel().catch(() => {});
    const fileLabel = decodeURIComponent(finalParsed.pathname.split('/').filter(Boolean).pop() || hostname);
    return {
      url: initialParsed.toString(),
      finalUrl: finalParsed.toString(),
      hostname,
      siteName: classified.siteName,
      title: fileLabel,
      description: `${kind.toUpperCase()} document on ${hostname}`,
      image: kind === 'image' ? finalParsed.toString() : undefined,
      favicon: fallbackFavicon,
      contentType,
      kind,
      embedUrl,
      canIframe: Boolean(embedUrl || (!blockedByHeader && kind === 'pdf')),
    };
  }

  const html = await readLimitedText(res, MAX_HTML_BYTES);
  const ogTitle = extractMetaTag(html, 'property', 'og:title') || extractMetaTag(html, 'name', 'twitter:title');
  const ogDesc =
    extractMetaTag(html, 'property', 'og:description') ||
    extractMetaTag(html, 'name', 'twitter:description') ||
    extractMetaTag(html, 'name', 'description');
  const ogImage =
    extractMetaTag(html, 'property', 'og:image') ||
    extractMetaTag(html, 'property', 'og:image:secure_url') ||
    extractMetaTag(html, 'name', 'twitter:image');
  const ogSiteName = extractMetaTag(html, 'property', 'og:site_name');
  const themeColor = extractMetaTag(html, 'name', 'theme-color');
  const docTitle = extractTitle(html);

  const canIframe = Boolean(classified.embedUrl) || !blockedByHeader;

  return {
    url: initialParsed.toString(),
    finalUrl: finalParsed.toString(),
    hostname,
    siteName: ogSiteName || classified.siteName,
    title: ogTitle || docTitle || hostname,
    description: ogDesc || finalParsed.toString(),
    image: resolveImageUrl(ogImage, finalParsed.toString()),
    favicon: extractFavicon(html, finalParsed.toString()),
    themeColor: themeColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(themeColor) ? themeColor : undefined,
    contentType,
    kind,
    embedUrl: embedUrl || (!blockedByHeader ? finalParsed.toString() : undefined),
    canIframe,
  };
}
