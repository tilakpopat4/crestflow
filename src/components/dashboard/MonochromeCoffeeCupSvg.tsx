import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

interface MonochromeCoffeeCupSvgProps {
  rating: number;
  numberRef: React.RefObject<HTMLSpanElement | null>;
}

// Interior glass cup geometry inside the 120×112 viewBox (bottom = 89, top = 26)
const CUP_TOP_PX = 26;
const CUP_BOTTOM_PX = 89;
const CUP_SPAN_PX = CUP_BOTTOM_PX - CUP_TOP_PX;

function getFillFraction(rating: number): number {
  const clamped = Math.max(0, Math.min(5, rating));
  if (clamped <= 0) return 0;
  // Slightly lifted floor so 1.0★ reads as a clear bottom pour; 5.0 fills right to the rim.
  if (clamped >= 4.99) return 1;
  return 0.06 + (clamped / 5) * 0.92;
}

/**
 * Clean monochrome glass coffee cup powered by GSAP:
 * - Retargetable bottom-up liquid fill (never snaps from the top).
 * - Gentle slosh wave only while partially filled (0 < rating < 5).
 * - Calm, flat surface when completely full (rating === 5).
 * - Zero smoke/WebGL overhead.
 */
export const MonochromeCoffeeCupSvg: React.FC<MonochromeCoffeeCupSvgProps> = ({
  rating,
  numberRef,
}) => {
  const clampedRating = Math.max(0, Math.min(5, rating));
  const fillFraction = getFillFraction(clampedRating);
  const hasLiquid = fillFraction > 0.01;
  const isFull = clampedRating >= 4.99;

  const [prefersReduced, setPrefersReduced] = useState(false);

  const liquidMaskRef = useRef<HTMLDivElement | null>(null);
  const meniscusRef = useRef<HTMLDivElement | null>(null);
  const waveTrackRef = useRef<HTMLDivElement | null>(null);
  const flatSurfaceRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    rating: 0,
    fill: 0,
    initialized: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReduced(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Run the subtle horizontal wave only when partially filled and motion is allowed.
  useEffect(() => {
    const waveTrack = waveTrackRef.current;
    if (!waveTrack) return;

    if (prefersReduced || !hasLiquid || isFull) {
      gsap.killTweensOf(waveTrack);
      gsap.set(waveTrack, { xPercent: 0 });
      return;
    }

    const waveTween = gsap.to(waveTrack, {
      xPercent: -50,
      duration: 2.8,
      ease: 'none',
      repeat: -1,
    });

    return () => {
      waveTween.kill();
    };
  }, [prefersReduced, hasLiquid, isFull]);

  // Retargetable bottom-up fill animation — NEVER reverts back to top/empty between ratings.
  useEffect(() => {
    const mask = liquidMaskRef.current;
    const meniscus = meniscusRef.current;
    const flatSurface = flatSurfaceRef.current;
    if (!mask || !meniscus || !flatSurface) return;

    const prevRating = stateRef.current.rating;
    const delta = clampedRating - prevRating;
    const targetTranslateY = `${(1 - fillFraction) * 100}%`;

    // Ensure first frame starts cleanly at the bottom (empty), never from the top.
    if (!stateRef.current.initialized) {
      gsap.set(mask, { y: '100%', transformOrigin: 'bottom center' });
      gsap.set(meniscus, { opacity: 0, rotation: 0, transformOrigin: 'center center' });
      gsap.set(flatSurface, { opacity: 0 });
      stateRef.current.initialized = true;
    }

    if (prefersReduced) {
      gsap.set(mask, { y: targetTranslateY });
      gsap.set(meniscus, { opacity: hasLiquid && !isFull ? 1 : 0, rotation: 0 });
      gsap.set(flatSurface, { opacity: isFull ? 1 : 0 });
      stateRef.current.rating = clampedRating;
      stateRef.current.fill = fillFraction;
      if (numberRef.current) {
        numberRef.current.textContent = clampedRating.toFixed(1);
      }
      return;
    }

    // Bottom-up fill glide using Emil Kowalski's strong ease-out curve.
    gsap.to(mask, {
      y: targetTranslateY,
      duration: 0.62,
      ease: 'power3.out',
      overwrite: 'auto',
    });

    if (isFull) {
      // Full cup settles flat and still — no wave or swirl.
      gsap.to(meniscus, {
        opacity: 0,
        rotation: 0,
        duration: 0.28,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(flatSurface, {
        opacity: 1,
        duration: 0.32,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    } else {
      gsap.to(flatSurface, {
        opacity: 0,
        duration: 0.18,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      const sloshAngle = Math.max(-4.5, Math.min(4.5, delta * 2));
      gsap.fromTo(
        meniscus,
        { rotation: hasLiquid ? sloshAngle : 0 },
        {
          rotation: 0,
          opacity: hasLiquid ? 1 : 0,
          duration: hasLiquid ? 0.85 : 0.22,
          ease: hasLiquid ? 'elastic.out(1, 0.44)' : 'power2.out',
          overwrite: 'auto',
        },
      );
    }

    gsap.to(stateRef.current, {
      rating: clampedRating,
      fill: fillFraction,
      duration: 0.48,
      ease: 'power2.out',
      overwrite: 'auto',
      onUpdate: () => {
        if (numberRef.current) {
          numberRef.current.textContent = stateRef.current.rating.toFixed(1);
        }
      },
    });
  }, [clampedRating, fillFraction, hasLiquid, isFull, numberRef, prefersReduced]);

  // Compute percentage box matching the glass interior (27..81 / 120, 26..89 / 112).
  const cupLeftPct = (27 / 120) * 100;
  const cupWidthPct = (54 / 120) * 100;
  const cupTopPct = (CUP_TOP_PX / 112) * 100;
  const cupHeightPct = (CUP_SPAN_PX / 112) * 100;

  return (
    <div className="relative shrink-0 w-24 h-24 rounded-2xl bg-bg-app/80 flex items-center justify-center overflow-hidden">
      <div className="relative w-20 h-20 select-none">
        {/* Back saucer shadow & handle (behind liquid) */}
        <svg
          viewBox="0 0 120 112"
          className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <ellipse cx="54" cy="95" rx="34" ry="3.5" fill="rgba(17,17,17,0.08)" />
          <line x1="25" y1="92" x2="83" y2="92" stroke="#27272a" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M80 35 H87.5 C93.5 35 97 39.5 97 47 C97 54.5 93.5 59.5 87.5 59.5 H78.5"
            fill="none"
            stroke="#18181b"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M27 26 H81 L76 81 C75.2 86.2 70.6 89 65.5 89 H42.5 C37.4 89 32.8 86.2 32 81 Z"
            fill="rgba(17,17,17,0.035)"
          />
        </svg>

        {/* Bottom-up clipped clean espresso liquid layer */}
        <div
          className="absolute overflow-hidden"
          style={{
            left: `${cupLeftPct}%`,
            top: `${cupTopPct}%`,
            width: `${cupWidthPct}%`,
            height: `${cupHeightPct}%`,
            clipPath: 'polygon(0% 0%, 100% 0%, 91% 88%, 85% 96%, 72% 100%, 28% 100%, 15% 96%, 9% 88%)',
          }}
        >
          <div
            ref={liquidMaskRef}
            className="absolute inset-0 will-change-transform"
            style={{
              transform: 'translateY(100%)',
              transformOrigin: 'bottom center',
            }}
          >
            {/* Clean solid dark espresso gradient */}
            <div
              className="absolute inset-x-0 bottom-0 top-[3px]"
              style={{
                background:
                  'linear-gradient(180deg, #2B2B31 0%, #141418 48%, #09090B 100%)',
              }}
            />

            {/* Calm flat top fill when cup is 5.0 (full) */}
            <div
              ref={flatSurfaceRef}
              className="pointer-events-none absolute inset-x-0 top-0 h-[5px]"
              style={{ opacity: 0, backgroundColor: '#2B2B31' }}
            />

            {/* Gentle wave meniscus strictly when partially filled (0 < rating < 5) */}
            <div
              ref={meniscusRef}
              className="pointer-events-none absolute top-[-3px] -left-[12%] w-[124%] h-[11px] overflow-hidden"
              style={{ opacity: 0 }}
            >
              <div
                ref={waveTrackRef}
                className="flex w-[200%] h-full will-change-transform"
              >
                <svg viewBox="0 0 120 14" preserveAspectRatio="none" className="w-1/2 h-full">
                  <path
                    d="M0 6 Q15 1.5 30 6 T60 6 T90 6 T120 6 V14 H0 Z"
                    fill="#2B2B31"
                  />
                  <path
                    d="M0 6 Q15 2 30 6 T60 6 T90 6 T120 6"
                    fill="none"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="1.15"
                  />
                </svg>
                <svg viewBox="0 0 120 14" preserveAspectRatio="none" className="w-1/2 h-full">
                  <path
                    d="M0 6 Q15 1.5 30 6 T60 6 T90 6 T120 6 V14 H0 Z"
                    fill="#2B2B31"
                  />
                  <path
                    d="M0 6 Q15 2 30 6 T60 6 T90 6 T120 6"
                    fill="none"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="1.15"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Crisp glass outline & specular sheen on top */}
        <svg
          viewBox="0 0 120 112"
          className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          role="img"
          aria-label={`Client review cup filled to ${clampedRating.toFixed(1)} out of 5`}
        >
          <defs>
            <linearGradient id="cf-glass-sheen-v2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.58)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>
          <path
            d="M32 30 L35.5 81 C35.8 83 37.5 85 40 85.5 L42.5 85.5 L38.5 30 Z"
            fill="url(#cf-glass-sheen-v2)"
            opacity="0.65"
          />
          <path
            d="M27 26 H81 L76 81 C75.2 86.2 70.6 89 65.5 89 H42.5 C37.4 89 32.8 86.2 32 81 Z"
            fill="none"
            stroke="#18181b"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse cx="54" cy="26" rx="27" ry="2.6" fill="none" stroke="#18181b" strokeWidth="1.6" />
        </svg>
      </div>
    </div>
  );
};
