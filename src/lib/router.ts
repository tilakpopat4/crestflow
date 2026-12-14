/**
 * Canonical route definitions and path resolution for CrestFlow multi-page architecture.
 */
import { validatePortfolioUsername } from '../shared/portfolioValidation';
import { isAdminHostContext } from '../shared/adminHost';

export type AppRoute =
  | 'dashboard'
  | 'clients'
  | 'work'
  | 'invoices'
  | 'reviews'
  | 'onboarding'
  | 'portfolio'
  | 'profile'
  | 'pricing'
  | 'billing'
  | 'admin'
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'cookies'
  | 'contact'
  | 'feature_tile'
  | 'utils'
  | 'not_found';

export interface RouteMatch {
  route: AppRoute;
  path: string;
  params: Record<string, string>;
  isSpecialMode?: 'freelancer_profile' | 'feedback' | 'auth' | 'promo' | 'public_invoice';
}

export const ROUTE_PATHS: Record<AppRoute, string> = {
  dashboard: '/dashboard',
  clients: '/clients',
  work: '/work',
  invoices: '/invoices',
  reviews: '/reviews',
  onboarding: '/onboarding',
  portfolio: '/portfolio',
  profile: '/profile',
  pricing: '/pricing',
  billing: '/billing',
  admin: '/admin',
  privacy: '/privacy',
  terms: '/terms',
  refund: '/refund',
  cookies: '/cookies',
  contact: '/contact',
  feature_tile: '/feature-tile',
  utils: '/utils',
  not_found: '/404',
};

/**
 * Resolves the canonical AppRoute from the current pathname, search parameters, and optional hostname.
 * Standalone Admin Host Mode (admin.crestflow.space or ?host=admin on dev/preview) isolates
 * the Admin Command Center from the main domain.
 */
