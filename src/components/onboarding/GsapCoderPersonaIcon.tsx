import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(DrawSVGPlugin);
}

interface GsapCoderPersonaIconProps {
  isHovered: boolean;
  isSelected: boolean;
}

const LEFT_CODE_ROWS = [
  { y: 26, r1: 11, g1: 23, r2: 6 },
  { y: 31, r1: 7, g1: 17, r2: 11 },
  { y: 36, r1: 13, g1: 27, r2: 8 },
  { y: 41, r1: 9, g1: 20, r2: 9 },
  { y: 46, r1: 12, g1: 24, r2: 6 },
  { y: 51, r1: 8, g1: 19, r2: 10 },
] as const;

const RIGHT_CODE_ROWS = [
  { y: 26, r1: 10, g1: 22, r2: 8 },
  { y: 31, r1: 13, g1: 26, r2: 6 },
  { y: 36, r1: 8, g1: 18, r2: 10 },
  { y: 41, r1: 12, g1: 24, r2: 7 },
  { y: 46, r1: 7, g1: 19, r2: 11 },
  { y: 51, r1: 11, g1: 23, r2: 7 },
] as const;

/**
 * Editorial flat-2D Developer illustration inspired by smooth Manim/Lottie motion:
 * sleek glasses, sculpted hair, crisp shirt & tie, animated red telemetry code streams,
 * and foreground hands typing above a minimal keyboard strip.
 */
