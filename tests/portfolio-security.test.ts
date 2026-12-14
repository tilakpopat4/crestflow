import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parsePortfolioMediaUrl, isAllowedImageUrl, sanitizeExternalHttpsUrl } from '../src/shared/portfolioEmbeds';
import { getContrastRatio, resolveAccessibleAccent } from '../src/shared/portfolioContrast';
import {
  buildPortfolioUrl,
  normalizePortfolioUsername,
  sanitizePlainText,
  suggestPortfolioUsername,
  validatePortfolioUsername,
} from '../src/shared/portfolioValidation';

describe('Public Portfolio Security, Embed Allowlist, Contrast & XSS Suite', () => {
  it('1. Embed allowlist accepts YouTube, Vimeo, Google Drive, and allowlisted HTTPS images only', () => {
    const yt = parsePortfolioMediaUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.ok(yt);
    assert.equal(yt.mediaType, 'youtube');
    assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');

    const vimeo = parsePortfolioMediaUrl('https://vimeo.com/123456789');
    assert.ok(vimeo);
    assert.equal(vimeo.mediaType, 'vimeo');
    assert.equal(vimeo.embedUrl, 'https://player.vimeo.com/video/123456789');

    const drive = parsePortfolioMediaUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view');
    assert.ok(drive);
    assert.equal(drive.mediaType, 'drive');
    assert.equal(drive.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/preview');

    const img = parsePortfolioMediaUrl('https://utfs.io/f/sample-cover.webp');
    assert.ok(img);
    assert.equal(img.mediaType, 'image');
  });

  it('2. Rejects javascript:, data:, http:, and non-allowlisted embed/image URLs', () => {
    assert.equal(parsePortfolioMediaUrl('javascript:alert(1)'), null);
    assert.equal(parsePortfolioMediaUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(parsePortfolioMediaUrl('http://youtube.com/watch?v=dQw4w9WgXcQ'), null);
    assert.equal(parsePortfolioMediaUrl('https://evil.example.com/embed.html'), null);
    assert.equal(isAllowedImageUrl('https://evil.example.com/pic.png'), false);
    assert.equal(sanitizeExternalHttpsUrl('javascript:void(0)'), null);
  });

  it('3. Sanitizes HTML/XSS angle brackets and control characters from text fields', () => {
    const dirty = '<script>alert("xss")</script>Hello\u0000World';
    const clean = sanitizePlainText(dirty, 100);
    assert.equal(clean.includes('<'), false);
    assert.equal(clean.includes('>'), false);
    assert.equal(clean, 'scriptalert("xss")/scriptHelloWorld');
  });

  it('4. Enforces WCAG AA contrast across presets by auto-adjusting low-contrast accents', () => {
    const lightFix = resolveAccessibleAccent('#FFFF00', 'editorial_light');
    assert.equal(lightFix.adjusted, true);
    assert.ok(getContrastRatio(lightFix.accent, lightFix.onAccent) >= 3.0);

    const darkFix = resolveAccessibleAccent('#111111', 'studio_dark');
    assert.equal(darkFix.adjusted, true);
    assert.ok(getContrastRatio(darkFix.accent, darkFix.onAccent) >= 3.0);
  });

  it('5. Enforces portfolio-only lowercase alphanumeric URL rule and disables random portfolioLinks', () => {
    assert.equal(validatePortfolioUsername('portfolio').valid, false);
    assert.equal(validatePortfolioUsername('admin').valid, false);
    assert.equal(validatePortfolioUsername('ab').valid, false);
    assert.equal(validatePortfolioUsername('a'.repeat(31)).valid, false);
    assert.equal(validatePortfolioUsername('tilak-studio').valid, false);
    assert.equal(validatePortfolioUsername('tilak_studio').valid, false);
    assert.equal(validatePortfolioUsername('cfp_9k8m7n6p5q4r').valid, false);
    assert.equal(validatePortfolioUsername('tilak studio').valid, false);
    assert.equal(validatePortfolioUsername('tilakstudio').valid, true);
    assert.equal(validatePortfolioUsername('tilakpopat2007').valid, true);
    assert.equal(normalizePortfolioUsername('Tilak-Studio_07!'), 'tilakstudio07');
    assert.equal(
      suggestPortfolioUsername({ username: 'Tilak-Popat', email: 'test@example.com' }),
      'tilakpopat',
    );
    assert.equal(buildPortfolioUrl('tilakpopat'), 'https://crestflow.space/portfolio/tilakpopat');
    assert.equal(buildPortfolioUrl('tilak-studio'), '');

    const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
    assert.ok(rules.includes("match /portfolioLinks/{linkId} { allow read, write: if false; }"));
    assert.ok(rules.includes("handle.matches('^[a-z0-9]{3,30}$')"));
  });

  it('6. AGENTS.md File Size Limits: All portfolio files are <= 300 lines', () => {
    const files = [
      'src/types/portfolio.ts',
      'src/shared/portfolioEmbeds.ts',
      'src/shared/portfolioContrast.ts',
      'src/shared/portfolioValidation.ts',
      'src/lib/portfolioApi.ts',
      'src/lib/portfolioFirestoreFallback.ts',
      'src/components/portfolio/PortfolioHero.tsx',
      'src/components/portfolio/PortfolioWorksSection.tsx',
      'src/components/portfolio/PortfolioWorkLightbox.tsx',
      'src/components/portfolio/PortfolioHireSection.tsx',
      'src/components/portfolio/PublicPortfolioPage.tsx',
      'src/components/portfolio/PortfolioWorksManager.tsx',
      'src/components/portfolio/PortfolioSharePanel.tsx',
      'src/components/portfolio/PortfolioUsernameField.tsx',
      'src/components/portfolio/PortfolioSetupWizard.tsx',
      'src/components/portfolio/PortfolioEditorPage.tsx',
      'worker/routes/publicPortfolio.ts',
      'worker/routes/publicPortfolioSubmit.ts',
      'worker/routes/portfolioOwner.ts',
      'worker/routes/portfolioMigration.ts',
    ];
    for (const rel of files) {
      const lines = fs.readFileSync(path.join(process.cwd(), rel), 'utf8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} exceeded 300 lines (${lines})`);
    }
  });

  it('7. fetchPortfolioApiWithAuth automatically force-refreshes Firebase ID token on HTTP 401', async () => {
    const { fetchPortfolioApiWithAuth } = await import('../src/lib/portfolioApi');
    const tokenCalls: boolean[] = [];
    const seenAuthHeaders: string[] = [];
    const origFetch = globalThis.fetch;

    const fakeUser = {
      uid: 'u_refresh',
      getIdToken: async (forceRefresh = false) => {
        tokenCalls.push(forceRefresh);
        return forceRefresh ? 'fresh_tok_2' : 'stale_tok_1';
      },
    } as any;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const auth = headers.get('Authorization') || '';
      seenAuthHeaders.push(auth);
      if (auth === 'Bearer stale_tok_1') {
        return new Response(JSON.stringify({ error: 'Invalid or expired authentication token.' }), { status: 401 });
      }
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as typeof fetch;

    try {
      const res = await fetchPortfolioApiWithAuth(fakeUser, '/api/portfolio/works', { method: 'POST', body: '{}' });
      assert.equal(res.status, 200);
      assert.deepEqual(tokenCalls, [false, true]);
      assert.deepEqual(seenAuthHeaders, ['Bearer stale_tok_1', 'Bearer fresh_tok_2']);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('8. Turnstile site key delivery, CSP connect-src, and widget lifecycle prevent invisible-check failures', () => {
    const staticHandler = fs.readFileSync(path.join(process.cwd(), 'worker/staticHandler.ts'), 'utf8');
    const connectSrcLine = staticHandler.split(/\r?\n/).find((l) => l.includes('connect-src')) || '';
    assert.ok(connectSrcLine.includes('https://challenges.cloudflare.com'), 'CSP connect-src must allow Turnstile');

    const publicPortfolio = fs.readFileSync(path.join(process.cwd(), 'worker/routes/publicPortfolio.ts'), 'utf8');
    assert.ok(publicPortfolio.includes('turnstileSiteKey:'), 'GET /api/public/portfolio must return turnstileSiteKey');

    const viteConfig = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
    assert.ok(viteConfig.includes('VITE_TURNSTILE_SITE_KEY'), 'vite.config.ts must forward VITE_TURNSTILE_SITE_KEY');

    const widget = fs.readFileSync(path.join(process.cwd(), 'src/components/ui/TurnstileWidget.tsx'), 'utf8');
    assert.ok(widget.includes("'expired-callback'"));
    assert.ok(widget.includes("'error-callback'"));
    assert.ok(widget.includes('window.turnstile.remove'));
    assert.ok(widget.includes('window.turnstile.reset'));
    assert.ok(widget.split(/\r?\n/).length <= 300, 'TurnstileWidget.tsx must stay <= 300 lines');

    for (const rel of [
      'src/components/portfolio/PortfolioHireSection.tsx',
      'src/components/ContactPage.tsx',
      'src/components/PublicOnboardingForm.tsx',
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      assert.ok(src.includes('<TurnstileWidget'), `${rel} must use shared TurnstileWidget`);
    }
  });
});

