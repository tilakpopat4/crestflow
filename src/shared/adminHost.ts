/**
 * Shared host classification and URL helpers for CrestFlow's standalone Admin subdomain.
 * Consumed by both Cloudflare Worker edge routing and the browser SPA router.
 */

export const MAIN_APP_URL = 'https://crestflow.space';
export const ADMIN_APP_URL = 'https://admin.crestflow.space';

const ADMIN_HOSTNAMES = new Set([
  'admin.crestflow.space',
  'admin.crestflow.app',
  'admin.localhost',
]);

const PRODUCTION_MAIN_HOSTNAMES = new Set([
  'crestflow.space',
  'www.crestflow.space',
  'crestflow.app',
  'www.crestflow.app',
]);

/**
 * Normalizes a raw hostname by trimming whitespace, lowercasing, and removing any port suffix.
 */
export function normalizeHostname(hostname?: string | null): string {
  if (!hostname) return '';
  return hostname.trim().toLowerCase().replace(/:\d+$/, '');
}

/**
 * Returns true if the hostname is a dedicated standalone Admin Panel host
 * (e.g. admin.crestflow.space, admin.crestflow.app, admin.localhost).
 */
export function isDedicatedAdminHostname(hostname?: string | null): boolean {
  const clean = normalizeHostname(hostname);
  if (!clean) return false;
  return ADMIN_HOSTNAMES.has(clean);
}

/**
 * Returns true if the hostname is a non-production dev/preview host where `?host=admin`
 * preview access is permitted. Strictly returns false on production main domains.
 */
export function isPreviewOrDevHostname(hostname?: string | null): boolean {
  const clean = normalizeHostname(hostname);
  if (!clean || PRODUCTION_MAIN_HOSTNAMES.has(clean)) return false;
  return (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.run.app') ||
    clean.endsWith('.workers.dev') ||
    clean.endsWith('.pages.dev')
  );
}

/**
 * Returns true when the given hostname and query string operate in standalone Admin Host Mode.
 * - Always true on `admin.crestflow.space`, `admin.crestflow.app`, or `admin.localhost`
 * - True on dev/preview hosts only when `?host=admin` is present
 * - Always false on production main domains (`crestflow.space`, `www.crestflow.space`)
 */
export function isAdminHostContext(hostname?: string | null, search: string = ''): boolean {
  if (isDedicatedAdminHostname(hostname)) return true;
  if (!isPreviewOrDevHostname(hostname)) return false;
  if (!search) return false;
  try {
    const sp = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    return (sp.get('host') || '').trim().toLowerCase() === 'admin';
  } catch {
    return false;
  }
}

/**
 * Browser-safe convenience check for standalone Admin Host Mode.
 */
export function isBrowserAdminHost(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  return isAdminHostContext(window.location.hostname, window.location.search);
}