export const GsapCoderPersonaIcon: React.FC<GsapCoderPersonaIconProps> = ({
  isHovered,
  isSelected,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const hoverTlRef = useRef<gsap.core.Timeline | null>(null);

  const ink = '#111111';
  const skin = '#B4B7BE';
  const shirt = '#FFFFFF';
  const tieFill = '#111111';
  const glassFill = '#FFFFFF';
  const mutedLine = '#A1A1AA';
  const accent = '#3F3F46';

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(svg);
      gsap.set(q('.cf-cd-code'), { drawSVG: '100%' });

      hoverTlRef.current = gsap
        .timeline({ paused: true, defaults: { overwrite: 'auto' } })
        .fromTo(q('.cf-cd-code'), { drawSVG: '0%' }, { drawSVG: '100%', stagger: 0.025, duration: 0.34, ease: 'expo.out' }, 0)
        .fromTo(q('.cf-cd-bar'), { scaleY: 0.35, svgOrigin: '0 76' }, { scaleY: 1.12, stagger: 0.04, duration: 0.28, ease: 'power3.out' }, 0.04)
        .to(q('.cf-cd-bar'), { scaleY: 1, stagger: 0.03, duration: 0.24, ease: 'power2.out' }, 0.32)
        .to(q('.cf-cd-hand-l'), { y: 2.6, duration: 0.14, ease: 'power2.inOut', yoyo: true, repeat: 1 }, 0.02)
        .to(q('.cf-cd-hand-r'), { y: 2.6, duration: 0.14, ease: 'power2.inOut', yoyo: true, repeat: 1 }, 0.14)
        .to(q('.cf-cd-head'), { y: 1.4, duration: 0.24, ease: 'power2.out' }, 0.04)
        .to(q('.cf-cd-head'), { y: 0, duration: 0.28, ease: 'power2.out' }, 0.28);
    }, svg);

    return () => {
      hoverTlRef.current?.kill();
      hoverTlRef.current = null;
      ctx.revert();
    };
  }, []);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(svg);
      if (isSelected) {
        hoverTlRef.current?.pause(0);
        gsap.fromTo(q('.cf-cd-code'), { drawSVG: '0%' }, { drawSVG: '100%', stagger: 0.02, duration: 0.38, ease: 'expo.out' });
        gsap.to(q('.cf-cd-head'), { y: 1, duration: 0.28, ease: 'power3.out' });
        gsap.to(q('.cf-cd-hand-l, .cf-cd-hand-r'), { y: 1.5, duration: 0.28, ease: 'power3.out' });
      } else {
        gsap.to(q('.cf-cd-head, .cf-cd-hand-l, .cf-cd-hand-r'), { y: 0, duration: 0.2, ease: 'power2.out' });
      }
    }, svg);

    return () => ctx.revert();
  }, [isSelected]);

  useLayoutEffect(() => {
    if (isSelected) return;
    if (isHovered) hoverTlRef.current?.restart();
    else hoverTlRef.current?.pause(0);
  }, [isHovered, isSelected]);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 180 124"
      className="h-full w-auto max-w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Floating left & right Manim-style code stream lines */}
      {LEFT_CODE_ROWS.map((row, i) => (
        <g key={`l-${i}`}>
          <line className="cf-cd-code" x1="16" y1={row.y} x2={16 + row.r1} y2={row.y} stroke={accent} strokeWidth="2.2" />
          <line className="cf-cd-code" x1={16 + row.r1 + 4} y1={row.y} x2={16 + row.g1 + 9} y2={row.y} stroke={mutedLine} strokeWidth="1.9" />
          <line className="cf-cd-code" x1="49" y1={row.y} x2={49 + row.r2} y2={row.y} stroke={accent} strokeWidth="2" />
        </g>
      ))}
      {RIGHT_CODE_ROWS.map((row, i) => (
        <g key={`r-${i}`}>
          <line className="cf-cd-code" x1="126" y1={row.y} x2={126 + row.r1} y2={row.y} stroke={accent} strokeWidth="2.2" />
          <line className="cf-cd-code" x1={126 + row.r1 + 4} y1={row.y} x2={126 + row.g1 + 9} y2={row.y} stroke={mutedLine} strokeWidth="1.9" />
        </g>
      ))}

      {/* Twin crimson mini bar-charts flanking torso */}
      {[
        { x: 41, h: 10 }, { x: 45.5, h: 15 }, { x: 50, h: 11 }, { x: 54.5, h: 6 },
        { x: 125, h: 9 }, { x: 129.5, h: 14 }, { x: 134, h: 10 }, { x: 138.5, h: 5 },
      ].map((b, idx) => (
        <rect key={`b-${idx}`} className="cf-cd-bar" x={b.x} y={76 - b.h} width="3" height={b.h} rx="0.8" fill={accent} />
      ))}

      {/* Shirt torso, structured collar & crisp tie */}
      <path d="M56 116 L59 86 L79 78 L101 78 L121 86 L124 116 Z" fill={shirt} stroke={ink} strokeWidth="1.1" />
      <path d="M81 74 L90 88 L99 74" fill={skin} stroke={ink} strokeWidth="1.1" />
      <path d="M77 74 L84 89 L90 84 L96 89 L103 74 Z" fill={shirt} stroke={ink} strokeWidth="1.1" />
      <path d="M87.5 85 L92.5 85 L94.5 116 L85.5 116 Z" fill={tieFill} />

      {/* Sculpted coder head, ears, hair & signature wide rectangular glasses */}
      <g className="cf-cd-head">
        <ellipse cx="76.5" cy="52.5" rx="2.6" ry="5" fill={skin} stroke={ink} strokeWidth="1.05" />
        <ellipse cx="103.5" cy="52.5" rx="2.6" ry="5" fill={skin} stroke={ink} strokeWidth="1.05" />
        <path
          d="M78 44 C78 34, 102 34, 102 44 L101.5 58 C101.5 67, 96 72, 90 72 C84 72, 78.5 67, 78.5 58 Z"
          fill={skin}
          stroke={ink}
          strokeWidth="1.1"
        />
        <path
          d="M77.5 47 C77 35, 83 31, 90.5 31 C98.5 31, 103 35.5, 102.5 47 C100 41, 95.5 38.5, 89 39 C83 39.5, 79.5 42, 77.5 47 Z"
          fill={ink}
        />
        <path d="M80 46.5 Q84 44.8 87.5 46" stroke={ink} strokeWidth="1.1" />
        <path d="M92.5 46 Q96 44.8 100 46.5" stroke={ink} strokeWidth="1.1" />
        <path d="M78.8 47.5 L88.2 48.2 L87.8 57.5 Q83.5 58.8 79.2 56 Z" fill={glassFill} stroke={ink} strokeWidth="1.25" />
        <path d="M101.2 47.5 L91.8 48.2 L92.2 57.5 Q96.5 58.8 100.8 56 Z" fill={glassFill} stroke={ink} strokeWidth="1.25" />
        <path d="M88.2 49.2 H91.8" stroke={ink} strokeWidth="1.3" />
        <path d="M88.5 62.5 H91.5" stroke={ink} strokeWidth="1" />
      </g>

      {/* Foreground typing hands & minimal key strip */}
      <g className="cf-cd-hand-l">
        <path
          d="M44 117 L48 103 Q55 96 63 102 L72 108 Q76 110 72 114 L63 114 L59 117 Z"
          fill={skin}
          stroke={ink}
          strokeWidth="1.1"
        />
        <path d="M53 105 L51 113 M59 106 L57 114" stroke={ink} strokeWidth="0.95" />
      </g>
      <g className="cf-cd-hand-r">
        <path
          d="M136 117 L132 103 Q125 96 117 102 L108 108 Q104 110 108 114 L117 114 L121 117 Z"
          fill={skin}
          stroke={ink}
          strokeWidth="1.1"
        />
        <path d="M127 105 L129 113 M121 106 L123 114" stroke={ink} strokeWidth="0.95" />
      </g>
      {[36, 48, 60, 72, 84, 96, 108, 120, 132].map((kx) => (
        <line key={kx} x1={kx} y1="119" x2={kx + 8} y2="119" stroke={ink} strokeWidth="1.5" />
      ))}
    </svg>
  );
};
