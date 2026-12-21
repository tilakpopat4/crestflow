/**
 * Shared URL validation, SSRF protection, and document/website/media classification
 * used by both frontend preview components and backend metadata endpoints.
 */

export type LinkPreviewKind =
  | 'video'
  | 'image'
  | 'pdf'
  | 'doc'
  | 'sheet'
  | 'slide'
  | 'design'
  | 'code'
  | 'website';

export interface LinkPreviewMetadata {
  url: string;
  finalUrl: string;
  hostname: string;
  siteName: string;
  title: string;
  description: string;
  image?: string;
  favicon?: string;
  themeColor?: string;
  contentType?: string;
  kind: LinkPreviewKind;
  embedUrl?: string;
  canIframe: boolean;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif|bmp)(\?|#|$)/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i;
const PDF_EXT_RE = /\.pdf(\?|#|$)/i;
const DOC_EXT_RE = /\.(docx?|rtf|txt|md|odt)(\?|#|$)/i;
const SHEET_EXT_RE = /\.(xlsx?|csv|ods)(\?|#|$)/i;
const SLIDE_EXT_RE = /\.(pptx?|key|odp)(\?|#|$)/i;

/**
 * Validates that a string is a public http(s) URL and blocks private/loopback hosts.
 */
export function parseSafePublicUrl(rawUrl: string): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return null;
  }

  // Block IPv4 loopback, private, link-local, and CGNAT ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return null;
    }
  }

  // Block IPv6 loopback, link-local, and unique-local literals
  if (
    host === '::' ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.includes(':')
  ) {
    return null;
  }

  return parsed;
}

/**
 * Classifies a URL into a preview kind and resolves a safe embed URL when supported.
 */
export function classifyLinkTarget(rawUrl: string): {
  kind: LinkPreviewKind;
  embedUrl?: string;
  siteName: string;
} {
  const parsed = parseSafePublicUrl(rawUrl);
  if (!parsed) {
    return { kind: 'website', siteName: 'Link' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const full = parsed.toString();

  // YouTube
  const ytMatch = full.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (ytMatch?.[1]) {
    return {
      kind: 'video',
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}`,
      siteName: 'YouTube',
    };
  }

  // Vimeo
  const vimeoMatch = full.match(/vimeo\.com\/(?:video\/)?([0-9]+)/);
  if (vimeoMatch?.[1]) {
    return {
      kind: 'video',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      siteName: 'Vimeo',
    };
  }

  // Loom
  const loomMatch = full.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
  if (loomMatch?.[1]) {
    return {
      kind: 'video',
      embedUrl: `https://www.loom.com/embed/${loomMatch[1]}`,
      siteName: 'Loom',
    };
  }

  // Google Docs / Sheets / Slides / Forms
  if (host === 'docs.google.com') {
    const docMatch = parsed.pathname.match(/\/(document|spreadsheets|presentation|forms)\/d\/([a-zA-Z0-9_-]+)/);
    if (docMatch) {
      const [, docType, docId] = docMatch;
      const kind: LinkPreviewKind =
        docType === 'spreadsheets' ? 'sheet' : docType === 'presentation' ? 'slide' : 'doc';
      return {
        kind,
        embedUrl: `https://docs.google.com/${docType}/d/${docId}/preview`,
        siteName:
          docType === 'spreadsheets'
            ? 'Google Sheets'
            : docType === 'presentation'
              ? 'Google Slides'
              : 'Google Docs',
      };
    }
  }

  // Google Drive
  if (host === 'drive.google.com') {
    const driveMatch =
      parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
      parsed.searchParams.get('id')?.match(/^([a-zA-Z0-9_-]+)$/);
    const fileId = Array.isArray(driveMatch) ? driveMatch[1] : undefined;
    if (fileId) {
      return {
        kind: 'doc',
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        siteName: 'Google Drive',
      };
    }
  }

  // Figma
  if (host === 'figma.com' || host.endsWith('.figma.com')) {
    return {
      kind: 'design',
      embedUrl: `https://www.figma.com/embed?embed_host=crestflow&url=${encodeURIComponent(full)}`,
      siteName: 'Figma',
    };
  }

  // GitHub
  if (host === 'github.com' || host === 'gist.github.com') {
    return { kind: 'code', siteName: 'GitHub' };
  }

  // Direct file extensions
  if (IMAGE_EXT_RE.test(parsed.pathname)) {
    return { kind: 'image', embedUrl: full, siteName: host };
  }
  if (VIDEO_EXT_RE.test(parsed.pathname)) {
    return { kind: 'video', embedUrl: full, siteName: host };
  }
  if (PDF_EXT_RE.test(parsed.pathname)) {
    return { kind: 'pdf', embedUrl: full, siteName: host };
  }
  if (DOC_EXT_RE.test(parsed.pathname)) {
    return { kind: 'doc', siteName: host };
  }
  if (SHEET_EXT_RE.test(parsed.pathname)) {
    return { kind: 'sheet', siteName: host };
  }
  if (SLIDE_EXT_RE.test(parsed.pathname)) {
    return { kind: 'slide', siteName: host };
  }

  return { kind: 'website', siteName: host };
}
