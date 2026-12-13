import { describe, it } from 'node:test';
import assert from 'node:assert';
import { resolveRoute, getRoutePath } from '../src/lib/router';
import {
  cleanUsername,
  isValidUsername,
  getUserHandle,
  getOnboardingUrl,
  getPublicProfileUrl,
  hasConfiguredUsername,
  getPortalUrl,
} from '../src/lib/userHandle';
import { SITE_URL } from '../src/lib/siteConfig';

describe('CrestFlow Multi-Page Routing Architecture', () => {
  it('resolves root "/" to dashboard', () => {
    const match = resolveRoute('/');
    assert.strictEqual(match.route, 'dashboard');
    assert.strictEqual(match.path, '/dashboard');
  });

  it('resolves canonical workspace paths', () => {
    assert.strictEqual(resolveRoute('/dashboard').route, 'dashboard');
    assert.strictEqual(resolveRoute('/clients').route, 'clients');
    assert.strictEqual(resolveRoute('/work').route, 'work');
    assert.strictEqual(resolveRoute('/invoices').route, 'invoices');
    assert.strictEqual(resolveRoute('/reviews').route, 'reviews');
    assert.strictEqual(resolveRoute('/onboarding').route, 'onboarding');
    assert.strictEqual(resolveRoute('/profile').route, 'profile');
    assert.strictEqual(resolveRoute('/pricing').route, 'pricing');
    assert.strictEqual(resolveRoute('/billing').route, 'billing');
    assert.strictEqual(resolveRoute('/privacy').route, 'privacy');
    assert.strictEqual(resolveRoute('/terms').route, 'terms');
    assert.strictEqual(resolveRoute('/contact').route, 'contact');
    assert.strictEqual(resolveRoute('/refund').route, 'refund');
    assert.strictEqual(resolveRoute('/cookies').route, 'cookies');
    assert.strictEqual(resolveRoute('/cookie-policy').route, 'cookies');

    // /login and /signup routes
    const loginMatch = resolveRoute('/login');
    assert.strictEqual(loginMatch.path, '/login');
    assert.strictEqual(loginMatch.isSpecialMode, 'auth');

    const signupMatch = resolveRoute('/signup');
    assert.strictEqual(signupMatch.path, '/signup');
    assert.strictEqual(signupMatch.isSpecialMode, 'auth');
  });

  it('resolves legacy path aliases to canonical routes', () => {
    assert.strictEqual(resolveRoute('/settings').route, 'profile');
    assert.strictEqual(resolveRoute('/plans').route, 'pricing');
    assert.strictEqual(resolveRoute('/subscription').route, 'billing');
    assert.strictEqual(resolveRoute('/work-log').route, 'work');
    assert.strictEqual(resolveRoute('/invoice').route, 'invoices');
    assert.strictEqual(resolveRoute('/client-onboarding').route, 'onboarding');
    assert.strictEqual(resolveRoute('/refund-policy').route, 'refund');
  });

  it('correctly parses search params into route params', () => {
    const match = resolveRoute('/clients', '?id=client_987&filter=active');
    assert.strictEqual(match.route, 'clients');
    assert.strictEqual(match.params.id, 'client_987');
    assert.strictEqual(match.params.filter, 'active');
  });

  it('resolves /portfolio/<username> with lowercase alphanumeric usernames and blocks punctuated or legacy onboarding URLs', () => {
    const match = resolveRoute('/portfolio/tilakpopat');
    assert.strictEqual(match.route, 'portfolio');
    assert.strictEqual(match.path, '/portfolio/tilakpopat');
    assert.strictEqual(match.isSpecialMode, 'freelancer_profile');
    assert.strictEqual(match.params.freelancerId, 'tilakpopat');
    assert.strictEqual(match.params.username, 'tilakpopat');

    // Punctuated, reserved, too-short, and legacy onboarding URLs must NOT resolve to public portfolios
    assert.strictEqual(resolveRoute('/portfolio/tilak-studio').route, 'not_found');
    assert.strictEqual(resolveRoute('/portfolio/cfp_9k8m7n6p5q4r').route, 'not_found');
    assert.strictEqual(resolveRoute('/portfolio/admin').route, 'not_found');
    assert.strictEqual(resolveRoute('/portfolio/ab').route, 'not_found');
    assert.strictEqual(resolveRoute('/tilakpopat2007/onboarding').route, 'not_found');
    assert.strictEqual(resolveRoute('/tilakpopat2007/publicprofile').route, 'not_found');
    assert.strictEqual(resolveRoute('/onboarding/fl_abc123').route, 'not_found');
  });

  it('identifies special mode routes accurately', () => {
    const feedbackMatch = resolveRoute('/', '?feedback=true');
    assert.strictEqual(feedbackMatch.isSpecialMode, 'feedback');
  });

  it('derives clean professional handles and URL paths', () => {
    // 1. From explicit username
    assert.strictEqual(getUserHandle({ username: 'tilakpopat' }, null), 'tilakpopat');

    // 2. From email prefix when username is unset
    assert.strictEqual(getUserHandle({ email: 'tilakpopat2007@gmail.com' }, null), 'tilakpopat2007');

    // 3. From user displayName when no email
    assert.strictEqual(getUserHandle({ name: 'Tilak Popat' }, null), 'tilak-popat');

    // 4. URL builders with centralized SITE_URL and custom origins
    assert.strictEqual(SITE_URL, 'https://crestflow.space');
    assert.strictEqual(
      getOnboardingUrl('tilakpopat2007'),
      'https://crestflow.space/tilakpopat2007/onboarding'
    );
    assert.strictEqual(
      getPublicProfileUrl('tilakpopat2007'),
      'https://crestflow.space/tilakpopat2007/onboarding'
    );
    assert.strictEqual(
      getPortalUrl('tilakpopat2007'),
      'https://crestflow.space/portal?freelancerId=tilakpopat2007'
    );
    assert.strictEqual(
      getOnboardingUrl('tilakpopat2007', 'https://crestflow.space'),
      'https://crestflow.space/tilakpopat2007/onboarding'
    );
    assert.strictEqual(
      getPublicProfileUrl('tilakpopat2007', 'https://crestflow.space'),
      'https://crestflow.space/tilakpopat2007/onboarding'
    );

    // 5. Validation and cleaning
    assert.strictEqual(cleanUsername('Tilak Popat #1!'), 'tilak-popat-1');
    assert.strictEqual(isValidUsername('tilakpopat2007'), true);
    assert.strictEqual(isValidUsername('admin'), false); // Reserved
    assert.strictEqual(isValidUsername('ab'), false); // Too short
    assert.strictEqual(hasConfiguredUsername({ username: 'tilakpopat2007' }), true);
    assert.strictEqual(hasConfiguredUsername({ username: '' }), false);
    assert.strictEqual(hasConfiguredUsername({}), false);
  });

  it('generates canonical route paths with optional query parameters', () => {
    assert.strictEqual(getRoutePath('profile'), '/profile');
    assert.strictEqual(getRoutePath('clients', { id: 'cl_1' }), '/clients?id=cl_1');
    assert.strictEqual(getRoutePath('invoices'), '/invoices');
    assert.strictEqual(getRoutePath('not_found'), '/404');
  });

  it('resolves unknown paths outside existing sitemaps to "not_found"', () => {
    assert.strictEqual(resolveRoute('/unknown-route').route, 'not_found');
    assert.strictEqual(resolveRoute('/some/nested/invalid/path').route, 'not_found');
    assert.strictEqual(resolveRoute('/foobar').route, 'not_found');
    assert.strictEqual(resolveRoute('/404').route, 'not_found');
    assert.strictEqual(resolveRoute('/not-found').route, 'not_found');
  });

  it('isolates Admin Panel to admin.crestflow.space and ?host=admin on dev/preview while returning not_found for /admin on main domain', () => {
    assert.strictEqual(resolveRoute('/admin').route, 'not_found');
    assert.strictEqual(resolveRoute('/admin', '', 'crestflow.space').route, 'not_found');
    assert.strictEqual(resolveRoute('/admin/', '', 'crestflow.space').route, 'not_found');
    assert.strictEqual(resolveRoute('/sitemap', '', 'crestflow.space').route, 'not_found');
    assert.strictEqual(resolveRoute('/admin', '?host=admin', 'crestflow.space').route, 'not_found');
    assert.strictEqual(resolveRoute('/', '?host=admin', 'crestflow.space').route, 'dashboard');
    assert.strictEqual(resolveRoute('/', '?host=admin', 'www.crestflow.space').route, 'dashboard');

    const prodAdminRoot = resolveRoute('/', '', 'admin.crestflow.space');
    assert.strictEqual(prodAdminRoot.route, 'admin');
    assert.strictEqual(prodAdminRoot.path, '/');

    const prodAdminLegacy = resolveRoute('/admin', '', 'admin.crestflow.space');
    assert.strictEqual(prodAdminLegacy.route, 'admin');
    assert.strictEqual(prodAdminLegacy.path, '/');

    const localPreviewAdmin = resolveRoute('/', '?host=admin', 'localhost');
    assert.strictEqual(localPreviewAdmin.route, 'admin');
    assert.strictEqual(localPreviewAdmin.path, '/');

    const cloudPreviewAdmin = resolveRoute('/', '?host=admin', 'ais-dev-preview.run.app');
    assert.strictEqual(cloudPreviewAdmin.route, 'admin');
    assert.strictEqual(cloudPreviewAdmin.path, '/');
  });
});
