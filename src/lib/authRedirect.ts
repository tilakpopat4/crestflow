import type { AccessState } from './accessState';
import type { AppRoute, RouteMatch } from './router';

export const AUTH_SESSION_COOKIE_NAME = 'cf_auth_session';

const PUBLIC_SUPPORTING_ROUTES = new Set<AppRoute>([
  'privacy',
  'terms',
  'refund',
  'cookies',
  'contact',
]);

const PROTECTED_WORKSPACE_ROUTES = new Set<AppRoute>([
  'dashboard',
  'clients',
  'work',
  'invoices',
  'reviews',
  'onboarding',
  'portfolio',
  'profile',
  'pricing',
  'billing',
  'utils',
]);

export type AuthenticatedView = 'blocked' | 'admin' | 'paywall' | 'onboarding' | 'crm';

/**
 * Synchronizes a lightweight same-site session presence cookie when Firebase auth state changes.
 * Server authorization still relies on Firebase ID tokens; this ensures clean cookie lifecycle parity.
 */
export function syncAuthSessionCookie(isAuthenticated: boolean): void {
  if (typeof document === 'undefined') return;
  const secureFlag =
    typeof window !== 'undefined' && window.location?.protocol === 'https:' ? '; Secure' : '';
  if (isAuthenticated) {
    document.cookie = `${AUTH_SESSION_COOKIE_NAME}=1; Path=/; Max-Age=2592000; SameSite=Lax${secureFlag}`;
  } else {
    document.cookie = `${AUTH_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
  }
}

/**
 * Checks whether the browser currently holds an active CrestFlow auth session cookie marker.
 */
export function hasAuthSessionCookie(cookieHeader?: string): boolean {
  const source =
    cookieHeader !== undefined
      ? cookieHeader
      : typeof document !== 'undefined'
      ? document.cookie || ''
      : '';
  return source
    .split(';')
    .map((part) => part.trim())
    .some((part) => part === `${AUTH_SESSION_COOKIE_NAME}=1`);
}

export function isPublicSupportingRoute(route: AppRoute): boolean {
  return PUBLIC_SUPPORTING_ROUTES.has(route);
}

export function isProtectedWorkspaceRoute(route: AppRoute): boolean {
  return PROTECTED_WORKSPACE_ROUTES.has(route);
}

function normalizeCleanPath(pathname: string): string {
  const stripped = (pathname || '/').replace(/\/+$/, '');
  return (stripped || '/').toLowerCase();
}

/**
 * Determines whether an unauthenticated visitor on the current URL must be redirected to `/login`.
 * Allows public landing (`/`), promo, `/login`, `/signup`, `/admin`, legal pages,
 * `/404`, and tokenized public share views; blocks direct unauthenticated access to workspace/pricing URLs.
 */
export function resolveUnauthenticatedRedirect(
  pathname: string,
  route: AppRoute,
  isSpecialMode?: RouteMatch['isSpecialMode'],
): string | null {
  if (
    isSpecialMode === 'freelancer_profile' ||
    isSpecialMode === 'feedback' ||
    isSpecialMode === 'public_invoice' ||
    isSpecialMode === 'auth' ||
    isSpecialMode === 'promo'
  ) {
    return null;
  }

  if (
    route === 'not_found' ||
    route === 'admin' ||
    route === 'feature_tile' ||
    isPublicSupportingRoute(route)
  ) {
    return null;
  }

  const cleanPath = normalizeCleanPath(pathname);
  if (cleanPath === '/' || cleanPath === '') {
    return null;
  }

  if (isProtectedWorkspaceRoute(route)) {
    return '/login';
  }

  return null;
}

/**
 * Resolves initial card tab (`signup` vs `signin`) for unauthenticated `/login` vs `/signup` URLs.
 */
export function resolveAuthCardModeFromPath(
  pathname: string,
  fallback: 'signin' | 'signup' = 'signin',
): 'signin' | 'signup' {
  const cleanPath = normalizeCleanPath(pathname);
  if (cleanPath === '/signup' || cleanPath === '/register') return 'signup';
  if (cleanPath === '/login' || cleanPath === '/signin') return 'signin';
  return fallback;
}

/**
 * Determines whether an authenticated visitor on landing/auth/promo URLs should be redirected to `/dashboard`.
 * Never redirects standalone Admin Host Mode (`route === 'admin'`) away from the Admin Command Center.
 */
export function resolveAuthenticatedRedirect(
  pathname: string,
  isSpecialMode?: RouteMatch['isSpecialMode'],
  route?: AppRoute,
): AppRoute | null {
  if (route === 'admin') {
    return null;
  }
  if (isSpecialMode === 'auth' || isSpecialMode === 'promo') {
    return 'dashboard';
  }
  const cleanPath = normalizeCleanPath(pathname);
  if (cleanPath === '/' || cleanPath === '') {
    return 'dashboard';
  }
  return null;
}

export interface ResolveAuthenticatedViewInput {
  isBlocked: boolean | null;
  route: AppRoute;
  accessState: AccessState;
  canWrite: boolean;
  justStartedTrial: boolean;
  hasCompletedProfile: boolean;
}

/**
 * Computes the strict post-login gate:
 * blocked -> BlockedUserScreen
 * admin -> AdminTab
 * !canWrite (first-time none / expired / suspended) -> mandatory Payment & Trial Activation Wall
 * trialing & first setup -> Onboarding Wizard
 * active / grace / trialing (with profile) -> Main CRM Dashboard
 */
export function resolveAuthenticatedView(
  input: ResolveAuthenticatedViewInput,
): AuthenticatedView {
  if (input.isBlocked === true) return 'blocked';
  if (input.route === 'admin') return 'admin';
  if (!input.canWrite) return 'paywall';
  if (input.accessState === 'trialing' && (input.justStartedTrial || !input.hasCompletedProfile)) {
    return 'onboarding';
  }
  return 'crm';
}

/**
 * Redirects 7-day trial and non-paid users away from Portfolio routes directly to /pricing
 * once access state finishes loading.
 */
export function resolvePortfolioTrialRedirect(
  route: AppRoute,
  isPaidSubscriber: boolean,
  isAccessLoading: boolean,
): AppRoute | null {
  if (isAccessLoading) return null;
  if ((route === 'portfolio' || route === 'onboarding') && !isPaidSubscriber) {
    return 'pricing';
  }
  return null;
}
