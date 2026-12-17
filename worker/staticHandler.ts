import { Env } from './types';
import {
  extractOnboardingHandle,
  fetchFreelancerPublicMeta,
  injectPersonalizedOnboardingMeta,
} from './onboardingMeta';
import { injectPublicRouteHtml } from './publicSeoHtml';
import { isAdminHostContext } from '../src/shared/adminHost';

const CSP_REPORT_ONLY_DEFAULT = false;

export function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function isKnownAppRoute(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const known = new Set([
    '/',
    '/index.html',
    '/dashboard',
    '/utils',
    '/clients',
    '/work',
    '/work-log',
    '/invoices',
    '/invoice',
    '/reviews',
    '/onboarding',
    '/client-onboarding',
    '/portfolio',
    '/profile',
    '/settings',
    '/pricing',
    '/plans',
    '/billing',
    '/subscription',
    '/privacy',
    '/privacy-policy',
    '/terms',
    '/terms-of-service',
    '/contact',
    '/refund',
    '/refund-policy',
    '/cancellation',
    '/cookies',
    '/cookie-policy',
    '/login',
    '/signin',
    '/signup',
    '/register',
    '/landing',
    '/promo',
    '/feature-tile',
    '/404',
  ]);

  if (known.has(clean)) return true;
  if (extractOnboardingHandle(pathname)) return true;
  if (/^\/invoice\/[a-z0-9_-]+$/i.test(clean)) return true;
  return false;
}

