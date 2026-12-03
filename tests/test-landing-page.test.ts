import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('CrestFlow First Landing Page Integration Suite', () => {
  it('1. index.html and landing-test.html load DM Serif Display and Spectral fonts', () => {
    const mainHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
    const testHtml = fs.readFileSync(path.join(ROOT, 'landing-test.html'), 'utf-8');

    assert.ok(mainHtml.includes('DM+Serif+Display'), 'index.html must load DM Serif Display');
    assert.ok(mainHtml.includes('Spectral'), 'index.html must load Spectral italic font');
    assert.ok(testHtml.includes('DM+Serif+Display'), 'landing-test.html must load DM Serif Display');
    assert.ok(testHtml.includes('/src/test-landing/main.tsx'), 'landing-test.html must mount isolated main.tsx');
  });

  it('2. TestLandingPage preserves hero copy, FallingLetter N, TrueFocus, Pricing, and StickyFooter', () => {
    const page = fs.readFileSync(path.join(ROOT, 'src/test-landing/TestLandingPage.tsx'), 'utf-8');
    assert.ok(page.includes('lt-landing-root'), 'Must scope styling via lt-landing-root');
    assert.ok(page.includes('Meet Crestflow'), 'Must render Meet Crestflow');
    assert.ok(page.includes('Imperfecti'), 'Must render Imperfection + FallingLetter N');
    assert.ok(page.includes('<FallingLetter'), 'Must render FallingLetter component');
    assert.ok(page.includes('character="N"'), 'Must configure FallingLetter with N');
    assert.ok(page.includes('<TrueFocus'), 'Must render TrueFocus section');
    assert.ok(page.includes('<PricingSection'), 'Must render PricingSection');
    assert.ok(page.includes('<PricingZoomModal'), 'Must render PricingZoomModal');
    assert.ok(page.includes('<StickyFooter'), 'Must render StickyFooter');
  });

  it('3. FallingLetter implements pendulum physics, keyboard trigger, and reduced-motion guard', () => {
    const fl = fs.readFileSync(path.join(ROOT, 'src/test-landing/FallingLetter.tsx'), 'utf-8');
    assert.ok(fl.includes('pendulumPhysics'), 'Must integrate custom pendulumPhysics solver');
    assert.ok(fl.includes('prefers-reduced-motion: reduce'), 'Must respect prefers-reduced-motion');
    assert.ok(fl.includes('requestAnimationFrame'), 'Must sync DOM via requestAnimationFrame');
    assert.ok(fl.includes('getBoundingClientRect'), 'Must compute starting bounds from DOM slot');
    assert.ok(fl.includes("role={hasFallen ? undefined : 'button'}"), 'Must expose keyboard-accessible button role');
    assert.ok(fl.includes('onKeyDown'), 'Must support keyboard Enter/Space trigger');
  });

  it('4. BentoBubbles and Pricing preserve all SPA and fallback redirections', () => {
    const bento = fs.readFileSync(path.join(ROOT, 'src/test-landing/BentoBubbles.tsx'), 'utf-8');
    const pricing = fs.readFileSync(path.join(ROOT, 'src/test-landing/PricingSection.tsx'), 'utf-8');
    const modal = fs.readFileSync(path.join(ROOT, 'src/test-landing/PricingZoomModal.tsx'), 'utf-8');
    const footer = fs.readFileSync(path.join(ROOT, 'src/test-landing/StickyFooter.tsx'), 'utf-8');

    assert.ok(bento.includes('ClientsManagementPreview'));
    assert.ok(bento.includes('InvoiceManagementPreview'));
    assert.ok(bento.includes('PersonalizedPortfolioPreview'));
    assert.ok(bento.includes('ToolIntegrationsPreview'));
    assert.ok(bento.includes('lt-glass-bento'), 'Bento cards must use borderless Apple glass surface');

    const stickers = fs.readFileSync(path.join(ROOT, 'src/test-landing/FooterStickerIcons.tsx'), 'utf-8');
    assert.ok(stickers.includes('Instagram') && stickers.includes('YouTube'), 'Footer stickers must include Instagram and YouTube');
    assert.ok(!stickers.includes('github.com'), 'Footer stickers must replace GitHub icon');

    assert.ok(pricing.includes('ALL_DISPLAY_PLANS'), 'Pricing must render all 4 plans from shared/pricing');
    assert.ok(pricing.includes('href="/signin"') && pricing.includes('onSignIn'), 'Sign In preserves /signin + SPA');
    assert.ok(modal.includes('/signup?plan=') && modal.includes('onStartTrial'), 'Modal CTA preserves /signup + SPA');
    assert.ok(footer.includes("route: 'privacy'") && footer.includes("route: 'terms'") && footer.includes("route: 'refund'"), 'Footer preserves legal SPA links');
  });

  it('5. CSS scoping protects app dark palette from test-landing styles', () => {
    const styles = fs.readFileSync(path.join(ROOT, 'src/test-landing/landing-styles.css'), 'utf-8');
    assert.ok(styles.includes(':root:has(.lt-landing-root)'), 'Root theme must scope strictly to active landing mount');
    assert.ok(styles.includes('.lt-landing-root a'), 'Landing anchor reset must stay scoped to lt-landing-root');
    assert.ok(!styles.includes('--color-*: initial'), 'Must not redefine global app Tailwind color resets');
  });

  it('6. All test-landing code and style files comply with AGENTS.md <= 300 lines limit', () => {
    const dir = path.join(ROOT, 'src/test-landing');
    const entries = fs.readdirSync(dir).filter((name) => /\.(ts|tsx|css)$/.test(name));
    assert.ok(entries.length >= 10, 'Must check all test-landing source files');
    for (const name of entries) {
      const lines = fs.readFileSync(path.join(dir, name), 'utf-8').split('\n').length;
      assert.ok(lines <= 300, `src/test-landing/${name} exceeds 300 lines (${lines})`);
    }
  });
});
