import { PortfolioMediaType, PortfolioWorkItem } from '../../types/portfolio';
import { ParsedPortfolioMedia } from '../../shared/portfolioEmbeds';

export type MediaKindOverride = 'auto' | 'video' | 'image';

/**
 * Detects portrait (9:16) aspect ratio from common vertical-video URL patterns.
 */
export function detectPortraitFromUrl(rawUrl: string): boolean {
  const lower = rawUrl.trim().toLowerCase();
  return (
    /youtube\.com\/shorts\//.test(lower) ||
    /instagram\.com\/(?:reel|reels)\//.test(lower) ||
    /tiktok\.com\//.test(lower) ||
    /[?&#/](?:portrait|vertical|9:16|9x16)\b/.test(lower)
  );
}

/**
 * Probes image or video thumbnail dimensions to determine portrait orientation automatically.
 */
export async function resolveAutoPortrait(
  rawUrl: string,
  mediaType: PortfolioWorkItem['mediaType'],
  thumbnailUrl?: string,
): Promise<boolean> {
  if (detectPortraitFromUrl(rawUrl)) return true;
  const probeUrl = thumbnailUrl || (mediaType === 'image' ? rawUrl : '');
  if (!probeUrl || typeof Image === 'undefined') return false;
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), 2500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img.naturalHeight > img.naturalWidth);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = probeUrl;
  });
}

/**
 * Resolves final mediaType, embedUrl, and thumbnailUrl from parsed URL, server metadata, and user override.
 */
export function resolveWorkMediaChoice(
  parsed: ParsedPortfolioMedia,
  mediaKind: MediaKindOverride,
  meta?: { thumbnailUrl?: string; mediaType?: PortfolioMediaType; embedUrl?: string },
): { mediaType: PortfolioMediaType; embedUrl: string; thumbnailUrl: string } {
  let thumbnailUrl = meta?.thumbnailUrl || parsed.defaultThumbnailUrl;
  if (mediaKind === 'image') {
    if (parsed.mediaType === 'drive' && parsed.videoId) {
      thumbnailUrl = `https://drive.google.com/thumbnail?id=${parsed.videoId}&sz=w1600`;
    }
    return { mediaType: 'image', embedUrl: '', thumbnailUrl };
  }
  if (mediaKind === 'video') {
    return { mediaType: parsed.mediaType, embedUrl: parsed.embedUrl, thumbnailUrl };
  }
  const mediaType = meta?.mediaType || parsed.mediaType;
  const embedUrl = mediaType === 'image' ? '' : (meta?.embedUrl ?? parsed.embedUrl);
  return { mediaType, embedUrl, thumbnailUrl };
}

/**
 * Probes whether a Google Drive file URL is an image by loading its view endpoint in an Image element.
 */
export async function probeDriveIsImage(rawUrl: string): Promise<boolean> {
  if (typeof Image === 'undefined') return false;
  const match = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/) || rawUrl.match(/[?&]id=([a-zA-Z0-9_-]{10,120})/);
  const driveId = match?.[1];
  if (!driveId) return false;
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img.naturalWidth > 0);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = `https://drive.google.com/uc?export=view&id=${driveId}`;
  });
}

const warmedOrigins = new Set<string>();

/**
 * Injects a one-time <link rel="preconnect"> hint on hover/touch so the TLS handshake
 * completes before the user clicks Play on a YouTube, Vimeo, or Google Drive embed.
 */
export function warmVideoProviderConnection(embedUrl?: string): void {
  if (!embedUrl || typeof document === 'undefined') return;
  try {
    const origin = new URL(embedUrl).origin;
    const targets =
      origin === 'https://www.youtube-nocookie.com'
        ? [origin, 'https://i.ytimg.com']
        : origin === 'https://drive.google.com'
          ? [origin, 'https://lh3.googleusercontent.com']
          : [origin];
    for (const href of targets) {
      if (warmedOrigins.has(href)) continue;
      warmedOrigins.add(href);
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = href;
      link.crossOrigin = 'anonymous';
      document.head.appendChild(link);
    }
  } catch {
    // ignore malformed URLs
  }
}

/**
 * Returns optimized [primary, fallback] thumbnail URLs for portfolio cards.
 * - Upgrades YouTube hqdefault -> maxresdefault (crisp 16:9, no black bars) with hqdefault fallback.
 * - Upgrades Google Drive thumbnail redirects -> direct lh3.googleusercontent.com/d/{id} CDN
 *   (no 302 redirect, Access-Control-Allow-Origin: *, sharper image) with original URL fallback.
 */
export function resolveCardThumbnailCandidates(url: string, isVideo: boolean): [string, string] {
  if (!url) return ['', ''];
  if (isVideo && /^https:\/\/i\.ytimg\.com\/vi\/([^/]+)\/hqdefault\.jpg$/.test(url)) {
    return [url.replace('/hqdefault.jpg', '/maxresdefault.jpg'), url];
  }
  const driveThumbMatch = url.match(/drive\.google\.com\/thumbnail\?[^#]*\bid=([a-zA-Z0-9_-]{10,120})/);
  if (driveThumbMatch?.[1]) {
    const size = isVideo ? 'w1000' : 'w1400';
    return [`https://lh3.googleusercontent.com/d/${driveThumbMatch[1]}=${size}`, url];
  }
  return [url, ''];
}

const FAILED_THUMBS_KEY = 'cf_failed_thumbs_v1';

export function readFailedThumbCache(): Record<string, boolean> {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(FAILED_THUMBS_KEY) : null;
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveFailedThumbCache(next: Record<string, boolean>): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(FAILED_THUMBS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota / privacy mode
  }
}

/**
 * Appends autoplay=1 (plus inline/clean playback params for YouTube) to an embed URL.
 */
export function withAutoplay(embedUrl: string): string {
  try {
    const parsed = new URL(embedUrl);
    if (!parsed.searchParams.has('autoplay')) parsed.searchParams.set('autoplay', '1');
    if (parsed.hostname.includes('youtube-nocookie.com')) {
      if (!parsed.searchParams.has('playsinline')) parsed.searchParams.set('playsinline', '1');
      if (!parsed.searchParams.has('iv_load_policy')) parsed.searchParams.set('iv_load_policy', '3');
    }
    return parsed.toString();
  } catch {
    return embedUrl;
  }
}
