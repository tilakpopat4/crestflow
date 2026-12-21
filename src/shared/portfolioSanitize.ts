import {
  PortfolioServiceItem,
  PortfolioSocialLinks,
  PortfolioWorkItem,
  PublicPortfolioProfile,
} from '../types/portfolio';
import { resolveAccessibleAccent } from './portfolioContrast';
import { parsePortfolioLinkUrl, parsePortfolioMediaUrl, sanitizeExternalHttpsUrl } from './portfolioEmbeds';
import { sanitizePlainText } from './portfolioValidation';

export const DEFAULT_PORTFOLIO_ACCENT = '#E1002D';

/**
 * Normalizes portfolio service items identically across client and Worker without undefined fields.
 */
export function sanitizePortfolioServices(services: unknown): PortfolioServiceItem[] {
  if (!Array.isArray(services)) return [];
  const out: PortfolioServiceItem[] = [];
  for (const raw of services.slice(0, 12)) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<PortfolioServiceItem>;
    const name = sanitizePlainText(item.name || '', 60);
    if (!name) continue;
    const clean: PortfolioServiceItem = {
      id: sanitizePlainText(item.id || crypto.randomUUID(), 80) || crypto.randomUUID(),
      name,
    };
    if (
      typeof item.startingPriceInr === 'number' &&
      Number.isFinite(item.startingPriceInr) &&
      item.startingPriceInr > 0
    ) {
      clean.startingPriceInr = item.startingPriceInr;
    }
    out.push(clean);
  }
  return out;
}

/**
 * Normalizes social link fields identically across client and Worker.
 */
export function sanitizePortfolioSocialLinks(raw: unknown): PortfolioSocialLinks {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    instagram: sanitizeExternalHttpsUrl(String(src.instagram || '')) || '',
    youtube: sanitizeExternalHttpsUrl(String(src.youtube || '')) || '',
    linkedin: sanitizeExternalHttpsUrl(String(src.linkedin || '')) || '',
    website: sanitizeExternalHttpsUrl(String(src.website || '')) || '',
  };
}

/**
 * Resolves a valid, accessible portfolio accent color defaulting to CrestFlow Red (#E1002D).
 */
export function resolvePortfolioAccentColor(accentColor?: unknown): string {
  const raw = typeof accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(accentColor.trim())
    ? accentColor.trim()
    : DEFAULT_PORTFOLIO_ACCENT;
  return resolveAccessibleAccent(raw, 'studio_dark').accent;
}

/**
 * Builds the canonical, firestore.rules-compliant PublicPortfolioProfile document.
 * Shared by both Worker API and client preview fallback so saved details never diverge.
 */
export function buildCanonicalPortfolioDoc(
  profile: Partial<PublicPortfolioProfile>,
  userId: string,
  handle: string,
): PublicPortfolioProfile {
  const showContact = profile.showContactButton === true;
  const rawOrder = Array.isArray(profile.sectionOrder) ? profile.sectionOrder : [];
  const validOrder = rawOrder.filter(
    (s): s is 'works' | 'testimonials' => s === 'works' || s === 'testimonials',
  );
  return {
    userId,
    username: handle,
    isPublished: profile.isPublished === true,
    searchIndexable: profile.searchIndexable === true,
    themePreset: 'studio_dark',
    accentColor: resolvePortfolioAccentColor(profile.accentColor),
    name: sanitizePlainText(profile.name || 'Freelancer', 120) || 'Freelancer',
    jobTitle: sanitizePlainText(profile.jobTitle || '', 120),
    headline: sanitizePlainText(profile.headline || '', 80),
    bio: sanitizePlainText(profile.bio || '', 2000),
    aboutText: sanitizePlainText(profile.aboutText || '', 5000),
    availability:
      profile.availability === 'limited' || profile.availability === 'closed'
        ? profile.availability
        : 'open',
    responseTimeText: sanitizePlainText(profile.responseTimeText || 'within 24 hours', 80) || 'within 24 hours',
    location: sanitizePlainText(profile.location || '', 100),
    freelanceStartDate: sanitizePlainText(profile.freelanceStartDate || '', 40),
    coverImageUrl: typeof profile.coverImageUrl === 'string' ? profile.coverImageUrl.trim().slice(0, 1000) : '',
    photoURL: typeof profile.photoURL === 'string' ? profile.photoURL.slice(0, 250000) : '',
    ctaLabel: profile.ctaLabel || 'Work with me',
    showContactButton: showContact,
    publicContactEmail: showContact ? sanitizePlainText(profile.publicContactEmail || '', 160) : '',
    publicWhatsApp: showContact ? sanitizePlainText(profile.publicWhatsApp || '', 40) : '',
    services: sanitizePortfolioServices(profile.services),
    skills: (Array.isArray(profile.skills) ? profile.skills : [])
      .map((s) => sanitizePlainText(s, 40))
      .filter(Boolean)
      .slice(0, 20),
    highlights: (Array.isArray(profile.highlights) ? profile.highlights : [])
      .map((s) => sanitizePlainText(s, 100))
      .filter(Boolean)
      .slice(0, 8),
    socialLinks: sanitizePortfolioSocialLinks(profile.socialLinks),
    sectionOrder: validOrder.length > 0 ? validOrder : ['works', 'testimonials'],
    showWorks: profile.showWorks !== false,
    showTestimonials: profile.showTestimonials !== false,
    updatedAt: Date.now(),
  };
}

/**
 * Builds the canonical, firestore.rules-compliant PortfolioWorkItem document.
 * Shared by both Worker API and client preview fallback for exact schema parity.
 */
export function buildCanonicalWorkDoc(item: Partial<PortfolioWorkItem>, userId: string): PortfolioWorkItem {
  const parsed = parsePortfolioMediaUrl(String(item.mediaUrl || '')) || parsePortfolioLinkUrl(String(item.mediaUrl || ''));
  if (!parsed) {
    throw new Error('Only valid HTTPS website, document, YouTube, Vimeo, Google Drive, or image URLs are supported.');
  }
  const isExplicitImage = item.mediaType === 'image';
  const workId = sanitizePlainText(item.id || crypto.randomUUID(), 80) || crypto.randomUUID();
  return {
    id: workId,
    userId,
    title: sanitizePlainText(item.title || 'Project', 140) || 'Project',
    category: sanitizePlainText(item.category || 'Project', 60) || 'Project',
    year: sanitizePlainText(item.year || String(new Date().getFullYear()), 10),
    clientLabel: sanitizePlainText(item.clientLabel || '', 80),
    description: sanitizePlainText(item.description || '', 240),
    mediaType: isExplicitImage ? 'image' : parsed.mediaType,
    mediaUrl: parsed.mediaUrl,
    embedUrl: isExplicitImage ? '' : parsed.embedUrl,
    thumbnailUrl:
      typeof item.thumbnailUrl === 'string' && item.thumbnailUrl.startsWith('https://')
        ? item.thumbnailUrl.slice(0, 1000)
        : parsed.defaultThumbnailUrl,
    isPortrait: item.isPortrait === true,
    featured: item.featured === true,
    status: item.status === 'published' ? 'published' : 'draft',
    order: typeof item.order === 'number' ? item.order : 0,
    createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    updatedAt: Date.now(),
  };
}
