import { PortfolioMediaType } from '../types/portfolio';
import { parseSafePublicUrl } from './linkPreview';

export interface ParsedPortfolioMedia {
  mediaType: PortfolioMediaType;
  mediaUrl: string;
  embedUrl: string;
  defaultThumbnailUrl: string;
  videoId?: string;
}

export const ALLOWED_IMAGE_HOSTS = new Set([
  'i.ytimg.com',
  'i.vimeocdn.com',
  'vumbnail.com',
  'drive.google.com',
  'lh3.googleusercontent.com',
  'utfs.io',
  'n0ohengfxq.ufs.sh',
  'images.unsplash.com',
]);

/**
 * Checks whether an HTTPS URL belongs to an allowlisted image host.
 * Rejects javascript:, data:, http:, and arbitrary third-party hosts.
 */
export function isAllowedImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (ALLOWED_IMAGE_HOSTS.has(host)) return true;
  return host.endsWith('.ufs.sh') || host.endsWith('.googleusercontent.com');
}

/**
 * Validates and normalizes an external HTTPS URL (social links, reference links).
 */
export function sanitizeExternalHttpsUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  return parsed.toString();
}

function extractYouTubeId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    return seg && /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : null;
  }
  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host === 'www.youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      const v = parsed.searchParams.get('v');
      return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? v : null;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts')) {
      return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
    }
  }
  return null;
}

function extractVimeoId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host !== 'vimeo.com' && host !== 'www.vimeo.com' && host !== 'player.vimeo.com') return null;
  const parts = parsed.pathname.split('/').filter(Boolean);
  const candidate = parts[0] === 'video' ? parts[1] : parts[0];
  return candidate && /^\d{5,15}$/.test(candidate) ? candidate : null;
}

function extractDriveFileId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com') return null;
  const match = parsed.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]{10,120})(?:\/(?:view|preview|edit))?$/);
  if (match) return match[1];
  const idParam = parsed.searchParams.get('id');
  return idParam && /^[a-zA-Z0-9_-]{10,120}$/.test(idParam) ? idParam : null;
}

/**
 * Strictly parses a work item media URL against the embed & image host allowlist.
 * YouTube URLs are normalized to youtube-nocookie.com; Vimeo to player.vimeo.com; Drive to /preview.
 */
export function parsePortfolioMediaUrl(rawUrl: string): ParsedPortfolioMedia | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;

  const ytId = extractYouTubeId(parsed);
  if (ytId) {
    return {
      mediaType: 'youtube',
      mediaUrl: trimmed,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`,
      defaultThumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      videoId: ytId,
    };
  }

  const vimeoId = extractVimeoId(parsed);
  if (vimeoId) {
    return {
      mediaType: 'vimeo',
      mediaUrl: trimmed,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
      defaultThumbnailUrl: `https://vumbnail.com/${vimeoId}.jpg`,
      videoId: vimeoId,
    };
  }

  const driveId = extractDriveFileId(parsed);
  if (driveId) {
    return {
      mediaType: 'drive',
      mediaUrl: trimmed,
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      defaultThumbnailUrl: `https://drive.google.com/thumbnail?id=${driveId}&sz=w800`,
      videoId: driveId,
    };
  }

  if (isAllowedImageUrl(trimmed)) {
    return {
      mediaType: 'image',
      mediaUrl: trimmed,
      embedUrl: '',
      defaultThumbnailUrl: trimmed,
    };
  }

  return null;
}

/**
 * Parses any SSRF-safe public HTTPS website or document URL as a portfolio link item.
 */
export function parsePortfolioLinkUrl(rawUrl: string): ParsedPortfolioMedia | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return null;
  const parsed = parseSafePublicUrl(trimmed);
  if (!parsed || parsed.protocol !== 'https:') return null;
  return {
    mediaType: 'link',
    mediaUrl: parsed.toString(),
    embedUrl: '',
    defaultThumbnailUrl: '',
  };
}
