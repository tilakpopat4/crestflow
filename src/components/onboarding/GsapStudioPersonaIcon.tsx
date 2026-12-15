import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(DrawSVGPlugin);
}

interface GsapStudioPersonaIconProps {
  isHovered: boolean;
  isSelected: boolean;
}

const BARS = [
  { x: 102, h: 7, fill: '#27272F' },
  { x: 107.5, h: 5, fill: '#A1A1AA' },
  { x: 113, h: 9, fill: '#27272F' },
  { x: 118.5, h: 6, fill: '#A1A1AA' },
  { x: 124, h: 10, fill: '#27272F' },
  { x: 129.5, h: 8, fill: '#A1A1AA' },
] as const;

const BINARY_CLUSTERS = [
  { x: 25, y: 76, w: [6, 9, 5, 8, 7, 5, 9] },
  { x: 38, y: 76, w: [8, 5, 9, 6, 7, 8, 5] },
  { x: 112, y: 98, w: [7, 5, 8, 6, 9, 5] },
  { x: 124, y: 98, w: [5, 8, 6, 7, 5, 8] },
  { x: 84, y: 31, w: [6, 8, 5, 7, 6] },
] as const;

function buildGearPath(cx: number, cy: number, outerR: number, innerR: number, teeth: number): string {
  const pts: string[] = [];
  for (let i = 0; i < teeth * 2; i += 1) {
    const a1 = (i / (teeth * 2)) * Math.PI * 2;
    const a2 = ((i + 0.65) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a1) * r).toFixed(1)} ${(cy + Math.sin(a1) * r).toFixed(1)}`);
    pts.push(`L${(cx + Math.cos(a2) * r).toFixed(1)} ${(cy + Math.sin(a2) * r).toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

/**
 * Monochrome flat-2D Strategy & Studio workstation scene inspired by the analytics
 * strategist reference: bearded strategist at dual-layer dashboard desk with interlocking gears,
 * animated sparkline, bar chart, donut ring, and sliding progress track.
 */
export const GsapStudioPersonaIcon: React.FC<GsapStudioPersonaIconProps> = ({
  isHovered,
  isSelected,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const hoverTlRef = useRef<gsap.core.Timeline | null>(null);

  const ink = '#111111';
  const white = '#FFFFFF';
  const blob = '#EFEFF3';
  const midGray = '#D4D4D8';
  const slate = '#27272F';
  const mutedInk = '#71717A';

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(svg);
      gsap.set(q('.cf-st2-bar'), { scaleY: 0.42, svgOrigin: '0 47' });
      gsap.set(q('.cf-st2-prog-fill'), { scaleX: 0.42, svgOrigin: '101 62' });
      gsap.set(q('.cf-st2-spark'), { drawSVG: '35%' });
      gsap.set(q('.cf-st2-donut'), { drawSVG: '28%' });

      hoverTlRef.current = gsap
        .timeline({ paused: true })
        // Phase 1 (0 -> 0.65s): Strategist leans/nods, gears engage, charts & progress kick off
        .to(q('.cf-st2-head'), { rotation: -5.5, y: -1, svgOrigin: '64 62', duration: 0.5, ease: 'power2.inOut' }, 0)
        .to(q('.cf-st2-torso'), { rotation: 2.2, svgOrigin: '60 90', duration: 0.5, ease: 'power2.inOut' }, 0)
        .to(q('.cf-st2-plant'), { rotation: 4, svgOrigin: '107 112', duration: 0.54, ease: 'sine.inOut' }, 0.04)
        .to(q('.cf-st2-gear-cw'), { rotation: 62, transformOrigin: '50% 50%', duration: 1.45, ease: 'power2.inOut' }, 0)
        .to(q('.cf-st2-gear-ccw'), { rotation: -74, transformOrigin: '50% 50%', duration: 1.45, ease: 'power2.inOut' }, 0)
        .to(q('.cf-st2-card-top'), { y: -2.2, duration: 0.56, ease: 'power2.out' }, 0.06)
        .to(q('.cf-st2-spark'), { drawSVG: '100%', duration: 0.85, ease: 'power2.inOut' }, 0.08)
        .to(q('.cf-st2-donut'), { drawSVG: '84%', duration: 0.82, ease: 'power2.inOut' }, 0.1)
        // Phase 2 (0.20 -> 1.18s): Bars spring up, progress bar & pointer glide across cleanly
        .to(q('.cf-st2-bar'), { scaleY: 1.15, stagger: 0.06, duration: 0.44, ease: 'back.out(1.4)' }, 0.16)
        .to(q('.cf-st2-prog-fill'), { scaleX: 0.94, duration: 0.88, ease: 'power2.inOut' }, 0.18)
        .to(q('.cf-st2-prog-pin'), { x: 15.5, duration: 0.88, ease: 'power2.inOut' }, 0.18)
        // Phase 3 (0.76 -> 1.56s): Seamless settle of bars, strategist & foliage
        .to(q('.cf-st2-bar'), { scaleY: 1, stagger: 0.04, duration: 0.42, ease: 'sine.out' }, 0.72)
        .to(q('.cf-st2-head'), { rotation: -2.2, y: -0.4, duration: 0.54, ease: 'sine.out' }, 0.96)
        .to(q('.cf-st2-plant'), { rotation: 1.2, duration: 0.54, ease: 'sine.out' }, 0.98);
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
      viewBox="8 2 148 130"
      shapeRendering="geometricPrecision"
      className="h-full w-auto max-w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Organic Monochrome Soft Halo Blob */}
      <path
        d="M42 22 C66 10, 114 14, 134 36 C148 52, 146 92, 124 110 C102 126, 48 128, 28 108 C10 90, 18 34, 42 22 Z"
        fill={blob}
      />

      {/* Subtle Monochrome Code/Metric Columns */}
      {BINARY_CLUSTERS.map((col, ci) =>
        col.w.map((w, ri) => (
          <line
            key={`bc-${ci}-${ri}`}
            x1={col.x}
            y1={col.y + ri * 3.4}
            x2={col.x + w}
            y2={col.y + ri * 3.4}
            stroke={midGray}
            strokeWidth="1.4"
          />
        )),
      )}

      {/* Interlocking Outline Gears */}
      <path className="cf-st2-gear-cw" d={buildGearPath(112, 18, 6.2, 4.6, 8)} fill={white} stroke={mutedInk} strokeWidth="0.95" />
      <circle cx="112" cy="18" r="2.2" fill={blob} stroke={mutedInk} strokeWidth="0.85" />
      <path className="cf-st2-gear-ccw" d={buildGearPath(123, 19.5, 4.8, 3.5, 7)} fill={white} stroke={mutedInk} strokeWidth="0.95" />

      <path className="cf-st2-gear-cw" d={buildGearPath(31, 108, 7.2, 5.4, 9)} stroke={mutedInk} strokeWidth="0.95" />
      <circle cx="31" cy="108" r="2.6" stroke={mutedInk} strokeWidth="0.85" />
      <path className="cf-st2-gear-ccw" d={buildGearPath(44, 111.5, 5.2, 3.8, 8)} stroke={mutedInk} strokeWidth="0.95" />

      <path className="cf-st2-gear-cw" d={buildGearPath(121, 82, 5.6, 4.1, 8)} stroke={mutedInk} strokeWidth="0.95" />
      <path className="cf-st2-gear-ccw" d={buildGearPath(131.5, 84.5, 4.4, 3.2, 7)} stroke={mutedInk} strokeWidth="0.95" />

      {/* Circuit Connector Lines linking Monitor to Floating Windows */}
      <path d="M56 54 H78 V68 M78 24 H89 V68 M96 36 H92 V68" stroke={mutedInk} strokeWidth="0.85" />

      {/* Floor Shadow Line */}
      <line x1="22" y1="123" x2="140" y2="123" stroke={mutedInk} strokeWidth="1" />

      {/* Top-Left Line Chart Window */}
      <g className="cf-st2-card-top">
        <rect x="33" y="14" width="46" height="20" rx="2.5" fill={white} stroke={ink} strokeWidth="1.05" />
        <path d="M33.5 16.5 C33.5 15, 34.5 14.5, 36 14.5 H76 C77.5 14.5, 78.5 15, 78.5 16.5 V18.5 H33.5 Z" fill={slate} />
        {[21.5, 24.5, 27.5, 30.5].map((ly) => (
          <line key={ly} x1="36" y1={ly} x2="75" y2={ly} stroke={blob} strokeWidth="0.9" />
        ))}
        <path className="cf-st2-spark" d="M37 29 L41 25 L44 27 L48 21 L52 24 L56 20 L60 28 L65 23 L72 25" stroke={ink} strokeWidth="1.2" />
      </g>

      {/* Mid-Left Donut Card */}
      <g>
        <rect x="26" y="42" width="31" height="23" rx="2.5" fill={white} stroke={ink} strokeWidth="1.05" />
        <path d="M26.5 44.5 C26.5 43, 27.5 42.5, 29 42.5 H54 C55.5 42.5, 56.5 43, 56.5 44.5 V46.5 H26.5 Z" fill={slate} />
        <circle cx="35.5" cy="55.5" r="5" stroke={blob} strokeWidth="2.2" />
        <path className="cf-st2-donut" d="M35.5 50.5 A5 5 0 1 1 30.5 55.5" stroke={slate} strokeWidth="2.2" />
        <line x1="44" y1="53" x2="53" y2="53" stroke={mutedInk} strokeWidth="1.2" />
        <line x1="44" y1="56.5" x2="51" y2="56.5" stroke={midGray} strokeWidth="1.2" />
      </g>

      {/* Top-Right Bar Chart Window */}
      <g className="cf-st2-card-top">
        <rect x="96" y="22" width="42" height="28" rx="2.5" fill={white} stroke={ink} strokeWidth="1.05" />
        <path d="M96.5 24.5 C96.5 23, 97.5 22.5, 99 22.5 H135 C136.5 22.5, 137.5 23, 137.5 24.5 V26.8 H96.5 Z" fill={slate} />
        {[31, 35, 39, 43].map((ly) => (
          <line key={ly} x1="101" y1={ly} x2="134" y2={ly} stroke={blob} strokeWidth="1.2" />
        ))}
        {BARS.map((b, i) => (
          <rect key={i} className="cf-st2-bar" x={b.x} y={47 - b.h} width="3.5" height={b.h} rx="0.6" fill={b.fill} />
        ))}
      </g>

      {/* Mid-Right Progress Capsule Card + Pin */}
      <g>
        <rect x="96" y="55.5" width="41" height="12.5" rx="2.5" fill={white} stroke={ink} strokeWidth="1.05" />
        <rect x="101" y="59.5" width="29" height="4.8" rx="1" fill={blob} stroke={mutedInk} strokeWidth="0.9" />
        <rect className="cf-st2-prog-fill" x="101" y="59.5" width="29" height="4.8" rx="1" fill={slate} />
        <path className="cf-st2-prog-pin" d="M111.5 54 L115 54 L113.2 58.2 Z" fill={ink} />
      </g>

      {/* Potted Studio Plant under Right Desk */}
      <g className="cf-st2-plant">
        <path d="M107 112 V88 M107 104 L100 96 M107 98 L114 91 M107 93 L102 84" stroke={slate} strokeWidth="1.15" />
        <ellipse cx="99.5" cy="94" rx="2.2" ry="4.5" transform="rotate(-32 99.5 94)" fill={midGray} stroke={ink} strokeWidth="0.85" />
        <ellipse cx="114.5" cy="90" rx="2.2" ry="4.2" transform="rotate(28 114.5 90)" fill={midGray} stroke={ink} strokeWidth="0.85" />
        <ellipse cx="107" cy="84.5" rx="2" ry="4" fill={midGray} stroke={ink} strokeWidth="0.85" />
      </g>
      <path d="M102 111 H112 L110.5 123 H103.5 Z" fill={slate} stroke={ink} strokeWidth="1" />

      {/* Ergonomic Swivel Chair & Strategist Seated */}
      <path d="M51 99 H55 V119 M45 121 L53 118 L61 121" stroke={ink} strokeWidth="1.35" />
      <circle cx="45" cy="122" r="1.2" fill={ink} />
      <circle cx="53" cy="122" r="1.2" fill={ink} />
      <circle cx="61" cy="122" r="1.2" fill={ink} />
      <rect x="44" y="69" width="7.5" height="23" rx="2" fill={midGray} stroke={ink} strokeWidth="1.05" />
      <rect x="46" y="92" width="19" height="5.5" rx="2" fill={midGray} stroke={ink} strokeWidth="1.05" />

      {/* Dark Trousers & White Sneakers */}
      <path d="M51 87 H68 C73 87, 76 92, 76 100 L77 120 H71 L68 100 H55 C50 98, 49 93, 51 87 Z" fill={ink} />
      <path d="M70 120 H80 C81.5 120, 82 123, 79 123 H70 Z" fill={white} stroke={ink} strokeWidth="1" />
      <path d="M62 120 H71 C72 120, 72.5 123, 70 123 H62 Z" fill={white} stroke={ink} strokeWidth="1" />

      {/* Shirt Torso, Monochrome Tie & Typing Arms */}
      <g className="cf-st2-torso">
        <path d="M51 87 C49 76, 53 66, 61 65 C66 65, 69 70, 71 78 L66 88 Z" fill={white} stroke={ink} strokeWidth="1.15" />
        <path d="M64 67 L70 78 L68 85 L64 78 Z" fill={slate} />
        <path d="M59 73 L63 83 L78 83 L78 86 L60 86 L55 77" fill={white} stroke={ink} strokeWidth="1.1" />

        {/* Bearded Strategist Head & Round Glasses */}
        <g className="cf-st2-head">
          <path
            d="M59 54 C59 48, 68 48, 68 54 C69 59, 67 64, 63.5 64 C60 64, 59 59, 59 54 Z"
            fill={white}
            stroke={ink}
            strokeWidth="1.1"
          />
          <path d="M57 57 C57 51, 59.5 47, 65 47 C68 47, 69.5 49, 69 52 C66 50.5, 62.5 51, 61 54 L59 57 Z" fill={ink} />
          <path d="M60.5 57 C61.5 61.5, 64.5 64.5, 67.5 62 C69.2 60.5, 69 58, 68 57 C66.5 58, 63 58, 60.5 57 Z" fill={ink} />
          <circle cx="65.5" cy="54.2" r="2.2" fill={white} stroke={ink} strokeWidth="0.95" />
          <circle cx="66" cy="54.2" r="0.65" fill={ink} />
        </g>
      </g>

      {/* Studio Desk & Desktop Monitor */}
      <rect x="64" y="88" width="4" height="35" fill={white} stroke={ink} strokeWidth="1" />
      <rect x="96" y="88" width="4" height="35" fill={white} stroke={ink} strokeWidth="1" />
      <rect x="59" y="85" width="46" height="4.5" rx="1" fill={midGray} stroke={ink} strokeWidth="1.1" />
      <path d="M84 85 L86 80 H90 L92 85 Z" fill={white} stroke={ink} strokeWidth="1" />
      <path d="M77 67 L94 69 L92 81 L75 79 Z" fill={slate} stroke={ink} strokeWidth="1.1" />
    </svg>
  );
};