export function resolveRoute(pathname: string, search: string = '', hostname?: string): RouteMatch {
  const rawPath = pathname.replace(/\/+$/, '') || '/';
  const cleanPath = rawPath.toLowerCase();
  const searchParams = new URLSearchParams(search);
  const params: Record<string, string> = {};
  searchParams.forEach((val, key) => {
    params[key] = val;
  });

  const effectiveHost =
    hostname !== undefined
      ? hostname
      : typeof window !== 'undefined' && window.location
        ? window.location.hostname
        : '';

  if (isAdminHostContext(effectiveHost, search)) {
    if (cleanPath === '/404' || cleanPath === '/not-found') {
      return { route: 'not_found', path: '/404', params };
    }
    return { route: 'admin', path: '/admin', params };
  }

  // Check special URL modes first
  if (searchParams.get('feedback') === 'true') {
    return { route: 'dashboard', path: cleanPath, params, isSpecialMode: 'feedback' };
  }

  // Canonical Public Portfolio URL: /portfolio/<username> (lowercase alphanumeric only)
  const portfolioPublicMatch = rawPath.match(/^\/portfolio\/([^/]+)\/?$/i);
  if (portfolioPublicMatch) {
    const check = validatePortfolioUsername(portfolioPublicMatch[1]);
    if (check.valid) {
      return {
        route: 'portfolio',
        path: `/portfolio/${check.handle}`,
        params: { ...params, freelancerId: check.handle, username: check.handle },
        isSpecialMode: 'freelancer_profile',
      };
    }
  }

  const invoiceShareMatch = rawPath.match(/^\/invoice\/([a-zA-Z0-9_-]{4,128})\/?$/i);
  if (invoiceShareMatch) {
    const invoiceId = invoiceShareMatch[1];
    return {
      route: 'invoices',
      path: `/invoice/${invoiceId}`,
      params: { ...params, invoiceId, t: params.t || '' },
      isSpecialMode: 'public_invoice',
    };
  }

  // Exact path or alias matching
  switch (cleanPath) {
    case '':
    case '/':
      return { route: 'dashboard', path: '/dashboard', params };

    case '/dashboard':
      return { route: 'dashboard', path: '/dashboard', params };

    case '/clients':
      return { route: 'clients', path: '/clients', params };

    case '/work':
    case '/work-log':
      return { route: 'work', path: '/work', params };

    case '/invoices':
    case '/invoice':
      return { route: 'invoices', path: '/invoices', params };

    case '/reviews':
      return { route: 'reviews', path: '/reviews', params };

    case '/onboarding':
    case '/client-onboarding':
      return { route: 'onboarding', path: '/onboarding', params };

    case '/portfolio':
      return { route: 'portfolio', path: '/portfolio', params };

    case '/profile':
    case '/settings':
      return { route: 'profile', path: '/profile', params };

    case '/pricing':
    case '/plans':
      return { route: 'pricing', path: '/pricing', params };

    case '/billing':
    case '/subscription':
      return { route: 'billing', path: '/billing', params };

    case '/privacy':
      return { route: 'privacy', path: '/privacy', params };

    case '/terms':
      return { route: 'terms', path: '/terms', params };

    case '/contact':
      return { route: 'contact', path: '/contact', params };

    case '/login':
    case '/signin':
      return { route: 'dashboard', path: '/login', params, isSpecialMode: 'auth' };

    case '/signup':
    case '/register':
      return { route: 'dashboard', path: '/signup', params, isSpecialMode: 'auth' };

    case '/landing':
    case '/promo':
      return { route: 'dashboard', path: '/landing', params, isSpecialMode: 'promo' };

    case '/refund':
    case '/refund-policy':
    case '/cancellation':
      return { route: 'refund', path: '/refund', params };

    case '/cookies':
    case '/cookie-policy':
      return { route: 'cookies', path: '/cookies', params };

    case '/feature-tile':
      return { route: 'feature_tile', path: '/feature-tile', params };

    case '/utils':
      return { route: 'utils', path: '/utils', params };

    case '/404':
    case '/not-found':
      return { route: 'not_found', path: '/404', params };

    default:
      // Fallback: check hash routes for backwards compatibility (never expose /admin on main host)
      const hash = (typeof window !== 'undefined' ? window.location.hash : '').toLowerCase();
      if (hash.includes('pricing') || hash.includes('plans')) return { route: 'pricing', path: '/pricing', params };
      if (hash.includes('billing') || hash.includes('subscription')) return { route: 'billing', path: '/billing', params };
      if (hash.includes('privacy')) return { route: 'privacy', path: '/privacy', params };
      if (hash.includes('terms')) return { route: 'terms', path: '/terms', params };
      if (hash.includes('contact')) return { route: 'contact', path: '/contact', params };
      if (hash.includes('refund')) return { route: 'refund', path: '/refund', params };
      if (hash.includes('cookie')) return { route: 'cookies', path: '/cookies', params };
      if (hash.includes('profile') || hash.includes('settings')) return { route: 'profile', path: '/profile', params };
      if (hash.includes('reviews')) return { route: 'reviews', path: '/reviews', params };
      if (hash.includes('work')) return { route: 'work', path: '/work', params };
      if (hash.includes('clients')) return { route: 'clients', path: '/clients', params };
      if (hash.includes('invoices') || hash.includes('invoice')) return { route: 'invoices', path: '/invoices', params };
      if (hash.includes('onboarding')) return { route: 'onboarding', path: '/onboarding', params };
      if (hash.includes('dashboard')) return { route: 'dashboard', path: '/dashboard', params };

      return { route: 'not_found', path: cleanPath, params };
  }
}

/**
 * Returns the URL path string for an AppRoute.
 */
export function getRoutePath(route: AppRoute, queryParams?: Record<string, string>): string {
  const basePath = ROUTE_PATHS[route] || '/dashboard';
  if (!queryParams || Object.keys(queryParams).length === 0) {
    return basePath;
  }
  const search = new URLSearchParams(queryParams).toString();
  return `${basePath}?${search}`;
}