export async function handleStaticAsset(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const response = await env.ASSETS.fetch(request);

  if (url.pathname === '/sw.js') {
    const newHeaders = new Headers(response.headers);
    newHeaders.set('Content-Type', 'application/javascript; charset=utf-8');
    newHeaders.set('Service-Worker-Allowed', '/');
    newHeaders.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    return new Response(response.body, {
      status: response.status,
      headers: newHeaders,
    });
  }

  if (url.pathname === '/manifest.json') {
    const newHeaders = new Headers(response.headers);
    newHeaders.set('Content-Type', 'application/manifest+json; charset=utf-8');
    return new Response(response.body, {
      status: response.status,
      headers: newHeaders,
    });
  }

  if (url.pathname.startsWith('/assets/')) {
    const ct = response.headers.get('content-type') || '';
    if (ct.includes('text/html') || response.status === 404) {
      return new Response('Asset not found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }
    return response;
  }

  const ct = response.headers.get('content-type') || '';
  if (ct.includes('text/html') || url.pathname === '/' || !url.pathname.includes('.')) {
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');

    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "font-src 'self' https://fonts.gstatic.com data:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
      "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com/gsi/client https://www.googletagmanager.com https://checkout.razorpay.com https://challenges.cloudflare.com https://static.cloudflareinsights.com",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://accounts.google.com https://*.firebaseapp.com https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com",
      "connect-src 'self' https://accounts.google.com https://challenges.cloudflare.com https://*.googleapis.com https://*.googleusercontent.com https://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebasestorage.googleapis.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://api.razorpay.com https://lumberjack.razorpay.com https://utfs.io https://*.ufs.sh https://n0ohengfxq.ufs.sh https://cloudflareinsights.com",
      "img-src 'self' data: blob: https://*.googleusercontent.com https://firebasestorage.googleapis.com https://i.ytimg.com https://i.vimeocdn.com https://vumbnail.com https://drive.google.com https://utfs.io https://*.ufs.sh https://n0ohengfxq.ufs.sh",
      "media-src 'self' https://utfs.io https://*.ufs.sh https://n0ohengfxq.ufs.sh blob: data:",
      "object-src 'none'",
      "form-action 'self'",
    ].join('; ');
    const useReportOnly = CSP_REPORT_ONLY_DEFAULT || env.CSP_REPORT_ONLY === 'true' || env.CSP_REPORT_ONLY === '1';
    headers.set(useReportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', csp);

    const cleanRequestPath = url.pathname.toLowerCase().replace(/\/+$/, '') || '/';

    if (isAdminHostContext(url.hostname, url.search)) {
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      const isExplicit404 = cleanRequestPath === '/404' || cleanRequestPath === '/not-found';
      try {
        const rawHtml = await response.text();
        const noindexHtml = rawHtml
          .replace(/<title>[\s\S]*?<\/title>/i, '<title>Admin Command Center | CrestFlow</title>')
          .replace(
            /<meta\s+name=["']robots["'][^>]*>/i,
            '<meta name="robots" content="noindex, nofollow, noarchive" />',
          );
        headers.set('Content-Type', 'text/html; charset=utf-8');
        return new Response(noindexHtml, {
          status: isExplicit404 ? 404 : 200,
          statusText: isExplicit404 ? 'Not Found' : 'OK',
          headers,
        });
      } catch {
        return new Response(response.body, {
          status: isExplicit404 ? 404 : 200,
          statusText: isExplicit404 ? 'Not Found' : 'OK',
          headers,
        });
      }
    }

    const isKnown = isKnownAppRoute(url.pathname);
    if (!isKnown) {
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(response.body, {
        status: 404,
        statusText: 'Not Found',
        headers,
      });
    }

    // Token-scoped public invoice routes must never be indexed
    if (/^\/invoice\/[a-zA-Z0-9_-]+$/i.test(url.pathname.replace(/\/+$/, ''))) {
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      try {
        const rawHtml = await response.text();
        const noindexHtml = rawHtml.replace(
          /<meta\s+name=["']robots["'][^>]*>/i,
          '<meta name="robots" content="noindex, nofollow, noarchive" />'
        );
        headers.set('Content-Type', 'text/html; charset=utf-8');
        return new Response(noindexHtml, { status: 200, statusText: 'OK', headers });
      } catch {}
    }

    const portfolioUsername = extractOnboardingHandle(url.pathname);
    if (portfolioUsername) {
      try {
        const rawHtml = await response.text();
        const profile = await fetchFreelancerPublicMeta(portfolioUsername, env);
        if (profile && profile.isPublished) {
          if (!profile.searchIndexable) {
            headers.set('X-Robots-Tag', 'noindex, nofollow');
          }
          const personalizedHtml = injectPersonalizedOnboardingMeta(rawHtml, profile, `${url.origin}/portfolio/${portfolioUsername}`, portfolioUsername);
          headers.set('Content-Type', 'text/html; charset=utf-8');
          return new Response(personalizedHtml, { status: 200, statusText: 'OK', headers });
        }
        headers.set('X-Robots-Tag', 'noindex, nofollow');
        headers.set('Content-Type', 'text/html; charset=utf-8');
        return new Response(rawHtml, { status: 404, statusText: 'Not Found', headers });
      } catch (err) {
        console.warn('[handleStaticAsset] Portfolio meta injection failed:', err);
      }
    }

    const rawCleanPath = url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const cleanPath = rawCleanPath === '/index.html' ? '/' : rawCleanPath;
    const publicEnrichedRoutes = new Set([
      '/',
      '/landing',
      '/promo',
      '/pricing',
      '/plans',
      '/terms',
      '/terms-of-service',
      '/privacy',
      '/privacy-policy',
      '/refund',
      '/refund-policy',
      '/cookies',
      '/cookie-policy',
      '/contact',
    ]);
    if (publicEnrichedRoutes.has(cleanPath)) {
      try {
        const rawHtml = await response.text();
        const enrichedHtml = injectPublicRouteHtml(rawHtml, cleanPath, env.BASE_URL || 'https://crestflow.space');
        if (enrichedHtml) {
          headers.set('Content-Type', 'text/html; charset=utf-8');
          return new Response(enrichedHtml, { status: 200, statusText: 'OK', headers });
        }
      } catch (err) {
        console.warn('[handleStaticAsset] Public HTML enrichment failed:', err);
      }
    }

    // Prevent search engines from indexing private authenticated workspace, login, or admin routes
    headers.set('X-Robots-Tag', 'noindex, nofollow');

    return new Response(response.body, {
      status: 200,
      statusText: 'OK',
      headers,
    });
  }

  return response;
}
