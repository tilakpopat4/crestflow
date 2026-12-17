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
  it('1. Homepage (/) serves HTTP 200 pre-hydration HTML explaining CrestFlow purpose, exact branding, and Google APIs ToS compliance without login wall', async () => {
    const res = await handleStaticAsset(new Request('https://crestflow.space/'), createMockEnv());
    assert.strictEqual(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes('<title>CrestFlow | End-to-End CRM for Freelancers &amp; UPI Invoicing</title>'));
    assert.ok(html.includes('<link rel="canonical" href="https://crestflow.space/" />'));
    assert.ok(html.includes('CrestFlow'), 'Must include exact app name CrestFlow');
    assert.ok(html.includes('drive.file'), 'Must explain Google Drive drive.file scope purpose');
    assert.ok(html.includes('gmail.send') && !html.includes('gmail.compose'), 'Must explain gmail.send purpose without unused gmail.compose');
    assert.ok(html.includes('Google APIs Terms of Service'), 'Must state Google APIs Terms of Service compliance');
    assert.ok(html.includes('AI NCII'), 'Must explicitly affirm no AI NCII usage');
    assert.ok(html.includes('href="/privacy"'), 'Must link directly to Privacy Policy');
    assert.ok(html.includes('<div id="root"></div>'), 'Root mount must stay empty so browsers never flash unstyled pre-hydration HTML');
    assert.strictEqual(resolveUnauthenticatedRedirect('/', resolveRoute('/').route), null, 'Homepage must never redirect unauthenticated visitors to login');
  });

  it('2. Privacy Policy (/privacy) serves HTTP 200 full pre-hydration HTML with Google Limited Use and all configured OAuth scopes', async () => {
    const res = await handleStaticAsset(new Request('https://crestflow.space/privacy'), createMockEnv());
    assert.strictEqual(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes('<title>Privacy Policy | CrestFlow</title>'));
    assert.ok(html.includes('<link rel="canonical" href="https://crestflow.space/privacy" />'));
    assert.ok(
      html.includes('Google API Services User Data Policy') && html.includes('Limited Use'),
      'Must include Google Limited Use disclosure',
    );
    assert.ok(html.includes('https://www.googleapis.com/auth/drive.file'), 'Must disclose Drive scope');
    assert.ok(html.includes('https://www.googleapis.com/auth/gmail.send'), 'Must disclose Gmail send scope');
    assert.ok(!html.includes('gmail.compose'), 'Must not request unused restricted gmail.compose scope');
    assert.ok(html.includes('affirmative consent') || html.includes('do not read Google user data'), 'Must disclose Google Limited Use human-access prohibition');
    assert.ok(html.includes('https://myaccount.google.com/permissions'), 'Must include Google revocation link');
    assert.ok(html.includes('AI NCII'), 'Must affirm no AI NCII usage');
    assert.ok(!html.includes('Pending Legal Verification'), 'Must not display draft verification notice');
    assert.strictEqual(isKnownAppRoute('/cookies'), true, '/cookies must be recognized as a known app route');
  });

  it('3. Hydrated PrivacyPolicyPage and homepage copy match OAuth verification requirements', () => {
    const privacySrc = fs.readFileSync(path.join(ROOT, 'src/components/PrivacyPolicyPage.tsx'), 'utf-8');
    const landingSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/TestLandingPage.tsx'), 'utf-8');
    const footerSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/StickyFooter.tsx'), 'utf-8');

    assert.ok(!privacySrc.includes('Pending Legal Verification'), 'PrivacyPolicyPage must not display draft status');
    assert.ok(privacySrc.includes('Google API Services User Data Policy'), 'PrivacyPolicyPage must state Limited Use');
    assert.ok(privacySrc.includes('https://www.googleapis.com/auth/drive.file'));
    assert.ok(privacySrc.includes('https://www.googleapis.com/auth/gmail.send'));
    assert.ok(!privacySrc.includes('gmail.compose'), 'PrivacyPolicyPage must not list unused gmail.compose');
    assert.match(privacySrc, /do\s+not\s+read\s+Google\s+user\s+data/, 'PrivacyPolicyPage must include Human Access prohibition');
    assert.ok(privacySrc.includes('AI NCII'));

    assert.ok(landingSrc.includes('Meet CrestFlow'), 'Hero must use exact CrestFlow casing');
    assert.ok(!landingSrc.includes('Meet Crestflow'), 'Hero must not use mismatched lowercase Crestflow');
    assert.ok(footerSrc.includes('Google Drive') && footerSrc.includes('Gmail'), 'Footer summary must describe CRM and Workspace integrations');
  });

  it('4. Public routes bypass auth loading skeleton and return unauthenticated logo clicks to /', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
    const publicViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/PublicPageView.tsx'), 'utf-8');
    const introSrc = fs.readFileSync(path.join(ROOT, 'src/test-landing/IntroLoader.tsx'), 'utf-8');

    const publicRouteIdx = appSrc.indexOf('if (isPublicSupportingRoute(currentRoute))');
    const skeletonIdx = appSrc.indexOf('return <WorkspaceShellSkeleton />');
    assert.ok(publicRouteIdx > 0 && publicRouteIdx < skeletonIdx, 'Public legal routes must render before WorkspaceShellSkeleton');
    assert.ok(appSrc.includes('hasAuthSessionCookie()'), 'Homepage must avoid workspace skeleton when visitor has no auth cookie');
    assert.ok(publicViewSrc.includes("onNavigate(user ? 'dashboard' : '/')"), 'Public logo must route unauthenticated visitors back to /');
    assert.ok(introSrc.includes('navigator.webdriver'), 'IntroLoader must bypass curtain for automated verification browsers');
  });

  it('5. injectPublicRouteHtml handles unknown routes safely and all touched files stay <= 300 lines', () => {
    assert.strictEqual(injectPublicRouteHtml(RAW_INDEX_HTML, '/dashboard'), null);
    const filesToCheck = [
      'worker/publicSeoHtml.ts',
      'worker/staticHandler.ts',
      'src/components/PrivacyPolicyPage.tsx',
      'src/test-landing/TestLandingPage.tsx',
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
