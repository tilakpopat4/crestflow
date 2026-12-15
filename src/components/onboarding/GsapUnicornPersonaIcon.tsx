import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

interface GsapUnicornPersonaIconProps {
  isHovered: boolean;
  isSelected: boolean;
}

/**
 * Monochrome flat-2D shocked unicorn bust inspired by shocked_unicorn.mp4:
 * calm curiosity at rest, expanding on hover with perked ears, cheek-pressed paws,
 * bouncing braided mane, and wide gasped "O" expression (reverses smoothly on leave).
 */
export const GsapUnicornPersonaIcon: React.FC<GsapUnicornPersonaIconProps> = ({
  isHovered,
  isSelected,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const hoverTlRef = useRef<gsap.core.Timeline | null>(null);

  const ink = '#111111';
  const white = '#FFFFFF';
  const softHalo = '#EFEFF3';
  const maneLight = '#E4E4E7';
  const maneMid = '#D4D4D8';
  const blushGray = '#D4D4D8';
  const mouthFill = '#27272F';
  const tongueGray = '#71717A';

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(svg);
      gsap.set(q('.cf-un-mouth, .cf-un-eye'), { transformOrigin: '50% 50%', scaleX: 1, scaleY: 1 });
      gsap.set(q('.cf-un-blush'), { opacity: 0.45 });

      hoverTlRef.current = gsap
        .timeline({ paused: true })
        // Phase 1 (0 -> 0.56s): Gasp shock — head lifts back, ears & horn perk, paws rise to cheeks, O-mouth opens
        .to(q('.cf-un-head'), { y: -3.2, rotation: -3.2, svgOrigin: '60 64', duration: 0.52, ease: 'power2.out' }, 0)
        .to(q('.cf-un-ear-l'), { rotation: -10, y: -1.2, svgOrigin: '46 30', duration: 0.48, ease: 'back.out(1.5)' }, 0.02)
        .to(q('.cf-un-ear-r'), { rotation: 10, y: -1.2, svgOrigin: '80 30', duration: 0.48, ease: 'back.out(1.5)' }, 0.02)
        .to(q('.cf-un-horn'), { y: -1.8, rotation: -4, svgOrigin: '58 20', duration: 0.48, ease: 'back.out(1.4)' }, 0.04)
        .to(q('.cf-un-bangs'), { y: -1, rotation: -2, svgOrigin: '58 28', duration: 0.48, ease: 'power2.out' }, 0.04)
        .to(q('.cf-un-mane'), { x: 2, y: -2, rotation: 5.5, svgOrigin: '78 44', duration: 0.54, ease: 'power2.out' }, 0.04)
        .to(q('.cf-un-paw-l'), { y: -4.4, rotation: 6, svgOrigin: '43 78', duration: 0.5, ease: 'back.out(1.4)' }, 0.04)
        .to(q('.cf-un-paw-r'), { y: -4.4, rotation: -6, svgOrigin: '73 78', duration: 0.5, ease: 'back.out(1.4)' }, 0.04)
        .to(q('.cf-un-eye'), { scaleX: 1.12, scaleY: 1.16, duration: 0.44, ease: 'power2.out' }, 0.04)
        .to(q('.cf-un-blush'), { opacity: 0.9, duration: 0.44, ease: 'power2.out' }, 0.06)
        .to(q('.cf-un-mouth'), { scaleX: 2.15, scaleY: 2.75, duration: 0.5, ease: 'back.out(1.7)' }, 0.06)
        // Phase 2 (0.58 -> 1.10s): Cute double-take wonder tilt & mane bounce
        .to(q('.cf-un-head'), { y: -2.4, rotation: 2.6, duration: 0.48, ease: 'sine.inOut' }, 0.58)
        .to(q('.cf-un-mane'), { x: 0.5, y: -1, rotation: -2.5, duration: 0.48, ease: 'sine.inOut' }, 0.6)
        .to(q('.cf-un-paw-l'), { y: -5.2, rotation: 4, duration: 0.44, ease: 'sine.inOut' }, 0.58)
        .to(q('.cf-un-paw-r'), { y: -5.2, rotation: -4, duration: 0.44, ease: 'sine.inOut' }, 0.58)
        // Phase 3 (1.12 -> 1.56s): Seamless settled shocked pose
        .to(q('.cf-un-head'), { y: -2.6, rotation: -1.4, duration: 0.42, ease: 'sine.out' }, 1.12)
        .to(q('.cf-un-mane'), { x: 1.2, y: -1.4, rotation: 2.5, duration: 0.42, ease: 'sine.out' }, 1.12)
        .to(q('.cf-un-paw-l'), { y: -4.2, rotation: 5, duration: 0.42, ease: 'sine.out' }, 1.12)
        .to(q('.cf-un-paw-r'), { y: -4.2, rotation: -5, duration: 0.42, ease: 'sine.out' }, 1.12)
        .to(q('.cf-un-mouth'), { scaleX: 2.05, scaleY: 2.6, duration: 0.4, ease: 'sine.out' }, 1.12);
    }, svg);

    return () => {
      hoverTlRef.current?.kill();
      hoverTlRef.current = null;
      ctx.revert();
    };
  }, []);

  useLayoutEffect(() => {
    const tl = hoverTlRef.current;
    if (!tl) return;
    if (isHovered || isSelected) {
      if (tl.progress() < 0.99) tl.timeScale(1).play();
    } else if (tl.progress() > 0) {
      tl.timeScale(1.8).reverse();
    }
  }, [isHovered, isSelected]);

  return (
    <svg
      ref={svgRef}
      viewBox="12 -5 100 107"
      shapeRendering="geometricPrecision"
      className="h-full w-auto max-w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Whisper-soft Monochrome Circular Backdrop */}
      <circle cx="62" cy="54" r="35" fill={softHalo} />

      {/* Shoulder & Scarf Base */}
      <path d="M36 91 C44 82, 80 82, 88 91 L90 98 H34 Z" fill={softHalo} stroke={ink} strokeWidth="1.25" />
      <path d="M44 83 C54 88, 70 88, 80 83" stroke={maneMid} strokeWidth="1.8" />

      {/* Cascading Braided Right Mane + Bottom Curl */}
      <g className="cf-un-mane">
        <path
          d="M76 34 C87 34, 92 43, 86 52 C92 58, 92 69, 85 75 C89 81, 86 88, 79 88 C74 88, 71 83, 74 78 L75 36 Z"
          fill={maneMid}
          stroke={ink}
          strokeWidth="1.35"
        />
        <path d="M79 44 Q86 48 82 54 M78 58 Q86 62 82 68" stroke={ink} strokeWidth="1.15" />
        <path
          d="M83 80 C83 77.5, 79 77, 78.5 79.5 C78 82, 81.5 83, 83 81"
          stroke={ink}
          strokeWidth="1.15"
        />
      </g>

      {/* Upper Chibi Unicorn Head Group */}
      <g className="cf-un-head">
        {/* Perked Rounded Ears */}
        <g className="cf-un-ear-l">
          <path d="M40 35 C34 21, 36 14, 46 21 C48 23, 49 28, 47 33 Z" fill={white} stroke={ink} strokeWidth="1.35" />
          <path d="M41 31 C38 24, 39 19.5, 44 23" fill={maneLight} stroke={ink} strokeWidth="1" />
        </g>
        <g className="cf-un-ear-r">
          <path d="M74 30 C76 17, 83 12, 88 21 C89.5 25, 86 31, 81 35 Z" fill={white} stroke={ink} strokeWidth="1.35" />
          <path d="M77 29 C79 22, 82 18.5, 84 23" fill={maneLight} stroke={ink} strokeWidth="1" />
        </g>

        {/* Faceted Monochrome Spiral Horn */}
        <g className="cf-un-horn">
          <path d="M55 21 L58 4 L66 21 Z" fill={maneLight} stroke={ink} strokeWidth="1.3" />
          <path d="M56.5 15 L63.5 13 M57.3 10.5 L61.8 9.2" stroke={ink} strokeWidth="1.1" />
        </g>

        {/* Plump Rounded Unicorn Face & Snout */}
        <path
          d="M40 42 C41 25, 77 24, 81 42 C83.5 55, 85 67, 77 77 C69 85, 49 85, 41 77 C34 68, 38 55, 40 42 Z"
          fill={white}
          stroke={ink}
          strokeWidth="1.4"
        />

        {/* Swept Layered Forelock Bangs */}
        <g className="cf-un-bangs">
          <path
            d="M43 32 C46 19, 69 17, 78 27 C84 33, 83 41, 77 42 C72 38, 63 36, 54 37 C48 37.5, 44 35, 43 32 Z"
            fill={maneMid}
            stroke={ink}
            strokeWidth="1.3"
          />
          <path d="M49 29 C56 26, 67 27, 75 33 M52 33 C59 31, 68 32, 74 37" stroke={ink} strokeWidth="1.1" />
        </g>

        {/* Tall Pill Eyes + Tiny Glint (anchored at local origin so scale stays centered) */}
        <g transform="translate(58.5 49)">
          <g className="cf-un-eye">
            <ellipse cx="-9" cy="0" rx="2.4" ry="4.2" fill={ink} />
            <circle cx="-9.7" cy="-1.6" r="0.8" fill={white} />
            <ellipse cx="9" cy="0" rx="2.4" ry="4.2" fill={ink} />
            <circle cx="8.3" cy="-1.6" r="0.8" fill={white} />
          </g>
        </g>

        {/* Monochrome Cheek Blush Ovals */}
        <ellipse className="cf-un-blush" cx="44" cy="57" rx="4.2" ry="2.2" fill={blushGray} />
        <ellipse className="cf-un-blush" cx="73" cy="57" rx="4.2" ry="2.2" fill={blushGray} />

        {/* Tiny Nostrils */}
        <path d="M55.5 58.2 Q56 57.4 56.8 58.2 M61.2 58.2 Q62 57.4 62.5 58.2" stroke={ink} strokeWidth="1.15" />

        {/* Expressive Gasping "O" Mouth (centered at (0,0) inside translate so scaleX/scaleY never drift) */}
        <g transform="translate(59 67)">
          <g className="cf-un-mouth">
            <ellipse cx="0" cy="0" rx="2.3" ry="1.8" fill={mouthFill} stroke={ink} strokeWidth="0.95" />
            <ellipse cx="0" cy="0.7" rx="1.1" ry="0.6" fill={tongueGray} />
          </g>
        </g>
      </g>

      {/* Two Chubby Front Hooves / Paws Pressed Up to Cheeks */}
      <g className="cf-un-paw-l">
        <path
          d="M36 91 C34.5 78, 36.5 67, 43.5 67 C50.5 67, 51.5 78, 50.5 91 Z"
          fill={white}
          stroke={ink}
          strokeWidth="1.35"
        />
        <path d="M39.5 76 C42 75, 45 75, 47.5 76.2" stroke={maneMid} strokeWidth="1.1" />
      </g>
      <g className="cf-un-paw-r">
        <path
          d="M67 91 C66 78, 67 67, 74 67 C81 67, 82.5 78, 80.5 91 Z"
          fill={white}
          stroke={ink}
          strokeWidth="1.35"
        />
        <path d="M70 76 C72.5 75, 75.5 75, 78 76.2" stroke={maneMid} strokeWidth="1.1" />
      </g>
    </svg>
  );
};
