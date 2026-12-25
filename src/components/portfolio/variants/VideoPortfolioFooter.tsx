import React, { useEffect, useId, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { Globe } from 'lucide-react';
import type { PortfolioTestimonial } from '../../../types/portfolio';
import type { ResolvedEngineSocialLink } from '../../../lib/crestEngine';
import { AnimatedTestimonials } from '../../ui/animated-testimonials';

export interface VideoPortfolioFooterProps {
  name: string;
  username: string;
  location?: string;
  responseTimeText?: string;
  socialLinks: ResolvedEngineSocialLink[];
  testimonials: PortfolioTestimonial[];
  activeScene?: boolean;
  onOpenHire: (trigger?: HTMLElement | null) => void;
  onScrollToTop: () => void;
}

const FOOTER_BG = '#43413F';
const FLAP_DARK = '#1C1B1A';
const FLAP_EDGE = '#302F2D';
const FLAP_HIGHLIGHT = '#666361';

/** Deterministic PRNG so the static torn-paper edge is crisp and organic across renders. */
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

interface Point {
  x: number;
  y: number;
}

const TEAR_W = 1920;
const TEAR_H = 104;

/** Generates high-resolution, static organic cotton-paper rip paths (260 vertices). */
function buildTopTearPaths(): { shadowPath: string; fiberPath: string; bodyPath: string } {
  const rng = mulberry32(42071);
  const steps = 260;

  const anchors = [
    26, 34, 42, 30, 20, 38, 54, 46, 42, 28, 14, 34, 58, 66, 74, 60, 46, 34, 50, 62, 52, 38,
  ];
  const sampleAnchor = (u: number) => {
    const pos = u * (anchors.length - 1);
    const i = Math.floor(pos);
    const f = pos - i;
    const smooth = f * f * (3 - 2 * f);
    const a = anchors[Math.min(i, anchors.length - 1)];
    const b = anchors[Math.min(i + 1, anchors.length - 1)];
    return a + (b - a) * smooth;
  };

  const shadowPts: Point[] = [];
  const fiberPts: Point[] = [];
  const bodyPts: Point[] = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = +(u * TEAR_W).toFixed(1);
    const base = sampleAnchor(u);
    const mid = (rng() - 0.5) * 11;
    const fine = (rng() - 0.5) * 5.8;
    const fray = rng() > 0.88 ? (rng() - 0.5) * 12 : 0;
    const yBody = Math.max(16, Math.min(88, base + mid + fine + fray));

    const pulpGap = 2.8 + rng() * 5.0 + (rng() > 0.86 ? rng() * 2.8 : 0);
    const yFiber = Math.max(4, yBody - pulpGap);
    const yShadow = Math.max(0, yFiber - 2.5);

    shadowPts.push({ x, y: +yShadow.toFixed(1) });
    fiberPts.push({ x, y: +yFiber.toFixed(1) });
    bodyPts.push({ x, y: +yBody.toFixed(1) });
  }

  const toClosed = (pts: Point[]) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ') +
    ` L${TEAR_W} ${TEAR_H} L0 ${TEAR_H} Z`;

  return {
    shadowPath: toClosed(shadowPts),
    fiberPath: toClosed(fiberPts),
    bodyPath: toClosed(bodyPts),
  };
}

/** Generates the jagged ripped-hole cutout and crisp SVG curled flap for "WORK WITH ME". */
function buildCutoutPaths(): { holePath: string; fiberPath: string; flapPath: string } {
  const rng = mulberry32(9931);
  const w = 264;
  const h = 78;

  const makeEdge = (expand: number) => {
    const pts: Point[] = [];
    const topN = 32;
    const sideN = 12;

    for (let i = 0; i <= topN; i++) {
      const u = i / topN;
      const arch = Math.sin(u * Math.PI) * 2.8;
      const x = +(u * (w - 44) + 8).toFixed(1);
      const y = +(14 - arch - expand + (rng() - 0.5) * 5.4).toFixed(1);
      pts.push({ x, y });
    }
    for (let i = 1; i <= sideN; i++) {
      const u = i / sideN;
      const x = +(w - 36 + expand * 0.35 + (rng() - 0.5) * 3.8).toFixed(1);
      const y = +(14 + u * (h - 28)).toFixed(1);
      pts.push({ x, y });
    }
    for (let i = 1; i <= topN; i++) {
      const u = 1 - i / topN;
      const arch = Math.sin(u * Math.PI) * 2.2;
      const x = +(u * (w - 44) + 8).toFixed(1);
      const y = +(h - 14 + arch + expand + (rng() - 0.5) * 5.4).toFixed(1);
      pts.push({ x, y });
    }
    for (let i = 1; i < sideN; i++) {
      const u = 1 - i / sideN;
      const x = +(8 - expand + (rng() - 0.5) * 4.8).toFixed(1);
      const y = +(14 + u * (h - 28)).toFixed(1);
      pts.push({ x, y });
    }
    return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ') + ' Z';
  };

  const flapPath = [
    'M6 3',
    'C17 1, 29 2, 38 4',
    'L40 14 L38 27 L41 39 L38 51 L39 62',
    'C29 64, 17 65, 5 62',
    'L1 51 L3 37 L0 23 L2 11 Z',
  ].join(' ');

  return {
    fiberPath: makeEdge(3.0),
    holePath: makeEdge(0),
    flapPath,
  };
}

