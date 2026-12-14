import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface MonochromeCoffeeCupSvgProps {
  rating: number;
  numberRef: React.RefObject<HTMLSpanElement | null>;
}

const CUP_FILL_TOP = 26;
const CUP_FILL_BOTTOM = 88;
const CUP_FILL_HEIGHT = CUP_FILL_BOTTOM - CUP_FILL_TOP;

/**
 * GSAP-animated monochrome glass coffee cup SVG whose liquid level and steam
 * smoothly react to the current rating (0–5).
 */
export const MonochromeCoffeeCupSvg: React.FC<MonochromeCoffeeCupSvgProps> = ({
  rating,
  numberRef,
}) => {
  const fillRatio = Math.max(0, Math.min(1, rating / 5));
  const svgRef = useRef<SVGSVGElement | null>(null);
  const liquidRef = useRef<SVGRectElement | null>(null);
  const cremaRef = useRef<SVGEllipseElement | null>(null);
  const waveRef = useRef<SVGPathElement | null>(null);
  const steamRefs = useRef<(SVGPathElement | null)[]>([]);
  const animatedValRef = useRef({ rating: 0 });

  useEffect(() => {
    const liquid = liquidRef.current;
    const crema = cremaRef.current;
    const wave = waveRef.current;
    if (!liquid || !crema || !wave) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targetHeight = CUP_FILL_HEIGHT * fillRatio;
    const targetY = CUP_FILL_BOTTOM - targetHeight;

    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.set(liquid, { attr: { y: targetY, height: targetHeight } });
        gsap.set(crema, { attr: { cy: targetY }, opacity: fillRatio > 0.04 ? 1 : 0 });
        gsap.set(wave, { y: targetY - CUP_FILL_TOP, opacity: fillRatio > 0.04 ? 0.35 : 0 });
        if (numberRef.current) {
          numberRef.current.textContent = rating.toFixed(1);
        }
        return;
      }

      gsap.to(liquid, {
        attr: { y: targetY, height: targetHeight },
        duration: 0.72,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(crema, {
        attr: { cy: targetY },
        opacity: fillRatio > 0.04 ? 1 : 0,
        duration: 0.72,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(wave, {
        y: targetY - CUP_FILL_TOP,
        opacity: fillRatio > 0.04 ? 0.35 : 0,
        duration: 0.72,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(animatedValRef.current, {
        rating,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
        onUpdate: () => {
          if (numberRef.current) {
            numberRef.current.textContent = animatedValRef.current.rating.toFixed(1);
          }
        },
      });
    }, svgRef);

    return () => ctx.revert();
  }, [fillRatio, rating, numberRef]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || fillRatio <= 0.05) return;

    const ctx = gsap.context(() => {
      steamRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.fromTo(
          el,
          { y: 2, opacity: 0.14 },
          {
            y: -5,
            opacity: 0.42,
            duration: 1.9 + idx * 0.35,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            delay: idx * 0.25,
          },
        );
      });
    }, svgRef);

    return () => ctx.revert();
  }, [fillRatio]);

  return (
    <div className="relative shrink-0 w-24 h-24 rounded-2xl bg-bg-app/80 flex items-center justify-center">
      <svg
        ref={svgRef}
        viewBox="0 0 120 112"
        className="w-20 h-20 overflow-visible select-none"
        role="img"
        aria-label={`Client review cup filled to ${rating.toFixed(1)} out of 5`}
      >
        <defs>
          <clipPath id="cf-glass-cup-clip">
            <path d="M27 26 H81 L76 81 C75.2 86.2 70.6 89 65.5 89 H42.5 C37.4 89 32.8 86.2 32 81 Z" />
          </clipPath>
          <linearGradient id="cf-coffee-mono" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3f3f46" />
            <stop offset="45%" stopColor="#18181b" />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
          <linearGradient id="cf-glass-sheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>

        <g fill="none" stroke="#71717a" strokeWidth="1.5" strokeLinecap="round">
          <path
            ref={(el) => { steamRefs.current[0] = el; }}
            d="M42 19 C40 14, 44 11, 42 7"
            opacity={fillRatio > 0.05 ? 0.35 : 0}
          />
          <path
            ref={(el) => { steamRefs.current[1] = el; }}
            d="M54 17 C56 12, 52 9, 54 5"
            opacity={fillRatio > 0.05 ? 0.4 : 0}
          />
          <path
            ref={(el) => { steamRefs.current[2] = el; }}
            d="M66 19 C64 14, 68 11, 66 7"
            opacity={fillRatio > 0.05 ? 0.35 : 0}
          />
        </g>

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
          fill="rgba(17,17,17,0.04)"
        />

        <g clipPath="url(#cf-glass-cup-clip)">
          <rect ref={liquidRef} x="24" y={CUP_FILL_BOTTOM} width="60" height="0" fill="url(#cf-coffee-mono)" />
          <path ref={waveRef} d="M24 26 Q39 23 54 26 T84 26 L84 32 L24 32 Z" fill="#a1a1aa" opacity="0" />
          <ellipse ref={cremaRef} cx="54" cy={CUP_FILL_BOTTOM} rx="27" ry="3.2" fill="#71717a" opacity="0" />
        </g>

        <path
          d="M32 30 L35.5 81 C35.8 83 37.5 85 40 85.5 L42.5 85.5 L38.5 30 Z"
          fill="url(#cf-glass-sheen)"
          opacity="0.7"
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
  );
};
