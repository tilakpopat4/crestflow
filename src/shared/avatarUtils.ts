/**
 * Shared profile avatar helpers used across client UI components and edge link-preview handlers.
 */

const CUSTOM_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;
const EMAIL_AVATAR_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INSTAGRAM_HANDLE_RE = /^[A-Za-z0-9._]{1,30}$/;

/**
 * Extracts a clean Instagram handle from @username, username, or instagram.com URL.
 */
export function extractInstagramHandle(raw?: string | null): string | undefined {
  const input = typeof raw === 'string' ? raw.trim() : '';
  if (!input) return undefined;

  let candidate = input;
  if (/^https?:\/\//i.test(candidate) || /instagram\.com\//i.test(candidate)) {
    const withProto = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
    try {
      const parsed = new URL(withProto);
      if (!/(^|\.)instagram\.com$/i.test(parsed.hostname)) return undefined;
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      candidate = seg.replace(/^@+/, '');
    } catch {
      return undefined;
    }
  } else {
    candidate = candidate.replace(/^@+/, '').split(/[/?#]/)[0].trim();
  }

  return INSTAGRAM_HANDLE_RE.test(candidate) ? candidate : undefined;
}

/**
 * Normalizes an Instagram handle (@username, username, or full URL) into a canonical https://www.instagram.com/<handle>/ URL.
 */
export function normalizeInstagramUrl(raw?: string | null): string | undefined {
  const handle = extractInstagramHandle(raw);
  return handle ? `https://www.instagram.com/${handle}/` : undefined;
}

/**
 * Resolves a high-quality Instagram profile picture URL via our same-origin proxy endpoint.
 */
export function resolveInstagramAvatarUrl(instagram?: string | null): string | undefined {
  const handle = extractInstagramHandle(instagram);
  if (!handle) return undefined;
  return `/api/public/instagram-avatar?handle=${encodeURIComponent(handle)}`;
}

/**
 * Extracts and decodes the og:image URL from an Instagram public profile HTML response.
 */
export function extractInstagramOgImageUrl(html: string): string | undefined {
  if (!html) return undefined;
  const match =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (!match?.[1]) return undefined;
  return match[1].replace(/&amp;/g, '&').trim() || undefined;
}

/**
 * Browser-only helper: fetches an Instagram avatar via our same-origin proxy and
 * compresses it into a compact 128x128 WebP data URL so it renders reliably on
 * production even if edge datacenter IPs are rate-limited by Instagram.
 */
export async function cacheInstagramAvatarDataUrl(instagram?: string | null): Promise<string | undefined> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
  const proxyUrl = resolveInstagramAvatarUrl(instagram);
  if (!proxyUrl) return undefined;
  try {
    const res = await fetch(proxyUrl);
    if (!res.ok) return undefined;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objUrl;
      });
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(img, 0, 0, size, size);
      const webp = canvas.toDataURL('image/webp', 0.86);
      return /^data:image\/webp;base64,/i.test(webp) ? webp : canvas.toDataURL('image/jpeg', 0.86);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return undefined;
  }
}

/**
 * Unified client avatar resolver:
 * 1. Explicit uploaded/custom logoUrl (upgraded to HD)
 * 2. Instagram profile picture from handle/URL
 * 3. Email profile picture fallback
 */
export function resolveClientAvatarUrl(params: {
  logoUrl?: string | null;
  instagram?: string | null;
  email?: string | null;
}): string | undefined {
  const cleanLogo = upgradeAvatarQuality(params.logoUrl);
  const igAvatar = resolveInstagramAvatarUrl(params.instagram);
  if (cleanLogo && !/unavatar\.io/i.test(cleanLogo)) {
    return cleanLogo;
  }
  return igAvatar || cleanLogo || resolveEmailAvatarUrl(params.email);
}

export interface ParsedImageDataUrl {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64: string;
}

/**
 * Upgrades Google or Gravatar avatar URLs to high-resolution (512px) variants.
 */
export function upgradeAvatarQuality(url?: string | null): string | undefined {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean) return undefined;
  const driveMatch = clean.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]+)/i);
  if (driveMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w800`;
  }
  if (/googleusercontent\.com/i.test(clean)) {
    if (/=s\d+(-c)?/i.test(clean)) {
      return clean.replace(/=s\d+(-c)?/gi, '=s512-c');
    }
    return `${clean}${clean.includes('?') ? '&' : '?'}sz=512`;
  }
  if (/gravatar\.com\/avatar\//i.test(clean)) {
    return clean.replace(/([?&])s=\d+/i, '$1s=512');
  }
  return clean;
}

/**
 * Resolves the highest-quality profile picture for a client from an explicit photo URL
 * or their email address (via unavatar.io with fallback=false so 404 triggers clean initials fallback).
 */
export function resolveEmailAvatarUrl(
  email?: string | null,
  explicitPhotoUrl?: string | null,
): string | undefined {
  const upgraded = upgradeAvatarQuality(explicitPhotoUrl);
  if (upgraded) return upgraded;
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail || !EMAIL_AVATAR_RE.test(cleanEmail)) return undefined;
  return `https://unavatar.io/${encodeURIComponent(cleanEmail)}?fallback=false`;
}

/**
 * Returns true when the given photoURL is a user-uploaded image data URL
 * rather than a Google OAuth account photo or empty string.
 */
export function isCustomUploadedPhoto(photoURL?: string | null): boolean {
  if (typeof photoURL !== 'string') return false;
  return CUSTOM_IMAGE_DATA_URL_RE.test(photoURL.trim());
}

/**
 * Resolves the effective avatar URL to display inside the app:
 * custom uploaded profile photo first, then Google account photo fallback.
 */
export function resolveUserAvatarUrl(
  profilePhotoUrl?: string | null,
  authPhotoUrl?: string | null,
): string | undefined {
  const custom = typeof profilePhotoUrl === 'string' ? profilePhotoUrl.trim() : '';
  if (custom) return custom;
  const fallback = typeof authPhotoUrl === 'string' ? authPhotoUrl.trim() : '';
  return fallback || undefined;
}

/**
 * Parses a custom uploaded image data URL into its normalized MIME type and base64 body.
 */
export function parseImageDataUrl(dataUrl?: string | null): ParsedImageDataUrl | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.trim().match(CUSTOM_IMAGE_DATA_URL_RE);
  if (!match) return null;
  const rawSubtype = match[1].toLowerCase();
  const mimeType: ParsedImageDataUrl['mimeType'] =
    rawSubtype === 'png' ? 'image/png' : rawSubtype === 'webp' ? 'image/webp' : 'image/jpeg';
  return { mimeType, base64: match[2] };
}

/**
 * Decodes a standard base64 string into binary bytes for HTTP image responses.
 */
export function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