const TOP_TEAR = buildTopTearPaths();
const CUTOUT = buildCutoutPaths();
const GRAIN_URL = '/assets/portfolio/studio-grain-tile.png';

export const VideoPortfolioFooter: React.FC<VideoPortfolioFooterProps> = ({
  name,
  username,
  location,
  responseTimeText,
  socialLinks,
  testimonials,
  activeScene = true,
  onOpenHire,
  onScrollToTop,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const holeSvgRef = useRef<SVGSVGElement | null>(null);
  const flapWrapRef = useRef<HTMLSpanElement | null>(null);
  const tearShadowRectRef = useRef<SVGRectElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);
  const idleTweenRef = useRef<gsap.core.Tween | null>(null);
  const tearingRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);
  const gsapCtxRef = useRef<gsap.Context | null>(null);

  useEffect(
    () => () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    },
    [],
  );

  const year = new Date().getFullYear();
  const slugUpper = useMemo(
    () => (username || name || 'CREATOR').replace(/[^a-zA-Z0-9]/g, '').toUpperCase(),
    [username, name],
  );
  const displayNameUpper = useMemo(() => (name || 'CREATOR').trim().toUpperCase(), [name]);

  // Footer sheet itself stays static; animation runs strictly inside the "WORK WITH ME" button.
  useEffect(() => {
    const scope = buttonRef.current;
    if (!scope) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (flapWrapRef.current) {
          idleTweenRef.current = gsap.to(flapWrapRef.current, {
            x: 2.5,
            rotation: 1.5,
            scaleX: 1.045,
            duration: 2.2,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
          });
        }
      });

      mm.add('(prefers-reduced-motion: reduce)', () => {
        idleTweenRef.current = null;
        if (flapWrapRef.current) gsap.set(flapWrapRef.current, { x: 0, rotation: 0, scaleX: 1 });
      });
    }, scope);

    const syncIdleVisibility = () => {
      if (!idleTweenRef.current) return;
      if (activeScene && !document.hidden && !tearingRef.current) {
        idleTweenRef.current.resume();
      } else {
        idleTweenRef.current.pause();
      }
    };
    syncIdleVisibility();
    document.addEventListener('visibilitychange', syncIdleVisibility);

    gsapCtxRef.current = ctx;
    return () => {
      document.removeEventListener('visibilitychange', syncIdleVisibility);
      idleTweenRef.current = null;
      gsapCtxRef.current = null;
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    const tween = idleTweenRef.current;
    if (!tween) return;
    if (activeScene && !document.hidden && !tearingRef.current) tween.resume();
    else tween.pause();
  }, [activeScene]);

  const animateFlap = (open: boolean) => {
    if (tearingRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsapCtxRef.current?.add(() => {
      if (open) {
        idleTweenRef.current?.pause();
      }
      if (flapWrapRef.current) {
        gsap.to(flapWrapRef.current, {
          x: open ? 11 : 0,
          scaleX: open ? 1.24 : 1,
          rotation: open ? 3.5 : 0,
          duration: open ? 0.32 : 0.3,
          ease: open ? 'power3.out' : 'power2.inOut',
          overwrite: 'auto',
          onComplete: () => {
            if (!open && !tearingRef.current) idleTweenRef.current?.restart();
          },
        });
      }
      if (tearShadowRectRef.current) {
        gsap.to(tearShadowRectRef.current, {
          opacity: open ? 0.92 : 0.56,
          duration: open ? 0.28 : 0.26,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (labelRef.current) {
        gsap.to(labelRef.current, {
          x: open ? -3 : 0,
          scale: open ? 1.03 : 1,
          duration: 0.26,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (open && shimmerRef.current) {
        gsap.fromTo(
          shimmerRef.current,
          { xPercent: -140, opacity: 0.85 },
          { xPercent: 180, opacity: 0, duration: 0.62, ease: 'power2.out', overwrite: 'auto' },
        );
      }
    });
  };

  const resetTearVisuals = () => {
    tearingRef.current = false;
    gsapCtxRef.current?.add(() => {
      if (flapWrapRef.current) {
        gsap.to(flapWrapRef.current, {
          x: 0,
          scaleX: 1,
          rotation: 0,
          opacity: 1,
          duration: 0.36,
          ease: 'power2.out',
          overwrite: 'auto',
          onComplete: () => idleTweenRef.current?.restart(),
        });
      }
      if (holeSvgRef.current) {
        gsap.to(holeSvgRef.current, {
          scaleX: 1,
          scaleY: 1,
          duration: 0.32,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (tearShadowRectRef.current) {
        gsap.to(tearShadowRectRef.current, {
          opacity: 0.56,
          duration: 0.28,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
      if (labelRef.current) {
        gsap.to(labelRef.current, {
          x: 0,
          scale: 1,
          duration: 0.28,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
    });
  };

  const handleTearClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const trigger = e.currentTarget;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onOpenHire(trigger);
      return;
    }
    if (tearingRef.current) return;
    tearingRef.current = true;
    idleTweenRef.current?.pause();

    gsapCtxRef.current?.add(() => {
      const tl = gsap.timeline();
      if (holeSvgRef.current) {
        tl.to(
          holeSvgRef.current,
          { scaleX: 1.05, scaleY: 1.18, duration: 0.28, ease: 'power3.out', transformOrigin: 'center center' },
          0,
        );
      }
      if (flapWrapRef.current) {
        tl.to(
          flapWrapRef.current,
          { x: 34, scaleX: 1.48, rotation: 10, opacity: 0.72, duration: 0.3, ease: 'power3.out' },
          0,
        );
      }
      if (tearShadowRectRef.current) {
        tl.to(tearShadowRectRef.current, { opacity: 0.96, duration: 0.24, ease: 'power2.out' }, 0);
      }
      if (labelRef.current) {
        tl.to(labelRef.current, { x: -4, scale: 1.06, duration: 0.2, ease: 'power2.out' }, 0);
      }
      if (shimmerRef.current) {
        tl.fromTo(
          shimmerRef.current,
          { xPercent: -140, opacity: 0.95 },
          { xPercent: 190, opacity: 0, duration: 0.34, ease: 'power2.out' },
          0,
        );
      }
      tl.call(() => onOpenHire(trigger), [], 0.24);
    });

    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      resetTearVisuals();
      resetTimerRef.current = null;
    }, 620);
  };

  return (
    <footer
      aria-label="Portfolio footer, creator links, reviews, and contact"
      className="cf-torn-footer relative z-20 w-full"
    >
      {/* Balanced static torn-paper top ridge — ALWAYS leads cleanly over sticky Videos/Reels */}
      <div className="cf-torn-edge-wrap relative w-full pointer-events-none select-none" aria-hidden="true">
        <svg
          viewBox={`0 0 ${TEAR_W} ${TEAR_H}`}
          preserveAspectRatio="none"
          className="block w-full h-[46px] sm:h-[60px] lg:h-[70px]"
        >
          <defs>
            <pattern id={`${uid}-crest-grain`} width="256" height="256" patternUnits="userSpaceOnUse">
              <image href={GRAIN_URL} x="0" y="0" width="256" height="256" opacity="0.52" />
            </pattern>
          </defs>
          {/* Subtle contour-hugging shadow separates the ripped sheet from pinned videos behind */}
          <path d={TOP_TEAR.shadowPath} fill="rgba(0, 0, 0, 0.28)" />
          <path d={TOP_TEAR.fiberPath} fill="#ECEAE5" />
          <path d={TOP_TEAR.bodyPath} fill={FOOTER_BG} />
          <path
            d={TOP_TEAR.bodyPath}
            fill={`url(#${uid}-crest-grain)`}
            style={{ mixBlendMode: 'overlay' }}
          />
        </svg>
      </div>

      {/* Ash slate matte paper sheet (#43413F) with seamless studio photographic grain */}
      <div className="cf-torn-sheet relative w-full -mt-[2px]">
        <div className="cf-torn-grain pointer-events-none" aria-hidden="true" />

        <div className="relative z-10 w-full px-5 sm:px-8 lg:px-12 pt-5 sm:pt-6 pb-6 sm:pb-7 flex flex-col gap-6 sm:gap-7">
          {/* Main row: Wordmark + moved social icons (left) | Animated ripped "WORK WITH ME" button (right) */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 lg:gap-10">
            <div className="min-w-0 flex flex-col items-start gap-3 sm:gap-3.5">
              <p aria-hidden="true" className="cf-torn-wordmark select-none break-words">
                {displayNameUpper}
              </p>

              {/* Creator social icon hyperlinks moved directly underneath the name */}
              {socialLinks.length > 0 && (
                <div
                  className="inline-flex flex-wrap items-center gap-2.5"
                  aria-label="Social and profile links"
                >
                  {socialLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={link.label}
                      title={link.label}
                      style={{
                        backgroundColor: link.bg || '#141418',
                        color: '#F7F7F8',
                        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3), inset 0 0 0 1px rgba(255, 255, 255, 0.14)',
                      }}
                      className="w-10 h-10 rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
                    >
                      {link.src ? (
                        <img
                          src={link.src}
                          alt=""
                          className={
                            link.fullBleed
                              ? 'w-full h-full object-cover'
                              : 'w-5 h-5 object-contain'
                          }
                        />
                      ) : (
                        <Globe size={17} aria-hidden="true" />
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Ripped-paper cutout CTA button — sole animated centerpiece in the footer */}
            <div className="flex flex-col items-start lg:items-center shrink-0 gap-2 lg:pr-4 xl:pr-8">
              <button
                ref={buttonRef}
                type="button"
                onClick={handleTearClick}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') animateFlap(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') animateFlap(false);
                }}
                onFocus={() => animateFlap(true)}
                onBlur={() => animateFlap(false)}
                className="cf-torn-cta relative inline-flex items-center justify-center w-[264px] h-[78px] border-0 bg-transparent p-0 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F7F7F8]"
                aria-label={`Work with ${name} — open project inquiry form`}
              >
                <svg
                  ref={holeSvgRef}
                  viewBox="0 0 264 78"
                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                  style={{ transformOrigin: 'center center' }}
                  aria-hidden="true"
                >
                  <defs>
                    <clipPath id={`${uid}-hole-clip`}>
                      <path d={CUTOUT.holePath} />
                    </clipPath>
                    <linearGradient id={`${uid}-hole-shadow`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#000000" stopOpacity="0" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0.82" />
                    </linearGradient>
                  </defs>
                  <path d={CUTOUT.fiberPath} fill="#EAE7E1" />
                  <path d={CUTOUT.holePath} fill="#09090B" />
                  {/* Inner flap cast shadow strictly clipped to the jagged ripped aperture */}
                  <rect
                    ref={tearShadowRectRef}
                    x="196"
                    y="0"
                    width="38"
                    height="78"
                    fill={`url(#${uid}-hole-shadow)`}
                    clipPath={`url(#${uid}-hole-clip)`}
                    opacity="0.56"
                  />
                </svg>

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-[16px] left-[12px] right-[44px] overflow-hidden rounded-sm"
                >
                  <span ref={shimmerRef} className="cf-torn-cta-shimmer block h-full w-1/2 opacity-0" />
                </span>

                <span
                  ref={labelRef}
                  className="relative z-10 pr-7 text-[15px] font-extrabold uppercase tracking-[0.06em] text-[#F7F7F8] whitespace-nowrap"
                >
                  Work with me
                </span>

                <span
                  ref={flapWrapRef}
                  aria-hidden="true"
                  className="cf-torn-flap-wrap absolute right-[2px] top-[6px] h-[66px] w-[42px] pointer-events-none"
                >
                  <svg viewBox="0 0 42 66" className="w-full h-full overflow-visible block">
                    <defs>
                      <linearGradient id={`${uid}-flap-grad`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={FLAP_DARK} />
                        <stop offset="28%" stopColor={FLAP_EDGE} />
                        <stop offset="56%" stopColor={FLAP_HIGHLIGHT} />
                        <stop offset="82%" stopColor={FOOTER_BG} />
                        <stop offset="100%" stopColor={FLAP_DARK} />
                      </linearGradient>
                    </defs>
                    <path d={CUTOUT.flapPath} fill={`url(#${uid}-flap-grad)`} />
                  </svg>
                </span>
              </button>

              <span className="cf-torn-meta text-[11px]">
                {responseTimeText ? `Replies ${responseTimeText}` : 'Replies within 24 hours'}
              </span>
            </div>
          </div>

          {/* Lower row: Client reviews deck (left) + minimal colophon (right) */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5 pt-1">
            <div className="min-w-0 max-w-xl flex-1">
              <AnimatedTestimonials
                testimonials={testimonials.map((item) => ({
                  quote: item.feedbackText,
                  name: item.clientName,
                  designation: item.projectName || 'Client',
                  src: item.clientPhotoUrl,
                }))}
                dark
                tone="paper"
                className={testimonials.length === 0 ? 'min-h-0 sm:min-h-0 py-0' : 'w-full py-1'}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] uppercase tracking-[0.06em] shrink-0">
              <span className="cf-torn-meta">©{year}_{slugUpper}</span>
              {location && (
                <span className="cf-torn-meta hidden sm:inline">{location}</span>
              )}
              <button
                type="button"
                onClick={onScrollToTop}
                className="cf-torn-link"
              >
                Top
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default VideoPortfolioFooter;
