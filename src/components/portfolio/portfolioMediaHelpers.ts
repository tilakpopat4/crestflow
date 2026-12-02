import { PortfolioWorkItem } from '../../types/portfolio';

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
  const probeUrl = mediaType === 'image' ? rawUrl : thumbnailUrl || '';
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
