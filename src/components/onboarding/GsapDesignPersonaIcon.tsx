import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

interface GsapDesignPersonaIconProps {
  isHovered: boolean;
  isSelected: boolean;
}

const CURVE_REST = 'M 100 34 C 108 26, 124 46, 134 38';
const CURVE_MID = 'M 100 34 C 102 48, 128 18, 134 38';
const CURVE_PULL = 'M 100 34 C 110 18, 122 48, 134 38';

const MOUTH_REST = 'M 69.5 52 Q 72.4 53.6 75.2 51.8';
const MOUTH_SMILE = 'M 68.0 50.8 Q 72.4 58.2 76.8 50.8';

/**
 * Clean monochrome flat-2D Designer illustration without background clutter (no cursor arrow or stars).
 * Hover plays one seamless 1.8s GSAP sequence across torso, head, mouth, brows,
 * Bezier curve/tangent handle, canvas, tool dock pill, and calf (with hands kept still); pointer leave reverses smoothly.
 */
export const GsapDesignPersonaIcon: React.FC<GsapDesignPersonaIconProps> = ({
  isHovered,
  isSelected,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const hoverTlRef = useRef<gsap.core.Timeline | null>(null);

  const ink = '#111111';
  const paper = '#F7F7F8';
  const white = '#FFFFFF';
  const accentMid = '#3F3F46';
  const tintSoft = '#EFEFF3';
  const hoodie = '#E4E4E7';
  const pants = '#27272F';
  const mutedInk = '#71717A';

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(svg);
      hoverTlRef.current = gsap
        .timeline({ paused: true })
        // Phase 1 (0 -> 0.48s): Torso leans in, head tilts, brows lift, canvas lifts
        .to(q('.cf-ds-torso'), { rotation: 6.5, x: 1.5, y: -1, svgOrigin: '66 89', duration: 0.48, ease: 'power2.inOut' }, 0)
        .to(q('.cf-ds-head'), { rotation: -6.5, x: 1.4, y: -1.6, svgOrigin: '68 54', duration: 0.44, ease: 'power2.inOut' }, 0.02)
        .to(q('.cf-ds-brows'), { y: -1.8, duration: 0.42, ease: 'power2.out' }, 0.06)
        .to(q('.cf-ds-canvas'), { y: -4.2, rotation: 1.5, svgOrigin: '115 36', duration: 0.52, ease: 'power2.out' }, 0.04)
        .to(q('.cf-ds-toolbar'), { y: -3.6, duration: 0.52, ease: 'power2.out' }, 0.06)
        .to(q('.cf-ds-tangent'), { rotation: 22, svgOrigin: '117 36', duration: 0.42, ease: 'sine.inOut' }, 0.04)
        .to(q('.cf-ds-calf'), { rotation: 14, svgOrigin: '88 99', duration: 0.46, ease: 'sine.inOut' }, 0.04)
        // Phase 2 (0.36 -> 1.28s): Bezier S-curve morphs, wide smile opens, pill glides down
        .to(q('.cf-ds-curve'), { attr: { d: CURVE_MID }, duration: 0.34, ease: 'sine.inOut' }, 0.36)
        .to(q('.cf-ds-curve'), { attr: { d: CURVE_PULL }, duration: 0.54, ease: 'power2.out' }, 0.72)
        .to(q('.cf-ds-tangent'), { rotation: -42, svgOrigin: '117 36', duration: 0.80, ease: 'power2.inOut' }, 0.48)
        .to(q('.cf-ds-mouth'), { attr: { d: MOUTH_SMILE }, duration: 0.52, ease: 'power2.out' }, 0.42)
        .to(q('.cf-ds-head'), { rotation: 4.5, x: 0.4, y: -2.8, svgOrigin: '68 54', duration: 0.56, ease: 'sine.inOut' }, 0.48)
        .to(q('.cf-ds-tool-pill'), { y: 38, duration: 0.76, ease: 'power2.inOut' }, 0.28)
        .to(q('.cf-ds-calf'), { rotation: -6, svgOrigin: '88 99', duration: 0.54, ease: 'sine.inOut' }, 0.52)
        // Phase 3 (1.08 -> 1.86s): Seamless proud settle without abrupt stop or looping cut
        .to(q('.cf-ds-tangent'), { rotation: -32, svgOrigin: '117 36', duration: 0.56, ease: 'sine.out' }, 1.30)
        .to(q('.cf-ds-head'), { rotation: -2.8, x: 0.6, y: -1.4, svgOrigin: '68 54', duration: 0.66, ease: 'sine.out' }, 1.08)
        .to(q('.cf-ds-torso'), { rotation: 4.2, x: 1, y: -0.6, svgOrigin: '66 89', duration: 0.68, ease: 'sine.out' }, 1.08)
        .to(q('.cf-ds-tool-pill'), { y: 26, duration: 0.62, ease: 'power2.out' }, 1.08)
        .to(q('.cf-ds-calf'), { rotation: 7.5, svgOrigin: '88 99', duration: 0.64, ease: 'sine.out' }, 1.08);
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
      viewBox="30 10 140 136"
      shapeRendering="geometricPrecision"
      className="h-full w-auto max-w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Whisper-soft monochrome circle halo only (zero arrows, zero stars, zero burst clutter) */}
      <circle cx="88" cy="48" r="29" fill={tintSoft} />

      {/* Top Bezier Canvas Window + hard ink offset shadow */}
      <g className="cf-ds-canvas">
        <rect x="94.5" y="21.5" width="46" height="34" rx="3" fill={ink} />
        <rect x="92" y="19" width="46" height="34" rx="3" fill={white} stroke={ink} strokeWidth="1.3" />
        <path d="M92.6 19.6h44.8v5.5H92.6z" fill={tintSoft} />
        <line x1="92" y1="25.5" x2="138" y2="25.5" stroke={ink} strokeWidth="1.2" />
        <circle cx="129.5" cy="22.5" r="1" fill={mutedInk} />
        <circle cx="132.5" cy="22.5" r="1" fill={mutedInk} />
        <circle cx="135.5" cy="22.5" r="1" fill={ink} />
        <path className="cf-ds-curve" d={CURVE_REST} stroke={ink} strokeWidth="1.4" />
        <circle cx="100" cy="34" r="1.4" fill={ink} />
        <circle cx="134" cy="38" r="1.4" fill={ink} />
        <g className="cf-ds-tangent">
          <line x1="107" y1="28" x2="127" y2="44" stroke={mutedInk} strokeWidth="1.1" />
          <circle cx="107" cy="28" r="1.4" fill={ink} />
          <circle cx="127" cy="44" r="1.4" fill={ink} />
          <circle cx="117" cy="36" r="2.3" fill={white} stroke={ink} strokeWidth="1.2" />
        </g>
      </g>

      {/* Floating Vertical Tool Dock */}
      <g className="cf-ds-toolbar">
        <rect x="147.5" y="34.5" width="16.5" height="54" rx="3.5" fill={ink} />
        <rect x="145" y="32" width="16.5" height="54" rx="3.5" fill={white} stroke={ink} strokeWidth="1.25" />
        <rect className="cf-ds-tool-pill" x="147.2" y="34.5" width="12" height="11" rx="2" fill="#E4E4E7" />
        <path d="M150 42l5.5-5.5 1.8 1.8-5.5 5.5z" fill={paper} stroke={ink} strokeWidth="1" />
        <text x="153.2" y="55.5" textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="700">A</text>
        <path d="M149.5 67.5l6.5-4.5 1.8 2.2-6.5 4.5-2.3.5z" fill={accentMid} stroke={ink} strokeWidth="1" />
        <rect x="150" y="74.5" width="6" height="6" stroke={ink} strokeWidth="1.05" />
        <circle cx="150" cy="74.5" r="1" fill={ink} />
        <circle cx="156" cy="80.5" r="1" fill={ink} />
      </g>

      {/* Bottom Wireframe Browser Window + crisp ink shadow */}
      <rect x="42.5" y="102.5" width="104" height="39" rx="3.5" fill={ink} />
      <rect x="40" y="100" width="104" height="39" rx="3.5" fill={white} stroke={ink} strokeWidth="1.3" />
      <rect x="40.8" y="100.8" width="102.4" height="6.2" rx="2.2" fill={tintSoft} />
      <line x1="40" y1="107" x2="144" y2="107" stroke={ink} strokeWidth="1.2" />
      <circle cx="132" cy="103.8" r="1" fill={mutedInk} />
      <circle cx="135.2" cy="103.8" r="1" fill={mutedInk} />
      <circle cx="138.4" cy="103.8" r="1" fill={ink} />
      <rect x="46" y="112" width="23" height="21" rx="1.5" fill={tintSoft} stroke={ink} strokeWidth="1.1" />
      <path d="M47 132l6.5-8 5 5.5 4-4.5 6 7z" fill="#D4D4D8" stroke={ink} strokeWidth="1" />
      <circle cx="63" cy="117" r="2.2" fill={white} stroke={ink} strokeWidth="1" />
      {[113.5, 118.5, 123.5, 128.5, 133.5].map((ly) => (
        <line key={ly} x1="74" y1={ly} x2="97" y2={ly} stroke={mutedInk} strokeWidth="1.7" />
      ))}
      <rect x="103" y="112" width="29" height="16.5" rx="1.5" fill={tintSoft} stroke={ink} strokeWidth="1.1" />
      <line x1="103" y1="112" x2="132" y2="128.5" stroke={mutedInk} strokeWidth="0.9" />
      <line x1="132" y1="112" x2="103" y2="128.5" stroke={mutedInk} strokeWidth="0.9" />
      <line x1="137.5" y1="107" x2="137.5" y2="138.5" stroke={ink} strokeWidth="1" />

      {/* Natural Curved Back Leg */}
      <path
        d="M55 89 C58 83, 73 79, 86 78 C95 77.5, 102 82, 108 92 L99 95 C94 89, 89 87, 83 89 L70 96 Z"
        fill={pants}
        stroke={ink}
        strokeWidth="1.25"
      />
      <path d="M98 92 L113 89 C118 88, 120 93, 116 96 H99 Z" fill={ink} stroke={ink} strokeWidth="1.2" />
      <path d="M99 96.5 H117" stroke={white} strokeWidth="1.6" />
      <path d="M107 90 L108.5 92 M110 89.5 L111.5 91.5" stroke={white} strokeWidth="0.95" />

      {/* Natural Curved Front Thigh + Smooth Dangling Calf */}
      <path
        d="M53 90 C53 84, 68 85, 81 89 C89 91, 93 95, 92 100 C84 101, 66 101, 56 99 C53 98, 53 94, 53 90 Z"
        fill={pants}
        stroke={ink}
        strokeWidth="1.25"
      />
      <g className="cf-ds-calf">
        <path
          d="M81 95 C88 94, 94 96, 95 103 C96 109, 98 114, 101 119 L91 122 C87 115, 83 108, 79 102 Z"
          fill={pants}
          stroke={ink}
          strokeWidth="1.25"
        />
        <path d="M90 101 Q92.5 103 93.5 106" stroke={mutedInk} strokeWidth="0.95" />
        <path d="M91 118 L107 118 C111 118, 113 123.5, 108 124.5 H90 Z" fill={ink} stroke={ink} strokeWidth="1.2" />
        <path d="M90 124.5 H109" stroke={white} strokeWidth="1.6" />
        <path d="M99 118.5 L100.5 120.5 M102.5 118.5 L104 120.5" stroke={white} strokeWidth="0.95" />
      </g>

      {/* Animated Support Left Arm & Sculpted Hand */}
      <g className="cf-ds-left-arm">
        <path d="M54 69 L41 92 L48 95.5 L60 77" fill={hoodie} stroke={ink} strokeWidth="1.25" />
        <path d="M38 96 C38 92.5, 44 91.5, 48 94.5 L49 99.5 H38 Z" fill={paper} stroke={ink} strokeWidth="1.2" />
      </g>

      {/* Upper Body Group (Torso + Articulated Drawing Arm/Wrist + Head/Brows/Mouth) */}
      <g className="cf-ds-torso">
        <path d="M53 69 C53 60, 66 58, 74 62 L81 89 L53 89 Z" fill={hoodie} stroke={ink} strokeWidth="1.25" />
        <path d="M54 61 C49 58, 47 64, 53 67" fill={hoodie} stroke={ink} strokeWidth="1.2" />
        <rect x="59.5" y="74.5" width="14" height="8.5" rx="2.5" stroke={ink} strokeWidth="1.05" strokeDasharray="2.5 1.8" />
        <path d="M67 63v8M71 63.5v7.5" stroke={ink} strokeWidth="1.15" />

        {/* Articulated Drawing Arm + Wrist/Pencil */}
        <g className="cf-ds-arm">
          <path d="M73 65 L91 64 L100 52 L94 48 L86 58 L73 58" fill={hoodie} stroke={ink} strokeWidth="1.25" />
          <g className="cf-ds-wrist">
            <circle cx="99.5" cy="50" r="3.6" fill={paper} stroke={ink} strokeWidth="1.15" />
            <path d="M96 48.5 L112 41 L114 44.5 L98 52 Z" fill={white} stroke={ink} strokeWidth="1.2" />
            <path d="M102 46l1.8 3.2M106 44.2l1.8 3.2" stroke={ink} strokeWidth="0.9" />
            <path d="M112 41 L116 40.5 L114 44.5 Z" fill={ink} stroke={ink} strokeWidth="1" />
          </g>
        </g>

        {/* Character Head, Hair, Eyes, Expressive Brows & Animated Mouth */}
        <g className="cf-ds-head">
          <ellipse cx="62" cy="52" rx="2.4" ry="3.4" fill={paper} stroke={ink} strokeWidth="1.15" />
          <path d="M62 44 C62 36, 78 36, 78 46 C78 54, 73.5 59.5, 68 59.5 C64.5 59.5, 62 55.5, 62 44 Z" fill={paper} stroke={ink} strokeWidth="1.2" />
          <path
            d="M59 51 C57 40, 62 32, 71 33 C77.5 33.8, 80.5 38.5, 78.5 45 C75 40.5, 70 40, 65.5 43 C63.5 44.5, 62.5 48, 59 51 Z"
            fill={ink}
          />
          <circle cx="69.8" cy="47" r="1.15" fill={ink} />
          <circle cx="74.8" cy="47" r="1.15" fill={ink} />
          <g className="cf-ds-brows">
            <path d="M68.2 44.2 H71 M73.4 44.2 H76.2" stroke={ink} strokeWidth="1.1" />
          </g>
          <path className="cf-ds-mouth" d={MOUTH_REST} stroke={ink} strokeWidth="1.15" />
        </g>
      </g>
    </svg>
  );
};
