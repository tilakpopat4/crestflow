/**
 * Canonical host detection utilities isolating the CrestFlow Admin Command Center
 * to admin.crestflow.space in production (or ?host=admin on local/preview hosts).
 */

export const MAIN_APP_URL = 'https://crestflow.space';
export const ADMIN_APP_URL = 'https://admin.crestflow.space';

const DEDICATED_ADMIN_HOSTS = new Set([
  'admin.crestflow.space',
  'admin.localhost',
]);

/**
 * Returns true when the hostname is the dedicated standalone Admin Portal subdomain.
 */
export function isDedicatedAdminHostname(hostname: string): boolean {
  const normalized = (hostname || '').trim().toLowerCase().replace(/:\d+$/, '');
  return DEDICATED_ADMIN_HOSTS.has(normalized);
}

/**
 * Returns true on local development and ephemeral preview hosts where ?host=admin is allowed.
 */
function isDevOrPreviewHostname(hostname: string): boolean {
  const normalized = (hostname || '').trim().toLowerCase().replace(/:\d+$/, '');
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.run.app') ||
    normalized.endsWith('.workers.dev') ||
    normalized.endsWith('.pages.dev')
  );
}

/**
 * Returns true when the current hostname/query context should render the Admin Portal.
 */
export function isAdminHostContext(hostname: string, search: string = ''): boolean {
  if (isDedicatedAdminHostname(hostname)) return true;
  if (!isDevOrPreviewHostname(hostname)) return false;
  try {
    const params = new URLSearchParams(search);
    return (params.get('host') || '').trim().toLowerCase() === 'admin';
  } catch {
    return false;
  }
}

/**
 * Browser convenience wrapper checking whether the active window is in Admin Host Mode.
 */
export function isBrowserAdminHost(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  return isAdminHostContext(window.location.hostname, window.location.search);
}
