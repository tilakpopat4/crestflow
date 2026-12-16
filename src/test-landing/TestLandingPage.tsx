import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import './landing-styles.css';
import Logo from '../components/Logo';
import { MarkerHighlight } from '../components/ui/marker-highlight';
import { BentoBubbles } from './BentoBubbles';
import { FallingLetter } from './FallingLetter';
import { IntroLoader, shouldShowIntro } from './IntroLoader';
import { PortfolioShowcaseSection } from './PortfolioShowcaseSection';
import { PricingSection, type PricingZoomPayload } from './PricingSection';
import { PricingZoomModal } from './PricingZoomModal';
import { StickyFooter, type FooterPublicRoute } from './StickyFooter';
import { TrueFocus } from './TrueFocus';
import { useTheme } from '../context/ThemeContext';
import { registerScrollResetter, resetAllScrollPositions } from '../lib/scrollReset';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

export interface TestLandingPageProps {
  /** Switches straight to the app Sign In form without a full-page reload. */
  onSignIn?: () => void;
  /** Switches straight to the app Sign Up / Trial flow when choosing a plan. */
  onStartTrial?: (planId?: string) => void;
  /** Navigates to public supporting routes (/privacy, /terms, /refund, /contact, /pricing). */
  onNavigate?: (route: FooterPublicRoute) => void;
}

/**
 * White-background CrestFlow landing page wrapped in GSAP ScrollSmoother:
 * 1) First 100vh screen: Large top-left Crestflow icon, 4-line DM Serif Display hero
 *    with physics FallingLetter "N" on the left, full-height Bento bubbles on the right,
 *    and a page-aligned floor divider line where "N" stops.
 * 2) Section 2: Interactive "For Creators By Creators" TrueFocus showcase powered by
 *    cached word coordinates and offscreen animation pausing.
 */
