import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Coffee } from 'lucide-react';
import type { PortfolioTestimonial } from '../../../types/portfolio';

interface PortfolioCoffeeReviewsProps {
  testimonials: PortfolioTestimonial[];
  dark?: boolean;
  className?: string;
}

const CUP_CX = 74;
const LIQUID_TOP = 44;
const LIQUID_BOTTOM = 120;
const LIQUID_MAX_HEIGHT = LIQUID_BOTTOM - LIQUID_TOP;
const RIM_Y = 38;
const BASE_Y = 124;
const RIM_RX = 39.5;
const BASE_RX = 31.5;

function getMeniscusRx(surfaceY: number): number {
  const t = Math.max(0, Math.min(1, (surfaceY - RIM_Y) / (BASE_Y - RIM_Y)));
  return RIM_RX - (RIM_RX - BASE_RX) * t;
}

/**
 * Monochrome studio glass coffee cup with GSAP-animated liquid pour,
 * taper-matched crema meniscus, counter-drifting surface wave, and rising steam.
 */
const RealisticGlassCoffeeCup: React.FC<{
  rating: number;
  dark: boolean;
  numberRef: React.RefObject<HTMLSpanElement | null>;
}> = ({ rating, dark, numberRef }) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `cf-port-cup-clip-${uid}`;
  const liquidGradId = `cf-port-cup-liq-${uid}`;
  const glassWallGradId = `cf-port-cup-wall-${uid}`;
  const sheenGradId = `cf-port-cup-sheen-${uid}`;
  const cremaGradId = `cf-port-cup-crema-${uid}`;
  const steamBlurId = `cf-port-cup-steam-blur-${uid}`;

  const clampedRating = Math.max(0, Math.min(5, rating));
  const fillRatio = clampedRating / 5;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const liquidRectRef = useRef<SVGRectElement | null>(null);
  const waveGroupRef = useRef<SVGGElement | null>(null);
  const waveFrontRef = useRef<SVGPathElement | null>(null);
  const waveBackRef = useRef<SVGPathElement | null>(null);
  const cremaRef = useRef<SVGEllipseElement | null>(null);
  const meniscusRimRef = useRef<SVGEllipseElement | null>(null);
  const bubbleRefs = useRef<(SVGCircleElement | null)[]>([]);
  const steamRefs = useRef<(SVGPathElement | null)[]>([]);
  const scoreTweenRef = useRef({ value: clampedRating });

  // Theme-matched monochrome glass + espresso palette
  const palette = dark
    ? {
        stroke: '#E4E4E7',
        rimStroke: '#F7F7F8',
        glassTint: 'rgba(255,255,255,0.06)',
        glassBase: 'rgba(255,255,255,0.12)',
        liqTop: '#52525B',
        liqMid: '#27272A',
        liqBottom: '#0B0B0E',
        cremaOuter: '#A1A1AA',
        cremaInner: '#D4D4D8',
        waveBack: 'rgba(212,212,216,0.28)',
        waveFront: 'rgba(247,247,248,0.22)',
        steam: '#E4E4E7',
        saucerFill: '#1B1B22',
        saucerStroke: 'rgba(247,247,248,0.34)',
        shadow: 'rgba(0,0,0,0.48)',
        sheen: 'rgba(255,255,255,0.28)',
      }
    : {
        stroke: '#18181B',
        rimStroke: '#111111',
        glassTint: 'rgba(17,17,17,0.03)',
        glassBase: 'rgba(17,17,17,0.08)',
        liqTop: '#3F3F46',
        liqMid: '#1D1D22',
        liqBottom: '#09090B',
        cremaOuter: '#71717A',
        cremaInner: '#A1A1AA',
        waveBack: 'rgba(161,161,170,0.42)',
        waveFront: 'rgba(244,244,245,0.24)',
        steam: '#52525B',
        saucerFill: '#FFFFFF',
        saucerStroke: '#27272A',
        shadow: 'rgba(17,17,17,0.10)',
        sheen: 'rgba(255,255,255,0.72)',
      };

  // Liquid height, taper-matched crema width, and animated rating readout
  useEffect(() => {
    const liquidRect = liquidRectRef.current;
    const waveGroup = waveGroupRef.current;
    const crema = cremaRef.current;
    const meniscusRim = meniscusRimRef.current;
    if (!liquidRect || !waveGroup || !crema || !meniscusRim) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targetHeight = LIQUID_MAX_HEIGHT * fillRatio;
    const targetY = LIQUID_BOTTOM - targetHeight;
    const targetRx = getMeniscusRx(targetY);
    const hasLiquid = fillRatio > 0.04;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(liquidRect, { attr: { y: targetY, height: targetHeight } });
        gsap.set(waveGroup, { y: targetY - LIQUID_TOP, opacity: hasLiquid ? 1 : 0 });
        gsap.set(crema, {
          attr: { cy: targetY, rx: targetRx },
          opacity: hasLiquid ? 1 : 0,
        });
        gsap.set(meniscusRim, {
          attr: { cy: targetY, rx: targetRx },
          opacity: hasLiquid ? 0.55 : 0,
        });
        scoreTweenRef.current.value = clampedRating;
        if (numberRef.current) {
          numberRef.current.textContent = clampedRating.toFixed(1);
        }
        return;
      }

      gsap.to(liquidRect, {
        attr: { y: targetY, height: targetHeight },
        duration: 0.78,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(waveGroup, {
        y: targetY - LIQUID_TOP,
        opacity: hasLiquid ? 1 : 0,
        duration: 0.78,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(crema, {
        attr: { cy: targetY, rx: targetRx },
        opacity: hasLiquid ? 1 : 0,
        duration: 0.78,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(meniscusRim, {
        attr: { cy: targetY, rx: targetRx },
        opacity: hasLiquid ? 0.6 : 0,
        duration: 0.78,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(scoreTweenRef.current, {
        value: clampedRating,
        duration: 0.52,
        ease: 'power2.out',
        overwrite: 'auto',
        onUpdate: () => {
          if (numberRef.current) {
            numberRef.current.textContent = scoreTweenRef.current.value.toFixed(1);
          }
        },
      });
    }, svgRef);

    return () => ctx.revert();
  }, [clampedRating, fillRatio, numberRef]);

  // Continuous ambient wave drift, subtle crema micro-bubbles, and rising steam
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || fillRatio <= 0.05) return;

    const ctx = gsap.context(() => {
      if (waveFrontRef.current) {
        gsap.fromTo(
          waveFrontRef.current,
          { x: -16 },
          { x: 16, duration: 2.8, repeat: -1, yoyo: true, ease: 'sine.inOut' },
        );
      }
      if (waveBackRef.current) {
        gsap.fromTo(
          waveBackRef.current,
          { x: 14 },
          { x: -14, duration: 3.4, repeat: -1, yoyo: true, ease: 'sine.inOut' },
        );
      }

      steamRefs.current.forEach((el, idx) => {
        if (!el) return;
        const driftX = idx === 0 ? -4 : idx === 1 ? 3 : -3;
        gsap.fromTo(
          el,
          { y: 5, x: 0, opacity: 0, scaleY: 0.85, transformOrigin: 'center bottom' },
          {
            keyframes: [
              { y: -4, x: driftX * 0.5, opacity: 0.42 - idx * 0.04, scaleY: 1.0, duration: 1.1 },
              { y: -15, x: driftX, opacity: 0, scaleY: 1.18, duration: 1.45 },
            ],
            repeat: -1,
            ease: 'sine.inOut',
            delay: idx * 0.72,
          },
        );
      });

      bubbleRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.fromTo(
          el,
          { opacity: 0.15, scale: 0.85, transformOrigin: 'center' },
          {
            opacity: 0.55,
            scale: 1.25,
            duration: 1.6 + idx * 0.4,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            delay: idx * 0.35,
          },
        );
      });
    }, svgRef);

    return () => ctx.revert();
  }, [fillRatio]);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 160 156"
      className="w-[126px] h-[122px] sm:w-[138px] sm:h-[134px] overflow-visible select-none shrink-0"
      role="img"
      aria-label={`Coffee cup filled to ${clampedRating.toFixed(1)} out of 5`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M35 38 H113 L106 117 C105.3 121.8 101.2 124.5 96.2 124.5 H51.8 C46.8 124.5 42.7 121.8 42 117 Z" />
        </clipPath>

        <linearGradient id={liquidGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.liqTop} />
          <stop offset="32%" stopColor={palette.liqMid} />
          <stop offset="100%" stopColor={palette.liqBottom} />
        </linearGradient>

        <linearGradient id={cremaGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={palette.cremaOuter} />
          <stop offset="45%" stopColor={palette.cremaInner} />
          <stop offset="100%" stopColor={palette.cremaOuter} />
        </linearGradient>

        <linearGradient id={glassWallGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={palette.glassBase} />
          <stop offset="22%" stopColor={palette.glassTint} />
          <stop offset="78%" stopColor={palette.glassTint} />
          <stop offset="100%" stopColor={palette.glassBase} />
        </linearGradient>

        <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={palette.sheen} />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>

        <filter id={steamBlurId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.35" />
        </filter>
      </defs>

      {/* Soft rising steam ribbons */}
      <g
        fill="none"
        stroke={palette.steam}
        strokeWidth="2.4"
        strokeLinecap="round"
        filter={`url(#${steamBlurId})`}
      >
        <path
          ref={(el) => {
            steamRefs.current[0] = el;
          }}
          d="M57 32 C53 23, 61 16, 56 8"
          opacity={0}
        />
        <path
          ref={(el) => {
            steamRefs.current[1] = el;
          }}
          d="M74 30 C79 20, 69 13, 75 5"
          opacity={0}
        />
        <path
          ref={(el) => {
            steamRefs.current[2] = el;
          }}
          d="M91 32 C87 23, 95 16, 90 9"
          opacity={0}
        />
      </g>

      {/* Grounded contact shadow & saucer */}
      <ellipse cx={CUP_CX} cy="144" rx="54" ry="5.5" fill={palette.shadow} />
      <ellipse
        cx={CUP_CX}
        cy="137"
        rx="51"
        ry="7"
        fill={palette.saucerFill}
        stroke={palette.saucerStroke}
        strokeWidth="1.6"
      />
      <ellipse
        cx={CUP_CX}
        cy="136.5"
        rx="32"
        ry="3.6"
        fill="none"
        stroke={palette.saucerStroke}
        strokeWidth="1"
        opacity="0.45"
      />

      {/* Ergonomic glass handle */}
      <path
        d="M114 52 H124.5 C134 52 140 59 140 70.5 C140 82 134 89.5 124.5 89.5 H111"
        fill="none"
        stroke={palette.stroke}
        strokeWidth="6.2"
        strokeLinecap="round"
        opacity={dark ? 0.24 : 0.14}
      />
      <path
        d="M114 52 H124.5 C134 52 140 59 140 70.5 C140 82 134 89.5 124.5 89.5 H111"
        fill="none"
        stroke={palette.stroke}
        strokeWidth="2.3"
        strokeLinecap="round"
      />

      {/* Outer glass body backing */}
      <path
        d="M31 37 H117 L109.5 120 C108.6 126.5 103.4 130.5 96.5 130.5 H51.5 C44.6 130.5 39.4 126.5 38.5 120 Z"
        fill={`url(#${glassWallGradId})`}
      />

      {/* Clipped liquid, layered waves, and crema meniscus */}
      <g clipPath={`url(#${clipId})`}>
        <rect
          ref={liquidRectRef}
          x="30"
          y={LIQUID_BOTTOM}
          width="88"
          height="0"
          fill={`url(#${liquidGradId})`}
        />

        <g ref={waveGroupRef} opacity="0">
          <path
            ref={waveBackRef}
            d="M12 44 Q32 40 52 44 T92 44 T132 44 L132 54 L12 54 Z"
            fill={palette.waveBack}
          />
          <path
            ref={waveFrontRef}
            d="M10 45 Q30 48.5 50 45 T90 45 T130 45 L130 56 L10 56 Z"
            fill={palette.waveFront}
          />
          <g fill={palette.rimStroke}>
            <circle
              ref={(el) => {
                bubbleRefs.current[0] = el;
              }}
              cx="56"
              cy="45"
              r="1.15"
              opacity="0.3"
            />
            <circle
              ref={(el) => {
                bubbleRefs.current[1] = el;
              }}
              cx="88"
              cy="45.4"
              r="0.9"
              opacity="0.25"
            />
          </g>
        </g>

        <ellipse
          ref={cremaRef}
          cx={CUP_CX}
          cy={LIQUID_BOTTOM}
          rx={BASE_RX}
          ry="4.2"
          fill={`url(#${cremaGradId})`}
          opacity="0"
        />
        <ellipse
          ref={meniscusRimRef}
          cx={CUP_CX}
          cy={LIQUID_BOTTOM}
          rx={BASE_RX}
          ry="4.2"
          fill="none"
          stroke={palette.rimStroke}
          strokeWidth="1"
          opacity="0"
        />
      </g>

      {/* Weighted glass bottom thickness refraction */}
      <path
        d="M42.5 123 C44.5 126.5 48 128 52.5 128 H95.5 C100 128 103.5 126.5 105.5 123"
        fill="none"
        stroke={palette.stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.22"
      />

      {/* Specular vertical glass reflections */}
      <path
        d="M38.5 44 L44 116 C44.3 118.5 46 121 48.5 122 L52.5 122 L46.5 44 Z"
        fill={`url(#${sheenGradId})`}
        opacity="0.82"
      />
      <path
        d="M107.5 45 L102 113"
        fill="none"
        stroke={palette.sheen}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Outer crisp glass outline & rim */}
      <path
        d="M31 37 H117 L109.5 120 C108.6 126.5 103.4 130.5 96.5 130.5 H51.5 C44.6 130.5 39.4 126.5 38.5 120 Z"
        fill="none"
        stroke={palette.stroke}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <ellipse
        cx={CUP_CX}
        cy="37"
        rx="43"
        ry="4.2"
        fill="none"
        stroke={palette.rimStroke}
        strokeWidth="1.9"
      />
    </svg>
  );
};

/**
 * Minimal CrestFlow coffee-cup reviews panel for the Video portfolio bottom column.
 * Replaces generic star cards with the animated monochrome glass coffee cup,
 * interactive 1–5 cup fill preview, and hairline-divided client quotes.
 */
export const PortfolioCoffeeReviews: React.FC<PortfolioCoffeeReviewsProps> = ({
  testimonials,
  dark = false,
  className = '',
}) => {
  const reduced = useReducedMotion();
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const numberRef = useRef<HTMLSpanElement | null>(null);

  const safeIndex = testimonials.length > 0 ? Math.min(activeIndex, testimonials.length - 1) : 0;
  const activeReview = testimonials[safeIndex];

  const averageRating = useMemo(() => {
    if (testimonials.length === 0) return 0;
    const total = testimonials.reduce((sum, item) => sum + (item.rating || 5), 0);
    return Number((total / testimonials.length).toFixed(1));
  }, [testimonials]);

  const displayRating = hoveredLevel ?? (activeReview ? activeReview.rating || 5 : averageRating);

  const activePillStyle: React.CSSProperties = dark
    ? { backgroundColor: '#F7F7F8', color: '#0B0B0E' }
    : { backgroundColor: '#111111', color: '#FFFFFF' };

  const inactivePillStyle: React.CSSProperties = dark
    ? { backgroundColor: '#131318', color: '#A1A1AA' }
    : { backgroundColor: '#FFFFFF', color: '#71717A' };

  return (
    <div
      className={`cf-vid-inner-bubble p-6 sm:p-7 flex flex-col justify-between gap-7 h-full ${className}`}
    >
      {/* Top: Animated monochrome glass coffee cup + rating readout + interactive cup buttons */}
      <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-6 pt-2">
        <RealisticGlassCoffeeCup rating={displayRating} dark={dark} numberRef={numberRef} />

        <div className="flex flex-col items-center sm:items-start lg:items-center xl:items-start text-center sm:text-left lg:text-center xl:text-left gap-3">
          <div className="flex items-baseline gap-2">
            <span
              ref={numberRef}
              className="cf-vid-heading text-5xl sm:text-[54px] leading-none tabular-nums"
              style={{ color: 'var(--cf-vid-ink)' }}
            >
              {displayRating.toFixed(1)}
            </span>
            <span
              className="cf-vid-mono text-xs"
              style={{ color: 'var(--cf-vid-subtle)' }}
            >
              / 5.0 · {testimonials.length} {testimonials.length === 1 ? 'review' : 'reviews'}
            </span>
          </div>

          <div
            className="flex items-center gap-2"
            role="group"
            aria-label="Preview coffee cup fill rating"
            onMouseLeave={() => setHoveredLevel(null)}
          >
            {[1, 2, 3, 4, 5].map((level) => {
              const isFilled = level <= Math.round(displayRating);
              return (
                <button
                  key={level}
                  type="button"
                  onMouseEnter={() => setHoveredLevel(level)}
                  onFocus={() => setHoveredLevel(level)}
                  onBlur={() => setHoveredLevel(null)}
                  onClick={() => setHoveredLevel((prev) => (prev === level ? null : level))}
                  aria-label={`Preview ${level} out of 5 coffee rating`}
                  aria-pressed={hoveredLevel === level}
                  style={isFilled ? activePillStyle : inactivePillStyle}
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center border-0 cursor-pointer transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                >
                  <Coffee size={14} strokeWidth={1.9} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Minimal hairline-divided featured quote & quiet review selector */}
      {testimonials.length > 0 && activeReview ? (
        <div
          className="border-t pt-5 space-y-5"
          style={{ borderColor: 'var(--cf-vid-line)' }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeReview.id}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3 min-h-[112px]"
            >
              <blockquote className="cf-vid-quote text-base sm:text-[17px] leading-relaxed">
                &ldquo;{activeReview.feedbackText}&rdquo;
              </blockquote>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className="text-xs font-semibold"
                  style={{ color: 'var(--cf-vid-ink)' }}
                >
                  {activeReview.clientName}
                </p>
                {activeReview.projectName && (
                  <span
                    className="cf-vid-mono text-[10px] uppercase tracking-[0.08em]"
                    style={{ color: 'var(--cf-vid-subtle)' }}
                  >
                    {activeReview.projectName}
                  </span>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {testimonials.length > 1 && (
            <div
              className="border-t pt-2 flex flex-col"
              style={{ borderColor: 'var(--cf-vid-line)' }}
              role="tablist"
              aria-label="Client reviews"
            >
              {testimonials.map((item, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveIndex(idx);
                      setHoveredLevel(null);
                    }}
                    style={{
                      borderTopWidth: idx > 0 ? '1px' : '0px',
                      borderTopStyle: 'solid',
                      borderTopColor: 'var(--cf-vid-line)',
                      color: isActive ? 'var(--cf-vid-ink)' : 'var(--cf-vid-subtle)',
                    }}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left bg-transparent border-x-0 border-b-0 cursor-pointer transition-opacity duration-150 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                  >
                    <span className={`text-xs truncate ${isActive ? 'font-semibold' : 'font-medium opacity-75'}`}>
                      {item.clientName}
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0 cf-vid-mono text-[11px]">
                      <Coffee size={12} strokeWidth={2} aria-hidden="true" />
                      {(item.rating || 5).toFixed(1)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div
          className="border-t pt-5 text-center"
          style={{ borderColor: 'var(--cf-vid-line)' }}
        >
          <p className="cf-vid-sub text-xs" style={{ color: 'var(--cf-vid-subtle)' }}>
            No client reviews yet.
          </p>
        </div>
      )}
    </div>
  );
};

export default PortfolioCoffeeReviews;
