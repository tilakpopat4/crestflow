/**
 * Shared profile avatar helpers used across client UI components and edge link-preview handlers.
 */

const CUSTOM_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;

export interface ParsedImageDataUrl {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64: string;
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
