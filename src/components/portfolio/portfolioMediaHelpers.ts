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

/**
 * Appends autoplay=1 query parameter to an embed URL if not already present.
 */
export function withAutoplay(embedUrl: string): string {
  try {
    const parsed = new URL(embedUrl);
    if (!parsed.searchParams.has('autoplay')) parsed.searchParams.set('autoplay', '1');
    return parsed.toString();
  } catch {
    return embedUrl;
  }
}
