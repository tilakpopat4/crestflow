import { Env } from './types';
import { fromFirestoreValue, parseServiceAccount, getGoogleAccessToken } from './firestore';
import { parseImageDataUrl } from '../src/shared/avatarUtils';

export interface PublicFreelancerMeta {
  userId: string;
  username?: string;
  name: string;
  professionalTitle?: string;
  headline?: string;
  servicesDescription?: string;
  workExperienceBio?: string;
  photoURL?: string;
  coverImageUrl?: string;
  freelanceStartDate?: string | null;
  isPublished?: boolean;
  searchIndexable?: boolean;
  updatedAt?: number;
}

/**
 * Extracts unguessable portfolioId from /portfolio/:portfolioId.
 * Predictable /:username/onboarding routes are intentionally rejected.
 */
export function extractOnboardingHandle(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '');
  const match = clean.match(/^\/portfolio\/([a-zA-Z0-9_-]{12,64})$/i);
  return match ? match[1] : null;
}

/**
 * Calculates human-readable experience duration like "9 months", "1 yr, 4 mos", or "2 years".
 */
export function calculateExperienceText(startDateStr?: string | null): string {
  if (!startDateStr || typeof startDateStr !== 'string') return 'verified professional';

  const parts = startDateStr.split('-');
  let start: Date;
  if (parts.length === 3) {
    start = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  } else {
    start = new Date(startDateStr);
  }

  if (isNaN(start.getTime())) return 'verified professional';

  const now = new Date();
  const diffDays = Math.max(1, Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

  if (diffDays < 30) return `${diffDays} days`;

  const years = Math.floor(diffDays / 365.25);
  const remainingDays = diffDays % 365.25;
  const months = Math.floor(remainingDays / 30.4375);

  if (years > 0) {
    if (months > 0) return `${years} ${years === 1 ? 'yr' : 'yrs'}, ${months} ${months === 1 ? 'mo' : 'mos'}`;
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }

  return `${months} ${months === 1 ? 'month' : 'months'}`;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Fetches public freelancer data for link preview personalization.
 */
export async function fetchFreelancerPublicMeta(portfolioId: string, env: Env): Promise<PublicFreelancerMeta | null> {
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(portfolioId) || !env.FIREBASE_SERVICE_ACCOUNT) return null;

  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const token = await getGoogleAccessToken(creds);
    const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;
    const linkRes = await fetch(`${base}/portfolioLinks/${encodeURIComponent(portfolioId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!linkRes.ok) return null;
    const linkDoc = (await linkRes.json()) as { fields?: Record<string, any> };
    const handle = linkDoc.fields?.handle ? String(fromFirestoreValue(linkDoc.fields.handle)) : '';
    if (!handle) return null;

    const res = await fetch(`${base}/publicProfiles/${encodeURIComponent(handle)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as { fields?: Record<string, any> };
    if (!doc.fields) return null;
    const raw: Record<string, any> = {};
    for (const [k, v] of Object.entries(doc.fields)) raw[k] = fromFirestoreValue(v);
    return {
      userId: raw.userId || handle,
      username: raw.username || handle,
      name: raw.name || 'Freelancer',
      professionalTitle: raw.jobTitle || '',
      headline: raw.headline || '',
      servicesDescription: raw.headline || '',
      workExperienceBio: raw.bio || '',
      photoURL: raw.photoURL || '',
      coverImageUrl: raw.coverImageUrl || '',
      freelanceStartDate: raw.freelanceStartDate || null,
      isPublished: raw.isPublished === true,
      searchIndexable: raw.searchIndexable === true,
      updatedAt: Number(raw.updatedAt || 0),
    };
  } catch (err) {
    console.warn('[OnboardingMeta] portfolioLinks fetch error:', err);
    return null;
  }
}

/**
 * Injects personalized Open Graph and Twitter Card tags into HTML template.
 */
export function injectPersonalizedOnboardingMeta(
  html: string,
  profile: PublicFreelancerMeta,
  canonicalUrl: string,
  portfolioId?: string
): string {
  const name = profile.name || 'Freelancer';
  const expText = calculateExperienceText(profile.freelanceStartDate);
  const title = profile.headline
    ? `${name}${profile.professionalTitle ? ` — ${profile.professionalTitle}` : ''}`
    : `Claim The Service of ${name}`;

  const description = profile.headline
    ? `${profile.headline} • Having ${expText} experience. View portfolio and submit a project brief on CrestFlow.`
    : `Having ${expText} experience${profile.servicesDescription ? ` in ${profile.servicesDescription}` : ''}. Submit your project brief and onboard directly with ${name} on CrestFlow.`;

  const customImage = parseImageDataUrl(profile.photoURL);
  const resolvedPortfolioId = portfolioId || extractOnboardingHandle((() => {
    try {
      return new URL(canonicalUrl).pathname;
    } catch {
      return '';
    }
  })());
  let origin = 'https://crestflow.space';
  try {
    origin = new URL(canonicalUrl).origin;
  } catch {}

  const useCustomAvatar = Boolean(customImage && resolvedPortfolioId);
  const versionParam = profile.updatedAt ? `?v=${profile.updatedAt}` : '';
  const photoUrl = useCustomAvatar
    ? `${origin}/api/public/portfolio/${encodeURIComponent(resolvedPortfolioId!)}/avatar${versionParam}`
    : 'https://crestflow.space/app_logo_icon.png';
  const imageType = useCustomAvatar ? customImage!.mimeType : 'image/png';
  const imageDim = useCustomAvatar ? '400' : '512';
  const imageAlt = useCustomAvatar
    ? `${name} — Portfolio on CrestFlow`
    : `${name} | CrestFlow`;

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safePhoto = escapeHtml(photoUrl);
  const safeUrl = escapeHtml(canonicalUrl);
  const safeImageAlt = escapeHtml(imageAlt);

  let updated = html;

  if (!profile.searchIndexable) {
    if (/<meta\s+name=["']robots["'][^>]*>/i.test(updated)) {
      updated = updated.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, nofollow" />');
    } else {
      updated = updated.replace('</head>', '  <meta name="robots" content="noindex, nofollow" />\n</head>');
    }
  }

  updated = updated.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${safeUrl}" />`,
  );

  // Replace <title>
  updated = updated.replace(/<title>.*?<\/title>/i, `<title>${safeTitle} | CrestFlow</title>`);

  // Replace meta title & description
  updated = updated.replace(/<meta\s+name=["']title["'][^>]*>/i, `<meta name="title" content="${safeTitle}" />`);
  updated = updated.replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${safeDesc}" />`);

  // Replace Open Graph tags
  updated = updated.replace(/<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${safeTitle}" />`);
  updated = updated.replace(/<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${safeDesc}" />`);
  updated = updated.replace(/<meta\s+property=["']og:image["'][^>]*>/i, `<meta property="og:image" content="${safePhoto}" />`);
  updated = updated.replace(/<meta\s+property=["']og:image:secure_url["'][^>]*>/i, `<meta property="og:image:secure_url" content="${safePhoto}" />`);
  updated = updated.replace(/<meta\s+property=["']og:image:type["'][^>]*>/i, `<meta property="og:image:type" content="${imageType}" />`);
  updated = updated.replace(/<meta\s+property=["']og:image:width["'][^>]*>/i, `<meta property="og:image:width" content="${imageDim}" />`);
  updated = updated.replace(/<meta\s+property=["']og:image:height["'][^>]*>/i, `<meta property="og:image:height" content="${imageDim}" />`);
  updated = updated.replace(/<meta\s+property=["']og:image:alt["'][^>]*>/i, `<meta property="og:image:alt" content="${safeImageAlt}" />`);
  updated = updated.replace(/<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${safeUrl}" />`);

  // Replace Twitter Card tags
  updated = updated.replace(/<meta\s+name=["']twitter:title["'][^>]*>/i, `<meta name="twitter:title" content="${safeTitle}" />`);
  updated = updated.replace(/<meta\s+name=["']twitter:description["'][^>]*>/i, `<meta name="twitter:description" content="${safeDesc}" />`);
  updated = updated.replace(/<meta\s+name=["']twitter:image["'][^>]*>/i, `<meta name="twitter:image" content="${safePhoto}" />`);
  updated = updated.replace(/<meta\s+name=["']twitter:image:alt["'][^>]*>/i, `<meta name="twitter:image:alt" content="${safeImageAlt}" />`);
  updated = updated.replace(/<meta\s+name=["']twitter:url["'][^>]*>/i, `<meta name="twitter:url" content="${safeUrl}" />`);

  return updated;
}
