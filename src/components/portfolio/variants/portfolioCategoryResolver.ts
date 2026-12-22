import type { OnboardingCategoryId } from '../../onboarding/OnboardingPersonaIcons';

export type PortfolioVariantSlug = 'video' | 'design' | 'code' | 'studio' | 'other';

export interface PortfolioVariantMeta {
  categoryId: OnboardingCategoryId;
  slug: PortfolioVariantSlug;
  label: string;
  subtitle: string;
  layoutTitle: string;
  description: string;
}

export const PORTFOLIO_VARIANT_OPTIONS: readonly PortfolioVariantMeta[] = [
  {
    categoryId: 'video',
    slug: 'video',
    label: 'Video & Motion',
    subtitle: 'Edits & Reels',
    layoutTitle: 'Showreel & Cut Stage',
    description: 'Cinema showreel player hero, 9:16 & 16:9 reel filter grid, pipeline specs, and edit booking.',
  },
  {
    categoryId: 'design',
    slug: 'design',
    label: 'Design & Visuals',
    subtitle: 'UI & Brand',
    layoutTitle: 'Editorial Case Canvas',
    description: 'Asymmetric visual gallery, color & type spec strips, expandable case breakdowns, and sprint packages.',
  },
  {
    categoryId: 'code',
    slug: 'code',
    label: 'Code & Digital',
    subtitle: 'Web & Apps',
    layoutTitle: 'Builder & Shipped Stack',
    description: 'Shipped products, production latency/uptime telemetry, interactive architecture modal, and build scopes.',
  },
  {
    categoryId: 'studio',
    slug: 'studio',
    label: 'Strategy & Studio',
    subtitle: 'Consulting & Copy',
    layoutTitle: 'Advisory & Outcome Brief',
    description: 'Executive thesis hero, measurable client ROI metrics, numbered case shifts, and retainer engagements.',
  },
  {
    categoryId: 'unicorn',
    slug: 'other',
    label: 'Other',
    subtitle: 'Multi-Craft',
    layoutTitle: 'Modular Multi-Craft Bento',
    description: 'Filterable multi-disciplinary showcase blending 3D, audio, product, and custom craft combinations.',
  },
];

export function resolveVariantFromSlug(slug?: string | null): PortfolioVariantMeta {
  const normalized = (slug || '').trim().toLowerCase();
  if (normalized === 'unicorn' || normalized === 'other') {
    return PORTFOLIO_VARIANT_OPTIONS[4];
  }
  return (
    PORTFOLIO_VARIANT_OPTIONS.find((opt) => opt.slug === normalized || opt.categoryId === normalized) ||
    PORTFOLIO_VARIANT_OPTIONS[0]
  );
}

/**
 * Resolves the matching portfolio layout category from a stored category ID or professional title.
 */
export function resolvePortfolioCategory(
  categoryOrTitle?: string | null,
): OnboardingCategoryId {
  const raw = (categoryOrTitle || '').trim().toLowerCase();
  if (!raw) return 'video';
  if (raw === 'video' || raw === 'design' || raw === 'code' || raw === 'studio' || raw === 'unicorn') {
    return raw;
  }
  if (/video|reel|film|motion|editor|cut|youtube|cinema/.test(raw)) return 'video';
  if (/strateg|studio|consult|copy|writer|marketing|growth|founder|advis/.test(raw)) return 'studio';
  if (/design|ui|ux|brand|visual|graphic|illustr|art/.test(raw)) return 'design';
  if (/code|dev|software|engineer|web|app|full[- ]?stack|frontend|backend/.test(raw)) return 'code';
  return 'unicorn';
}
