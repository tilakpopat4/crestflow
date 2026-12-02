import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parsePortfolioMediaUrl, isAllowedImageUrl, sanitizeExternalHttpsUrl } from '../src/shared/portfolioEmbeds';
import { getContrastRatio, resolveAccessibleAccent } from '../src/shared/portfolioContrast';
import { sanitizePlainText, validatePortfolioUsername } from '../src/shared/portfolioValidation';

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

  it('5. Blocks reserved usernames', () => {
    assert.equal(validatePortfolioUsername('portfolio').valid, false);
    assert.equal(validatePortfolioUsername('admin').valid, false);
    assert.equal(validatePortfolioUsername('tilak-studio').valid, true);
  });

  it('6. AGENTS.md File Size Limits: All new portfolio files are <= 300 lines', () => {
    const files = [
      'src/types/portfolio.ts',
      'src/shared/portfolioEmbeds.ts',
      'src/shared/portfolioContrast.ts',
      'src/shared/portfolioValidation.ts',
      'src/components/portfolio/PortfolioHero.tsx',
      'src/components/portfolio/PortfolioWorksSection.tsx',
      'src/components/portfolio/PortfolioWorkLightbox.tsx',
      'src/components/portfolio/PortfolioHireSection.tsx',
      'src/components/portfolio/PublicPortfolioPage.tsx',
      'src/components/portfolio/PortfolioWorksManager.tsx',
      'src/components/portfolio/PortfolioSharePanel.tsx',
      'src/components/portfolio/PortfolioEditorPage.tsx',
      'worker/routes/publicPortfolio.ts',
      'worker/routes/publicPortfolioSubmit.ts',
      'worker/routes/portfolioOwner.ts',
    ];
    for (const rel of files) {
      const lines = fs.readFileSync(path.join(process.cwd(), rel), 'utf8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} exceeded 300 lines (${lines})`);
    }
  });
});
