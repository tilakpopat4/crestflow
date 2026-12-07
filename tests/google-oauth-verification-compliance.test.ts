import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { handleStaticAsset, isKnownAppRoute } from '../worker/staticHandler';
import { injectPublicRouteHtml } from '../worker/publicSeoHtml';
import { resolveUnauthenticatedRedirect } from '../src/lib/authRedirect';
import { resolveRoute } from '../src/lib/router';

const ROOT = process.cwd();
const RAW_INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');

function createMockEnv() {
  return {
    BASE_URL: 'https://crestflow.space',
    ASSETS: {
      fetch: async () =>
        new Response(RAW_INDEX_HTML, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
    },
  } as any;
}

describe('Google OAuth Verification Compliance Suite', () => {
  it('1. Homepage (/) and wrangler.jsonc serve HTTP 200 pre-hydration HTML explaining CrestFlow purpose and Google APIs compliance without login wall', async () => {
    const wranglerRaw = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf-8');
    assert.ok(wranglerRaw.includes('"run_worker_first"'), 'wrangler.jsonc must set run_worker_first for SSR public routes');
    assert.ok(wranglerRaw.includes('"/"') && wranglerRaw.includes('"/privacy"'), 'run_worker_first must include / and /privacy');
    assert.ok(RAW_INDEX_HTML.includes('<!--ssr-root-start-->'), 'index.html must include pre-hydration fallback for /');

    const res = await handleStaticAsset(new Request('https://crestflow.space/'), createMockEnv());
    assert.strictEqual(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes('<title>CrestFlow | End-to-End CRM for Freelancers &amp; UPI Invoicing</title>'));
    assert.ok(html.includes('<link rel="canonical" href="https://crestflow.space/" />'));
    assert.ok(html.includes('CrestFlow'), 'Must include exact app name CrestFlow');
    assert.ok(html.includes('drive.file'), 'Must explain Google Drive drive.file scope purpose');
    assert.ok(html.includes('gmail.send') && html.includes('gmail.compose'), 'Must explain Gmail scope purpose');
    assert.ok(html.includes('Google APIs Terms of Service'), 'Must state Google APIs Terms of Service compliance');
    assert.ok(html.includes('AI NCII'), 'Must explicitly affirm no AI NCII usage');
    assert.ok(html.includes('href="/privacy"'), 'Must link directly to Privacy Policy');
    assert.strictEqual(resolveUnauthenticatedRedirect('/', resolveRoute('/').route), null, 'Homepage must never redirect unauthenticated visitors to login');
  });

  it('2. Privacy Policy (/privacy) replaces homepage pre-hydration HTML with full Limited Use, scopes, and Human Access Restriction content', async () => {
    const res = await handleStaticAsset(new Request('https://crestflow.space/privacy'), createMockEnv());
    assert.strictEqual(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes('<title>Privacy Policy | CrestFlow</title>'));
    assert.ok(html.includes('<link rel="canonical" href="https://crestflow.space/privacy" />'));
    assert.ok(html.includes('CrestFlow Privacy Policy'), 'Must render Privacy Policy heading');
    assert.ok(!html.includes('<h1>CrestFlow — End-to-End CRM'), 'Privacy route must replace homepage ssr-root content cleanly');
    assert.ok(
      html.includes('Google API Services User Data Policy') && html.includes('Limited Use'),
      'Must include Google Limited Use disclosure',
    );
    assert.ok(html.includes('Human Access Restriction'), 'Must include Human Access Restriction disclosure');
    assert.ok(html.includes('https://www.googleapis.com/auth/drive.file'), 'Must disclose Drive scope');
    assert.ok(html.includes('https://www.googleapis.com/auth/gmail.send'), 'Must disclose Gmail send scope');
    assert.ok(html.includes('https://www.googleapis.com/auth/gmail.compose'), 'Must disclose Gmail compose scope');
    assert.ok(html.includes('https://myaccount.google.com/permissions'), 'Must include Google revocation link');
    assert.ok(html.includes('AI NCII'), 'Must affirm no AI NCII usage');
    assert.ok(!html.includes('Pending Legal Verification'), 'Must not display draft verification notice');
    assert.strictEqual(isKnownAppRoute('/cookies'), true, '/cookies must be recognized as a known app route');
  });

  it('3. Hydrated PrivacyPolicyPage, HomepagePurposeSection, LandingHeader, and homepage copy match OAuth requirements', () => {
    const privacySrc = fs.readFileSync(path.join(ROOT, 'src/components/PrivacyPolicyPage.tsx'), 'utf-8');
    const landingSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/TestLandingPage.tsx'), 'utf-8');
    const purposeSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/HomepagePurposeSection.tsx'), 'utf-8');
    const headerSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/LandingHeader.tsx'), 'utf-8');
    const footerSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/StickyFooter.tsx'), 'utf-8');

    assert.ok(!privacySrc.includes('Pending Legal Verification'), 'PrivacyPolicyPage must not display draft status');
    assert.ok(privacySrc.includes('Google API Services User Data Policy'), 'PrivacyPolicyPage must state Limited Use');
    assert.ok(privacySrc.includes('Human Access Restriction'), 'PrivacyPolicyPage must state Human Access Restriction');
    assert.ok(privacySrc.includes('https://www.googleapis.com/auth/drive.file'));
    assert.ok(privacySrc.includes('https://www.googleapis.com/auth/gmail.send'));
    assert.ok(privacySrc.includes('https://www.googleapis.com/auth/gmail.compose'));
    assert.ok(privacySrc.includes('AI NCII'));

    assert.ok(landingSrc.includes('Meet CrestFlow'), 'Hero must use exact CrestFlow casing');
    assert.ok(!landingSrc.includes('Meet Crestflow'), 'Hero must not use mismatched lowercase Crestflow');
    assert.ok(landingSrc.includes('<LandingHeader'), 'Homepage must render LandingHeader');
    assert.ok(landingSrc.includes('<HomepagePurposeSection'), 'Homepage must render visible HomepagePurposeSection');
    assert.ok(headerSrc.includes('CrestFlow') && headerSrc.includes('/privacy'), 'Header must display CrestFlow brand and Privacy Policy link');
    assert.ok(purposeSrc.includes('drive.file') && purposeSrc.includes('gmail.send') && purposeSrc.includes('AI NCII'), 'Purpose section must visibly document Google APIs and non-AI-NCII compliance');
    assert.ok(footerSrc.includes('Google Drive') && footerSrc.includes('Gmail'), 'Footer summary must describe CRM and Workspace integrations');
  });

  it('4. Public routes bypass auth loading skeleton, IntroLoader never blocks default visits, and unique OAuth logo exists', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
    const publicViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/PublicPageView.tsx'), 'utf-8');
    const introSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/IntroLoader.tsx'), 'utf-8');

    const publicRouteIdx = appSrc.indexOf('if (isPublicSupportingRoute(currentRoute))');
    const skeletonIdx = appSrc.indexOf('return <WorkspaceShellSkeleton />');
    assert.ok(publicRouteIdx > 0 && publicRouteIdx < skeletonIdx, 'Public legal routes must render before WorkspaceShellSkeleton');
    assert.ok(appSrc.includes('hasAuthSessionCookie()'), 'Homepage must avoid workspace skeleton when visitor has no auth cookie');
    assert.ok(publicViewSrc.includes("onNavigate(user ? 'dashboard' : '/')"), 'Public logo must route unauthenticated visitors back to /');
    assert.ok(introSrc.includes("params.get('intro') !== '1'"), 'IntroLoader must stay disabled by default so reviewers see homepage immediately');

    for (const logoRel of ['public/crestflow-oauth-logo.png', 'public/app_logo_icon.png']) {
      const buf = fs.readFileSync(path.join(ROOT, logoRel));
      assert.ok(buf.length > 5000, `${logoRel} should be a full-resolution PNG badge`);
      assert.deepStrictEqual(Array.from(buf.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47], `${logoRel} must be a valid PNG`);
    }
  });

  it('5. injectPublicRouteHtml handles unknown routes safely and all touched files stay <= 300 lines', () => {
    assert.strictEqual(injectPublicRouteHtml(RAW_INDEX_HTML, '/dashboard'), null);
    const filesToCheck = [
      'worker/publicSeoHtml.ts',
      'worker/staticHandler.ts',
      'src/components/PrivacyPolicyPage.tsx',
      'src/test-landing/TestLandingPage.tsx',
      'src/test-landing/LandingHeader.tsx',
      'src/test-landing/HomepagePurposeSection.tsx',
      'src/test-landing/IntroLoader.tsx',
      'src/test-landing/StickyFooter.tsx',
      'src/App.tsx',
      'src/components/layout/PublicPageView.tsx',
    ];
    for (const rel of filesToCheck) {
      const lineCount = fs.readFileSync(path.join(ROOT, rel), 'utf-8').split('\n').length;
      assert.ok(lineCount <= 300, `${rel} exceeds 300 lines (${lineCount})`);
    }
  });
});
