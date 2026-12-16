import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MarkerHighlight } from '../components/ui/marker-highlight';
import { PortfolioManimArt } from './PortfolioManimArt';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

export interface PortfolioShowcaseSectionProps {
  onScrollToPricing?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Editorial "No More Nonsense / For A Portfolio" showcase section placed before
 * the "For Creators By Creators" band. Features Manim-style DrawSVG portfolio
 * illustrations along the blurred/grained borders and the CrestFlow MarkerHighlight.
 */
export const PortfolioShowcaseSection: React.FC<PortfolioShowcaseSectionProps> = ({
  onScrollToPricing,
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const rafRef = useRef<number>(0);
  const [highlightActive, setHighlightActive] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const target = headingRef.current ?? sectionRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHighlightActive(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(target);

    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const strokes = gsap.utils.toArray<SVGGeometryElement>('.lt-manim-stroke', el);
      if (strokes.length) {
        gsap.fromTo(
          strokes,
          { drawSVG: '0%' },
          {
            drawSVG: '100%',
            duration: 1.05,
            stagger: 0.045,
            ease: 'power2.inOut',
            scrollTrigger: {
              trigger: el,
              start: 'top 78%',
              once: true,
            },
          }
        );
      }

      if (headingRef.current) {
        ScrollTrigger.create({
          trigger: headingRef.current,
          start: 'top 82%',
          once: true,
          onEnter: () => setHighlightActive(true),
          onEnterBack: () => setHighlightActive(true),
          onLeave: () => setHighlightActive(true),
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      setPointerOffset({
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      });
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPointerOffset({ x: 0, y: 0 });
  }, []);

  const handleClaimClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (onScrollToPricing) {
        onScrollToPricing(e);
        return;
      }
      e.preventDefault();
      document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    },
    [onScrollToPricing]
  );

  return (
    <section
      ref={sectionRef}
      aria-label="For A Portfolio"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative mx-auto w-full max-w-[92rem] overflow-hidden bg-[#FFFFFF] px-4 pt-12 pb-10 sm:px-8 sm:pt-16 lg:px-12 lg:pt-20"
    >
      {/* Manim-inspired blurred & grained portfolio border illustrations */}
      <PortfolioManimArt pointerOffset={pointerOffset} />

      <div className="relative mx-auto flex min-h-[26rem] max-w-[66rem] flex-col items-center justify-center px-6 py-20 text-center sm:min-h-[32rem] sm:px-12 sm:py-28">

        <p className="lt-font-hero relative z-10 text-[1.5rem] leading-[1.08] tracking-[-0.015em] text-[#111111] sm:text-[1.875rem]">
          <span className="block">No More</span>
          <span className="block">Nonsense</span>
        </p>

        <h2 ref={headingRef} className="lt-font-hero relative z-10 mt-10 text-[2.75rem] leading-[1.08] tracking-[-0.02em] text-[#111111] sm:mt-12 sm:text-[4rem] lg:text-[4.625rem]">
          For A{' '}
          <MarkerHighlight
            highlight="Portfolio"
            markerColor="#facc15"
            baseColor="#111111"
            highlightedTextColor="#111111"
            active={highlightActive}
            delay={0.05}
            className="italic"
          />
        </h2>

        <a
          href="#pricing"
          onClick={handleClaimClick}
          className="lt-font-hero group relative z-10 mt-4 inline-flex items-center gap-1.5 text-[0.9375rem] tracking-[-0.01em] text-[#111111] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] sm:text-[1.0625rem]"
        >
          <span>Claim Your Personalized Portfolio</span>
          <span className="italic underline decoration-[#FACC15] decoration-2 underline-offset-4 transition-colors group-hover:decoration-[#111111]">
            NOW !!!
          </span>
        </a>
      </div>
    </section>
  );
};