export const TestLandingPage: React.FC<TestLandingPageProps> = ({
  onSignIn,
  onStartTrial,
  onNavigate,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const anchorORef = useRef<HTMLSpanElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const smootherRef = useRef<ScrollSmoother | null>(null);
  const { setTheme } = useTheme();
  const [introBlocking, setIntroBlocking] = useState(() => shouldShowIntro());
  const [introRevealing, setIntroRevealing] = useState(false);
  const [zoomPayload, setZoomPayload] = useState<PricingZoomPayload | null>(null);
  const [footerHeight, setFooterHeight] = useState(260);

  // Landing page is strictly bright; keep global theme aligned so outgoing pages open bright too
  useEffect(() => {
    setTheme('light');
  }, [setTheme]);

  const handleIntroPartStart = useCallback(() => {
    setIntroBlocking((wasBlocking) => { if (wasBlocking) setIntroRevealing(true); return false; });
    ScrollTrigger.refresh();
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroRevealing(false);
    ScrollTrigger.refresh();
  }, []);

  const handleScrollTop = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (smootherRef.current) { smootherRef.current.scrollTo(0, true); return; }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }, []);

  const handleScrollToPricing = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (smootherRef.current) { smootherRef.current.scrollTo('#pricing', true, 'bottom bottom'); return; }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('pricing')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' });
  }, []);

  useLayoutEffect(() => {
    if (typeof window === 'undefined' || !wrapperRef.current || !pageRef.current) return;
    resetAllScrollPositions();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      smootherRef.current = ScrollSmoother.create({
        wrapper: wrapperRef.current!,
        content: pageRef.current!,
        smooth: 0.55,
        effects: true,
        smoothTouch: false,
        normalizeScroll: false,
        autoResize: false,
      });
      smootherRef.current.scrollTop(0);

      const sec2Steps = gsap.utils.toArray<HTMLElement>('.lt-sec2-reveal', pageRef.current);
      if (sec2Steps.length) {
        gsap.fromTo(
          sec2Steps,
          { y: 10, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.42,
            stagger: 0.055,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: sec2Steps[0],
              start: 'top 90%',
              once: true,
            },
          }
        );
      }
    }, wrapperRef);

    const unregisterResetter = registerScrollResetter(() => {
      smootherRef.current?.scrollTop(0);
    });

    void document.fonts?.ready.then(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      unregisterResetter();
      smootherRef.current?.scrollTop(0);
      smootherRef.current = null;
      ctx.revert();
      resetAllScrollPositions();
    };
  }, []);

  useEffect(() => {
    smootherRef.current?.paused(Boolean(zoomPayload));
  }, [zoomPayload]);

  // Measure fixed sticky footer height so bottom transparent spacer uncovers it seamlessly.
  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const sync = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) { setFooterHeight((p) => (p === h ? p : h)); requestAnimationFrame(() => ScrollTrigger.refresh()); }
    };
    sync();
    const ro = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => { rafId = 0; sync(); });
    });
    ro.observe(el);
    return () => { if (rafId) cancelAnimationFrame(rafId); ro.disconnect(); };
  }, []);

  const heroStageClass = introBlocking
    ? 'lt-hero-stage lt-hero-stage-waiting'
    : introRevealing
      ? 'lt-hero-stage lt-hero-stage-revealed'
      : '';

  return (
    <div className="lt-landing-root">
      <IntroLoader onPartStart={handleIntroPartStart} onComplete={handleIntroComplete} />
      <StickyFooter ref={footerRef} onScrollTop={handleScrollTop} onNavigate={onNavigate} />
      <PricingZoomModal payload={zoomPayload} onClose={() => setZoomPayload(null)} onStartTrial={onStartTrial} />

      <div id="smooth-wrapper" ref={wrapperRef} className="pointer-events-none relative z-10 w-full overflow-x-clip">
        <div
          id="smooth-content"
          ref={pageRef}
          className="lt-landing-page relative min-h-screen w-full text-[#111111] selection:bg-[#111111] selection:text-[#FFFFFF]"
        >
          <div className={`pointer-events-auto relative bg-[#FFFFFF] shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)] ${heroStageClass}`.trim()}>
      {/* Minimal top bar with static minimal drop-shadow CrestFlow logo pill pinned to the top-left corner */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[7.5rem]">
        <div className="flex h-full w-full items-center px-4 sm:px-6">
          <a
            href="#top"
            onClick={handleScrollTop}
            aria-label="CrestFlow home"
            className="pointer-events-auto inline-flex h-[4.25rem] w-[6.125rem] sm:h-[4.75rem] sm:w-[7.125rem] items-center justify-center rounded-full bg-[#FFFFFF] px-5 py-3 text-[#111111] shadow-[0_1px_3px_rgba(17,17,17,0.08),0_6px_14px_-6px_rgba(17,17,17,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <Logo className="h-9 sm:h-[2.625rem] w-auto" />
          </a>
        </div>
      </header>

      {/* First screen: Hero + 4 Bento Bubbles */}
      <div className="flex w-full flex-col lg:min-h-screen lg:justify-center">
        <main
          id="top"
          className="mx-auto flex w-full max-w-[92rem] flex-1 min-h-0 px-6 pt-32 pb-10 sm:px-10 lg:px-12 lg:py-12"
        >
          <div className="grid w-full grid-cols-1 items-center gap-12 lg:h-full lg:grid-cols-[minmax(0,4.5fr)_minmax(0,7.5fr)] lg:gap-8">
            {/* Left Hero Copy */}
            <div className="flex flex-col justify-center">
              <h1 className="lt-font-hero text-[2.75rem] leading-[1.08] tracking-[-0.02em] text-[#111111] sm:text-[3.5rem] lg:text-[4rem]">
                <span className="block" aria-label="Meet CrestFlow">
                  Meet{' '}
                  <MarkerHighlight
                    highlight="CrestFlow"
                    markerColor="#facc15"
                    baseColor="#111111"
                    highlightedTextColor="#111111"
                    active={!introBlocking}
                    delay={0.35}
                  />
                </span>
                <span className="block">For those who</span>
                <span className="block">strive for</span>
                <span className="block">
                  Imperfecti
                  <span ref={anchorORef} className="inline-block">
                    o
                  </span>
                  <FallingLetter
                    character="N"
                    color="#111111"
                    initialTiltDeg={30}
                    stringLength={128}
                    anchorRef={anchorORef}
                    boundsContainerRef={pageRef}
                  />
                </span>
              </h1>
            </div>

            {/* Right 2-column Animated Bubble Grid */}
            <div className="lg:h-full lg:min-h-0">
              <BentoBubbles paused={introBlocking} />
            </div>
          </div>
        </main>
      </div>

      <PortfolioShowcaseSection onScrollToPricing={handleScrollToPricing} />

      {/* Section 2: Compact TrueFocus "For Creators By Creators" band tucked right under the floor line */}
      <section
        aria-label="For Creators By Creators"
        className="mx-auto w-full max-w-[78.75rem] bg-[#FFFFFF] px-6 sm:px-10 lg:px-12"
      >
        <div className="flex flex-col items-center justify-center pt-24 pb-16 text-center sm:pt-28 sm:pb-20 lg:pt-36 lg:pb-24">
          <p className="lt-sec2-reveal mb-5 text-[0.75rem] sm:text-[0.8125rem] font-medium uppercase tracking-[0.22em] text-[#717173] lt-font-sub">
            Built With Passion
          </p>

          <div className="lt-sec2-reveal">
            <TrueFocus
              sentence="For Creators By Creators"
              initialIndex={1}
              blurAmount={3.5}
              bracketColor="#111111"
              bracketSize={14}
              reticlePaddingX={14}
              reticlePaddingY={5}
              cycleIntervalMs={2400}
              wordClassName="lt-font-hero text-[2.75rem] sm:text-[4rem] lg:text-[4.875rem] font-normal leading-[1.15] tracking-[-0.02em] text-[#111111]"
            />
          </div>

          <div className="lt-sec2-reveal mt-4">
            <TrueFocus
              sentence="Focus on parts that matter"
              initialIndex={0}
              blurAmount={2.5}
              bracketColor="#52525B"
              bracketSize={9}
              reticlePaddingX={10}
              reticlePaddingY={4}
              cycleIntervalMs={3100}
              wordClassName="lt-font-sub text-[1.25rem] sm:text-[1.5625rem] lg:text-[1.75rem] font-normal leading-[1.4] tracking-[-0.01em] text-[#52525B]"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Monochrome off-white/black/white Pricing with GSAP click-to-zoom */}
      <PricingSection onZoomPlan={setZoomPayload} onSignIn={onSignIn} />
          </div>

          {/* Transparent curtain spacer uncovers the sticky footer behind as content lifts */}
          <div
            aria-hidden="true"
            className="pointer-events-none w-full"
            style={{ height: `${footerHeight}px` }}
          />
        </div>
      </div>
    </div>
  );
};
