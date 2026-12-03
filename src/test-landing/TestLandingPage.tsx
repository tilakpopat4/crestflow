import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import './landing-styles.css';
import crestflowLogoBlackUrl from './crestflow-logo-black.png';
import { BentoBubbles } from './BentoBubbles';
import { FallingLetter } from './FallingLetter';
import { HoverBorderGradient } from './HoverBorderGradient';
import { IntroLoader, shouldShowIntro } from './IntroLoader';
import { PricingSection, type PricingZoomPayload } from './PricingSection';
import { PricingZoomModal } from './PricingZoomModal';
import { StickyFooter, type FooterPublicRoute } from './StickyFooter';
import { TrueFocus } from './TrueFocus';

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
  const [introBlocking, setIntroBlocking] = useState(() => shouldShowIntro());
  const [zoomPayload, setZoomPayload] = useState<PricingZoomPayload | null>(null);
  const [footerHeight, setFooterHeight] = useState(430);

  const handleIntroPartStart = useCallback(() => {
    setIntroBlocking(false);
  }, []);

  const handleIntroComplete = useCallback(() => {
    ScrollTrigger.refresh();
  }, []);

  const handleScrollTop = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (smootherRef.current) {
      smootherRef.current.scrollTo(0, true);
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }, []);

  useLayoutEffect(() => {
    if (typeof window === 'undefined' || !wrapperRef.current || !pageRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      smootherRef.current = ScrollSmoother.create({
        wrapper: wrapperRef.current!,
        content: pageRef.current!,
        smooth: 0.72,
        effects: true,
        smoothTouch: 0.08,
        normalizeScroll: false,
      });

      const sec2Steps = gsap.utils.toArray<HTMLElement>('.lt-sec2-reveal', pageRef.current);
      if (sec2Steps.length) {
        gsap.fromTo(
          sec2Steps,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.38,
            stagger: 0.06,
            ease: 'power3.out',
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

    void document.fonts?.ready.then(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      smootherRef.current = null;
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    smootherRef.current?.paused(introBlocking || Boolean(zoomPayload));
  }, [introBlocking, zoomPayload]);

  // Measure fixed sticky footer height so bottom transparent spacer uncovers it seamlessly.
  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sync = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) {
        setFooterHeight(h);
        requestAnimationFrame(() => ScrollTrigger.refresh());
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="lt-landing-root">
      <IntroLoader
        onPartStart={handleIntroPartStart}
        onComplete={handleIntroComplete}
      />

      <StickyFooter ref={footerRef} onScrollTop={handleScrollTop} onNavigate={onNavigate} />

      <PricingZoomModal
        payload={zoomPayload}
        onClose={() => setZoomPayload(null)}
        onStartTrial={onStartTrial}
      />

      <div id="smooth-wrapper" ref={wrapperRef} className="pointer-events-none relative z-10 w-full overflow-x-clip">
        <div
          id="smooth-content"
          ref={pageRef}
          className="relative min-h-screen w-full text-[#111111] selection:bg-[#111111] selection:text-[#FFFFFF]"
        >
          <div className="pointer-events-auto relative bg-[#FFFFFF] shadow-[0_24px_48px_-12px_rgba(17,17,17,0.18)]">
      {/* Minimal top bar with dark Crestflow mark framed inside Aceternity HoverBorderGradient */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[120px]">
        <div className="flex h-full w-full items-center px-3 sm:px-5">
          <HoverBorderGradient
            as="a"
            href="#top"
            onClick={handleScrollTop}
            aria-label="Crestflow home"
            containerClassName="pointer-events-auto rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            className="flex h-[68px] w-[98px] sm:h-[76px] sm:w-[114px] items-center justify-center bg-[#FFFFFF] px-5 py-3"
          >
            <img
              src={crestflowLogoBlackUrl}
              alt="Crestflow logo"
              width={155}
              height={99}
              loading="eager"
              decoding="async"
              className="h-9 sm:h-[42px] w-auto object-contain select-none transition-transform duration-300 ease-out"
            />
          </HoverBorderGradient>
        </div>
      </header>

      {/* First 100vh screen: Hero + 4 Bento Bubbles + Page-Aligned Floor Line */}
      <div className="flex w-full flex-col lg:h-screen lg:min-h-[640px]">
        <main
          id="top"
          className="mx-auto flex w-full max-w-[1600px] flex-1 min-h-0 px-6 pt-32 pb-8 sm:px-10 lg:px-12 lg:py-0"
        >
          <div className="grid w-full grid-cols-1 items-center gap-12 lg:h-full lg:grid-cols-12 lg:gap-8">
            {/* Left Hero Copy */}
            <div className="lg:col-span-5 flex items-center">
              <h1 className="lt-font-hero text-[44px] leading-[1.08] tracking-[-0.02em] text-[#111111] sm:text-[56px] lg:text-[64px]">
                <span className="block">Meet Crestflow</span>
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
            <div className="lg:col-span-7 lg:h-full lg:min-h-0">
              <BentoBubbles paused={introBlocking} />
            </div>
          </div>
        </main>
      </div>

      {/* Section 2: Compact TrueFocus "For Creators By Creators" band tucked right under the floor line */}
      <section
        aria-label="For Creators By Creators"
        className="mx-auto w-full max-w-[1600px] bg-[#FFFFFF] px-6 sm:px-10 lg:px-12"
      >
        <div className="flex flex-col items-center justify-center pt-24 pb-16 text-center sm:pt-28 sm:pb-20 lg:pt-36 lg:pb-24">
          <p className="lt-sec2-reveal mb-5 text-[12px] sm:text-[13px] font-medium uppercase tracking-[0.22em] text-[#717173] lt-font-sub">
            Built with love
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
              wordClassName="lt-font-hero text-[44px] sm:text-[64px] lg:text-[78px] font-normal leading-[1.15] tracking-[-0.02em] text-[#111111]"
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
              wordClassName="lt-font-sub text-[20px] sm:text-[25px] lg:text-[28px] font-normal leading-[1.4] tracking-[-0.01em] text-[#52525B]"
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
