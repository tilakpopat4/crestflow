import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveIntroDeviceVariant,
  resolveIntroVideoSrc,
} from '../src/test-landing/introDeviceResolver';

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
    assert.ok(page.includes('Meet CrestFlow'), 'Must render exact Meet CrestFlow brand casing');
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

  it('7. IntroLoader renders device-aware UploadThing MP4 intro once per session with white backdrop and smooth scale cross-fade', () => {
    const site = fs.readFileSync(path.join(ROOT, 'src/config/site.ts'), 'utf-8');
    const intro = fs.readFileSync(path.join(ROOT, 'src/test-landing/IntroLoader.tsx'), 'utf-8');
    const css = fs.readFileSync(path.join(ROOT, 'src/test-landing/intro-loader.css'), 'utf-8');

    const desktopUrl = 'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZUBFok8FHIWHiLpbyM8ClU6v3uhVrX7gn1oD9O';
    const mobilePortraitUrl = 'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZUm3HUh1oQIngbNaCZ7hW4ic96rfdpYJOK8RyM';

    assert.ok(site.includes(desktopUrl), 'siteConfig must configure the desktop UploadThing intro MP4 URL');
    assert.ok(site.includes(mobilePortraitUrl), 'siteConfig must configure the mobile portrait UploadThing intro MP4 URL');
    assert.ok(intro.includes('INTRO_VIDEO_SRC = siteConfig.introVideoMp4'), 'Must source default intro MP4 from siteConfig');
    assert.ok(intro.includes('resolveIntroVideoSrc()') && intro.includes('resolveIntroDeviceVariant()'), 'Must resolve device-specific intro video once on mount');
    assert.ok(intro.includes('bg-[#FFFFFF]') && intro.includes('object-cover'), 'Must match white backdrop and fill edge-to-edge');
    assert.ok(intro.includes('<video'), 'Must render native HTML5 video element');
    assert.ok(intro.includes('autoPlay') && intro.includes('muted') && intro.includes('playsInline'), 'Must configure muted inline autoplay');
    assert.ok(intro.includes('onEnded={handleEnded}') && intro.includes('onError={handleError}'), 'Must wire ended and error handlers');
    assert.ok(intro.includes('hasPlayedAnimation') && intro.includes('markAnimationPlayed'), 'Must persist once-per-session playback');
    assert.ok(intro.includes('useReducedMotion'), 'Must respect prefers-reduced-motion');
    assert.ok(intro.includes('warmLandingAssets') && intro.includes('warmNextRouteResources'), 'Must warm landing assets in parallel');
    assert.ok(!intro.includes('lt-intro-curtain-left'), 'Must remove legacy split-curtain markup');
    assert.ok(!intro.includes('<button'), 'Must not render a Skip button or extra overlay controls');
    assert.ok(
      css.includes('.lt-intro-overlay') &&
        css.includes('.lt-intro-exiting') &&
        css.includes('scale(1.03)') &&
        css.includes('.lt-hero-stage'),
      'Must define compositor cross-fade and subtle scale reveal classes'
    );
  });

  it('7b. introDeviceResolver accurately separates desktop/laptop/landscape from portrait touch phones & tablets', () => {
    const desktopUrl = 'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZUBFok8FHIWHiLpbyM8ClU6v3uhVrX7gn1oD9O';
    const mobilePortraitUrl = 'https://n0ohengfxq.ufs.sh/f/5eQObb6EGfZUm3HUh1oQIngbNaCZ7hW4ic96rfdpYJOK8RyM';
    const mm = (matched: string[]) => (q: string) => ({ matches: matched.includes(q) });

    // Laptop / Desktop wide
    assert.equal(
      resolveIntroDeviceVariant({
        innerWidth: 1440,
        innerHeight: 900,
        maxTouchPoints: 0,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        matchMedia: mm(['(pointer: fine)', '(hover: hover)']),
      }),
      'desktop'
    );
    assert.equal(
      resolveIntroVideoSrc({
        innerWidth: 1440,
        innerHeight: 900,
        maxTouchPoints: 0,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        matchMedia: mm(['(pointer: fine)', '(hover: hover)']),
      }),
      desktopUrl
    );

    // Narrow vertical desktop window (even on a touchscreen Windows laptop with trackpad) -> stays desktop
    assert.equal(
      resolveIntroDeviceVariant({
        innerWidth: 500,
        innerHeight: 900,
        maxTouchPoints: 10,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        matchMedia: mm(['(orientation: portrait)', '(pointer: fine)', '(hover: hover)']),
      }),
      'desktop'
    );

    // iPhone portrait -> mobile-portrait
    assert.equal(
      resolveIntroVideoSrc({
        innerWidth: 390,
        innerHeight: 844,
        maxTouchPoints: 5,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',
        userAgentDataMobile: true,
        matchMedia: mm(['(orientation: portrait)', '(pointer: coarse)', '(hover: none)']),
      }),
      mobilePortraitUrl
    );

    // iPhone landscape -> desktop
    assert.equal(
      resolveIntroVideoSrc({
        innerWidth: 844,
        innerHeight: 390,
        maxTouchPoints: 5,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',
        userAgentDataMobile: true,
        matchMedia: mm(['(orientation: landscape)', '(pointer: coarse)', '(hover: none)']),
      }),
      desktopUrl
    );

    // iPadOS portrait (reports Macintosh UA + maxTouchPoints: 5) -> mobile-portrait
    assert.equal(
      resolveIntroVideoSrc({
        innerWidth: 820,
        innerHeight: 1180,
        maxTouchPoints: 5,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        matchMedia: mm(['(orientation: portrait)', '(pointer: coarse)', '(hover: none)']),
      }),
      mobilePortraitUrl
    );

    // iPadOS landscape -> desktop
    assert.equal(
      resolveIntroDeviceVariant({
        innerWidth: 1180,
        innerHeight: 820,
        maxTouchPoints: 5,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        matchMedia: mm(['(orientation: landscape)', '(pointer: coarse)', '(hover: none)']),
      }),
      'desktop'
    );
  });

  it('8. Landing header renders static minimal drop-shadow CrestFlow logo pill with no hover effect', () => {
    const page = fs.readFileSync(path.join(ROOT, 'src/test-landing/TestLandingPage.tsx'), 'utf-8');

    assert.ok(page.includes('<Logo '), 'Landing header must render clean vector Logo mark');
    assert.ok(page.includes('shadow-[0_1px_3px_rgba(17,17,17,0.08),0_6px_14px_-6px_rgba(17,17,17,0.14)]'), 'Landing header logo pill must apply the minimal page drop shadow');
    assert.ok(!page.includes('<HoverBorderGradient'), 'Landing header must not render the animated HoverBorderGradient wrapper');
  });

  it('9. Bento previews use snappy hover-triggered GSAP + DrawSVG vector snaps with zero continuous loops', () => {
    const bento = fs.readFileSync(path.join(ROOT, 'src/test-landing/BentoBubbles.tsx'), 'utf-8');
    const primary = fs.readFileSync(path.join(ROOT, 'src/test-landing/BubbleAnimations.tsx'), 'utf-8');
    const extra = fs.readFileSync(path.join(ROOT, 'src/test-landing/BubblePreviewsExtra.tsx'), 'utf-8');
    const gsapHook = fs.readFileSync(path.join(ROOT, 'src/test-landing/useBentoGsap.ts'), 'utf-8');
    const clients = fs.readFileSync(path.join(ROOT, 'src/test-landing/ClientsIllustration.tsx'), 'utf-8');
    const invoice = fs.readFileSync(path.join(ROOT, 'src/test-landing/InvoiceIllustration.tsx'), 'utf-8');
    const portfolio = fs.readFileSync(path.join(ROOT, 'src/test-landing/PortfolioIllustration.tsx'), 'utf-8');
    const integrations = fs.readFileSync(path.join(ROOT, 'src/test-landing/IntegrationsIllustration.tsx'), 'utf-8');
    const preloader = fs.readFileSync(path.join(ROOT, 'src/test-landing/assetPreloader.ts'), 'utf-8');

    assert.ok(!fs.existsSync(path.join(ROOT, 'src/test-landing/ManimPreviewVideo.tsx')), 'ManimPreviewVideo must be removed');
    assert.ok(!fs.existsSync(path.join(ROOT, 'public/media/manim')), 'public/media/manim must be removed');
    assert.ok(!fs.existsSync(path.join(ROOT, 'scripts/manim')), 'scripts/manim must be removed');
    assert.ok(!preloader.includes('MANIM_PRELOAD_VIDEOS'), 'assetPreloader must not prefetch legacy Manim MP4s');

    assert.ok(primary.includes('ClientsIllustration') && primary.includes('InvoiceIllustration'), 'BubbleAnimations must render pure SVG Clients and Invoice illustrations');
    assert.ok(extra.includes('PortfolioIllustration') && extra.includes('IntegrationsIllustration'), 'BubblePreviewsExtra must render pure SVG Portfolio and Integrations illustrations');
    assert.ok(clients.includes('lt-clients-gear'), 'Clients SVG must expose GSAP target classes');
    assert.ok(invoice.includes('lt-inv-slip') && invoice.includes('lt-inv-draw') && invoice.includes('lt-inv-shadow') && !invoice.includes('lt-inv-baseline'), 'Invoice SVG must expose slip, DrawSVG hooks, and minimal elliptical floor shadow');
    assert.ok(portfolio.includes('lt-port-sheet-mid') && portfolio.includes('lt-port-draw-curve') && portfolio.includes('lt-port-shadow') && !portfolio.includes('lt-port-baseline'), 'Portfolio SVG must expose fanning sheets, DrawSVG hooks, and minimal elliptical floor shadow');
    assert.ok(
      integrations.includes('lt-int-drive') &&
        integrations.includes('lt-int-whatsapp') &&
        integrations.includes('lt-int-gmail') &&
        integrations.includes('lt-int-shadow-drive') &&
        integrations.includes('lt-int-shadow-whatsapp') &&
        integrations.includes('lt-int-shadow-gmail') &&
        !integrations.includes('drop-shadow(') &&
        !integrations.includes('lt-int-link') &&
        !integrations.includes('lt-int-dot'),
      'Integrations SVG must render Drive/WhatsApp/Gmail with minimal top-down floor shadows and no connector lines'
    );

    assert.ok(!gsapHook.includes('repeat: -1'), 'useBentoGsap must not run continuous idle animation loops');
    assert.ok(
      gsapHook.includes('DrawSVGPlugin') &&
        gsapHook.includes('TILE_SNAP_BUILDERS') &&
        gsapHook.includes('prefers-reduced-motion: reduce') &&
        gsapHook.includes('scale: 1.06') &&
        gsapHook.includes('.play()') &&
        gsapHook.includes('.reverse()'),
      'useBentoGsap must wire snappy per-tile DrawSVG hover snaps, reduced-motion support, and reversible hover-enlarge timelines'
    );
    assert.ok(
      bento.includes('useBentoHoverReveal') &&
        bento.includes('lt-card-surface') &&
        bento.includes('lt-card-hover-shadow'),
      'BentoBubbles must wire unified hover-triggered GSAP artwork + reveal timelines'
    );
    assert.ok(!bento.includes('lt-card-hint'), 'Cards must not render a separate Details button or hint label');
  });
});

