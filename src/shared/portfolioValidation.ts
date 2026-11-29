import { PortfolioCtaLabel } from '../types/portfolio';
import { RESERVED_HANDLES, cleanUsername, isValidUsername } from '../lib/userHandle';

export const ALLOWED_CTA_LABELS: readonly PortfolioCtaLabel[] = [
  'Work with me',
  'Book a discovery call',
  'Start a project',
  'Request a quote',
];

/**
 * Strips HTML tags and control characters from plain-text portfolio fields.
 */
export function sanitizePlainText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Escapes HTML special characters for server-side meta/template injection.
 */
export function escapeHtmlText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates that a handle is well-formed and not in RESERVED_HANDLES.
 */
export function validatePortfolioUsername(raw: string): { valid: boolean; handle: string; error?: string } {
  const handle = cleanUsername(raw);
  if (!handle) return { valid: false, handle: '', error: 'Username is required.' };
  if (RESERVED_HANDLES.has(handle)) {
    return { valid: false, handle, error: `"${handle}" is a reserved route.` };
  }
  if (!isValidUsername(handle)) {
    return { valid: false, handle, error: 'Use 3-30 lowercase letters, numbers, hyphens, or underscores.' };
  }
  return { valid: true, handle };
}

/**
 * Computes human-readable years/months active from an ISO/YYYY-MM-DD start date.
 */
export function formatYearsActive(startDate?: string): string | null {
  if (!startDate || typeof startDate !== 'string') return null;
  const ts = Date.parse(startDate);
  if (Number.isNaN(ts)) return null;
  const diffDays = Math.max(1, Math.floor((Date.now() - ts) / 86400000));
  const years = Math.floor(diffDays / 365.25);
  if (years >= 1) return `${years}+ ${years === 1 ? 'year' : 'years'} active`;
  const months = Math.max(1, Math.floor(diffDays / 30.4375));
  return `${months} ${months === 1 ? 'month' : 'months'} active`;
}

/**
 * Computes portfolio completeness score (0-100) and actionable suggestions.
 */
export function computePortfolioCompleteness(input: {
  name?: string;
  jobTitle?: string;
  headline?: string;
  bio?: string;
  servicesCount: number;
  publishedWorksCount: number;
  photoURL?: string;
}): { score: number; suggestions: string[] } {
  const checks: Array<{ ok: boolean; weight: number; tip: string }> = [
    { ok: Boolean(input.name?.trim() && input.jobTitle?.trim()), weight: 15, tip: 'Add your name and job title.' },
    { ok: Boolean(input.headline?.trim()), weight: 15, tip: 'Write a short hero headline (under 80 chars).' },
    { ok: Boolean(input.bio?.trim()), weight: 15, tip: 'Add a short bio explaining what you do.' },
    { ok: input.servicesCount > 0, weight: 20, tip: 'Add at least one service with optional starting rate.' },
    { ok: input.publishedWorksCount > 0, weight: 25, tip: 'Publish at least one sample work item.' },
    { ok: Boolean(input.photoURL?.trim()), weight: 10, tip: 'Upload or link your avatar photo.' },
  ];
  const score = checks.reduce((acc, c) => acc + (c.ok ? c.weight : 0), 0);
  const suggestions = checks.filter((c) => !c.ok).map((c) => c.tip);
  return { score, suggestions };
}
