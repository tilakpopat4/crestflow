import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveRoute, AppRoute, RouteMatch } from '../src/lib/router';
import {
  AUTH_SESSION_COOKIE_NAME,
  hasAuthSessionCookie,
  isProtectedWorkspaceRoute,
  isPublicSupportingRoute,
  resolveAuthCardModeFromPath,
  resolveAuthenticatedRedirect,
  resolveAuthenticatedView,
  resolveUnauthenticatedRedirect,
} from '../src/lib/authRedirect';
import { AccessState, resolveAccessFromSnapshot, normalizeEntitlementPayload } from '../src/lib/accessState';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Auth Redirection, Session Cookie & Paywall Fuzz Suite', () => {
  it('1. Cookie marker parser strictly detects active CrestFlow auth cookie only', () => {
    assert.equal(hasAuthSessionCookie(''), false);
    assert.equal(hasAuthSessionCookie(`${AUTH_SESSION_COOKIE_NAME}=0`), false);
    assert.equal(hasAuthSessionCookie(`other=abc; ${AUTH_SESSION_COOKIE_NAME}=12`), false);
    assert.equal(hasAuthSessionCookie(`foo=bar; ${AUTH_SESSION_COOKIE_NAME}=1; baz=qux`), true);
  });

  it('2. Unauthenticated visitors can access landing & auth entry, never protected CRM paths', () => {
    assert.equal(resolveUnauthenticatedRedirect('/', 'dashboard', undefined), null);
    assert.equal(resolveUnauthenticatedRedirect('/landing', 'dashboard', 'promo'), null);
    assert.equal(resolveUnauthenticatedRedirect('/login', 'dashboard', 'auth'), null);
    assert.equal(resolveUnauthenticatedRedirect('/signup', 'dashboard', 'auth'), null);
    assert.equal(resolveUnauthenticatedRedirect('/privacy', 'privacy', undefined), null);
    assert.equal(resolveUnauthenticatedRedirect('/', 'admin', undefined), null);
    assert.equal(resolveAuthenticatedRedirect('/', undefined, 'admin'), null);
    assert.equal(resolveAuthenticatedRedirect('/', undefined, 'dashboard'), 'dashboard');
    assert.equal(
      resolveUnauthenticatedRedirect('/portfolio/a1b2c3d4e5f67890', 'portfolio', 'freelancer_profile'),
      null,
    );
    assert.equal(resolveUnauthenticatedRedirect('/invoice/inv_1234', 'invoices', 'public_invoice'), null);
    assert.equal(resolveUnauthenticatedRedirect('/unknown-404-path', 'not_found', undefined), null);

    // Every direct protected workspace/pricing path MUST bounce to /login when unauthenticated
    const protectedPaths = [
      '/dashboard',
      '/clients',
      '/work',
      '/invoices',
      '/reviews',
      '/onboarding',
      '/portfolio',
      '/profile',
      '/pricing',
      '/billing',
    ];
    for (const p of protectedPaths) {
      const match = resolveRoute(p);
      assert.equal(
        resolveUnauthenticatedRedirect(p, match.route, match.isSpecialMode),
        '/login',
        `Expected unauthenticated ${p} to redirect to /login`,
      );
    }
  });

  it('3. First-time user without payment/trial hits paywall; returning entitled user reaches CRM directly', () => {
    // First-time signup (status: 'none')
    const newSignup = resolveAccessFromSnapshot(normalizeEntitlementPayload({ status: 'none' }));
    assert.equal(newSignup.canWrite, false);
    assert.equal(
      resolveAuthenticatedView({
        isBlocked: false,
        route: 'dashboard',
        accessState: newSignup.state,
        canWrite: newSignup.canWrite,
        justStartedTrial: false,
        hasCompletedProfile: false,
      }),
      'paywall',
    );

    // After starting 7-day free trial -> onboarding then CRM dashboard
    const trialSnap = resolveAccessFromSnapshot(
      normalizeEntitlementPayload({
        status: 'trialing',
        plan: 'pro_trial',
        trialStartedAt: new Date().toISOString(),
        validUntil: new Date(Date.now() + 7 * 86400_000).toISOString(),
        trialUsed: true,
      }),
    );
    assert.equal(trialSnap.canWrite, true);
    assert.equal(
      resolveAuthenticatedView({
        isBlocked: false,
        route: 'dashboard',
        accessState: trialSnap.state,
        canWrite: trialSnap.canWrite,
        justStartedTrial: true,
        hasCompletedProfile: false,
      }),
      'onboarding',
    );
    assert.equal(
      resolveAuthenticatedView({
        isBlocked: false,
        route: 'dashboard',
        accessState: trialSnap.state,
        canWrite: trialSnap.canWrite,
        justStartedTrial: false,
        hasCompletedProfile: true,
      }),
      'crm',
    );

    // After paid Razorpay activation -> direct CRM dashboard
    const paidSnap = resolveAccessFromSnapshot(
      normalizeEntitlementPayload({
        status: 'active',
        plan: 'pro_yearly',
        validUntil: new Date(Date.now() + 300 * 86400_000).toISOString(),
      }),
    );
    assert.equal(paidSnap.canWrite, true);
    assert.equal(
      resolveAuthenticatedView({
        isBlocked: false,
        route: 'dashboard',
        accessState: paidSnap.state,
        canWrite: paidSnap.canWrite,
        justStartedTrial: false,
        hasCompletedProfile: false,
      }),
      'crm',
    );

    // Expired trial -> locked behind paywall
    assert.equal(
      resolveAuthenticatedView({
        isBlocked: false,
        route: 'invoices',
        accessState: 'expired',
        canWrite: false,
        justStartedTrial: false,
        hasCompletedProfile: true,
      }),
      'paywall',
    );
  });

  it('4. Fuzz test: 600 randomized route/auth/entitlement permutations preserve every invariant', () => {
    const rand = mulberry32(20261203);
    const samplePaths = [
      '/',
      '/dashboard',
      '/clients',
      '/work',
      '/invoices',
      '/reviews',
      '/onboarding',
      '/portfolio',
      '/profile',
      '/billing',
      '/pricing',
      '/privacy',
      '/terms',
      '/refund',
      '/cookies',
      '/contact',
      '/admin',
      '/login',
      '/signin',
      '/signup',
      '/register',
      '/landing',
      '/promo',
      '/portfolio/validid1234567',
      '/invoice/inv_abc123',
      '/random-typo-page',
    ];
    const sampleSearches = ['', '?theme=dark', '?plan=yearly', '?feedback=true', '?id=c1'];
    const states: AccessState[] = ['none', 'trialing', 'active', 'grace', 'expired', 'suspended'];

    for (let i = 0; i < 600; i++) {
      const rawPath = samplePaths[Math.floor(rand() * samplePaths.length)];
      const search = sampleSearches[Math.floor(rand() * sampleSearches.length)];
      const isAuthenticated = rand() > 0.45;
      const isBlocked = rand() > 0.9;
      const accessState = states[Math.floor(rand() * states.length)];
      const canWrite = accessState === 'trialing' || accessState === 'active' || accessState === 'grace';
      const justStartedTrial = rand() > 0.7;
      const hasCompletedProfile = rand() > 0.4;

      const match: RouteMatch = resolveRoute(rawPath, search);
      const cardMode = resolveAuthCardModeFromPath(rawPath, 'signin');
      assert.ok(cardMode === 'signin' || cardMode === 'signup');

      if (!isAuthenticated) {
        const redirectTarget = resolveUnauthenticatedRedirect(rawPath, match.route, match.isSpecialMode);
        const cleanLower = rawPath.toLowerCase();
        const isRoot = cleanLower === '/' || cleanLower === '';
        const isPublicShare =
          match.isSpecialMode === 'freelancer_profile' ||
          match.isSpecialMode === 'feedback' ||
          match.isSpecialMode === 'public_invoice';
        const isPublicEntry =
          isRoot ||
          match.isSpecialMode === 'auth' ||
          match.isSpecialMode === 'promo' ||
          match.route === 'admin' ||
          match.route === 'not_found' ||
          isPublicSupportingRoute(match.route);

        if (isPublicShare || isPublicEntry) {
          assert.equal(redirectTarget, null, `Public route ${rawPath}${search} must not bounce`);
        } else if (isProtectedWorkspaceRoute(match.route)) {
          assert.equal(
            redirectTarget,
            '/login',
            `Protected route ${rawPath}${search} MUST bounce unauthenticated visitors to /login`,
          );
        }
      } else {
        const authRedirect = resolveAuthenticatedRedirect(rawPath, match.isSpecialMode, match.route);
        if (
          match.route !== 'admin' &&
          (rawPath === '/' || match.isSpecialMode === 'auth' || match.isSpecialMode === 'promo')
        ) {
          assert.equal(authRedirect, 'dashboard');
        } else {
          assert.equal(authRedirect, null);
        }

        const view = resolveAuthenticatedView({
          isBlocked,
          route: match.route as AppRoute,
          accessState,
          canWrite,
          justStartedTrial,
          hasCompletedProfile,
        });

        if (isBlocked) {
          assert.equal(view, 'blocked');
        } else if (match.route === 'admin') {
          assert.equal(view, 'admin');
        } else if (!canWrite) {
          assert.equal(view, 'paywall', 'Unpaid/expired/none users cannot enter CRM dashboard');
        } else if (accessState === 'trialing' && (justStartedTrial || !hasCompletedProfile)) {
          assert.equal(view, 'onboarding');
        } else {
          assert.equal(view, 'crm');
        }
      }
    }
  });

  it('5. Production auth modules remove clone/legacy artifacts and enforce AGENTS.md <= 300 lines', () => {
    assert.equal(fs.existsSync(path.join(process.cwd(), 'src/components/auth/SignInCloneScreen.tsx')), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), 'src/components/auth/SignInCloneCard.tsx')), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), 'src/components/auth/VideoLandingHero.tsx')), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), 'src/components/auth/WorkflowIllustration.tsx')), false);

    const files = [
      'src/App.tsx',
      'src/lib/authRedirect.ts',
      'src/lib/router.ts',
      'src/shared/adminHost.ts',
      'src/components/access/AccessPaywallGate.tsx',
      'src/components/layout/SpecialRouteView.tsx',
      'src/components/auth/SignInScreen.tsx',
      'src/components/auth/SignInCard.tsx',
      'src/components/auth/SignInCardParts.tsx',
      'src/components/auth/OrganisedHeroLead.tsx',
    ];
    for (const rel of files) {
      const lines = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8').split('\n').length;
      assert.ok(lines <= 300, `${rel} exceeds 300 lines (${lines})`);
    }
  });
});
