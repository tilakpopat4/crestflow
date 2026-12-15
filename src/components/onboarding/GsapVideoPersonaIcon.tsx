import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(DrawSVGPlugin);
}

interface GsapVideoPersonaIconProps {
  isHovered: boolean;
  isSelected: boolean;
}

const MOUTH_REST = 'M 75.5 45.2 Q 80 47.4 84.5 45.2';
const MOUTH_SMILE = 'M 74.2 44.6 Q 80 49.4 85.8 44.6';

/**
 * Crisp symmetrical flat-2D Video & Motion illustration aligned with Code & Digital's centered
 * bust + foreground laptop proportions: clean laptop desk at rest (00:00), then pencil swoops
 * in drawing swirling motion trails and Video & Motion doodles on hover.
 */
export const GsapVideoPersonaIcon: React.FC<GsapVideoPersonaIconProps> = ({
  isHovered,
  isSelected,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const hoverTlRef = useRef<gsap.core.Timeline | null>(null);

  const ink = '#111111';
  const white = '#FFFFFF';
  const paper = '#F7F7F8';
  const slate = '#3F3F46';
  const deckGray = '#E4E4E7';
  const softGray = '#D4D4D8';
  const halo = '#EFEFF3';
  const mutedInk = '#71717A';

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(svg);
      gsap.set(q('.cf-vm3-swirl, .cf-vm3-trail'), { drawSVG: '0%' });
      gsap.set(q('.cf-vm3-doodle'), { opacity: 0, scale: 0.35, transformOrigin: '50% 50%' });
      gsap.set(q('.cf-vm3-pencil'), { opacity: 0, x: -12, y: -10, rotation: -18, svgOrigin: '36 22' });

      hoverTlRef.current = gsap
        .timeline({ paused: true })
        // Phase 1 (0 -> 0.50s): Creator leans gently & smiles, pencil swoops in, trails draw on
        .to(q('.cf-vm3-torso'), { y: 1, duration: 0.48, ease: 'power2.inOut' }, 0)
        .to(q('.cf-vm3-head'), { rotation: -3.5, y: 1.4, svgOrigin: '80 50', duration: 0.48, ease: 'power2.inOut' }, 0.02)
        .to(q('.cf-vm3-brows'), { y: -1.4, duration: 0.4, ease: 'power2.out' }, 0.06)
        .to(q('.cf-vm3-mouth'), { attr: { d: MOUTH_SMILE }, duration: 0.44, ease: 'power2.out' }, 0.08)
        .to(q('.cf-vm3-pencil'), { opacity: 1, x: 2, y: 3, rotation: 8, duration: 0.46, ease: 'power2.out' }, 0.06)
        .to(q('.cf-vm3-trail'), { drawSVG: '100%', stagger: 0.08, duration: 0.52, ease: 'power2.out' }, 0.1)
        // Phase 2 (0.24 -> 1.18s): Swirling motion paths unspool + doodles pop out on left & right flanks
        .to(q('.cf-vm3-swirl'), { drawSVG: '100%', stagger: 0.1, duration: 0.72, ease: 'power2.inOut' }, 0.24)
        .to(
          q('.cf-vm3-doodle'),
          { opacity: 1, scale: 1, stagger: 0.09, duration: 0.46, ease: 'back.out(1.6)' },
          0.38,
        )
        .to(q('.cf-vm3-pencil'), { x: 8, y: -3, rotation: -6, duration: 0.52, ease: 'sine.inOut' }, 0.54)
        // Phase 3 (1.08 -> 1.66s): Seamless finish settle
        .to(q('.cf-vm3-pencil'), { x: 3, y: 0, rotation: 0, duration: 0.56, ease: 'sine.out' }, 1.08)
        .to(q('.cf-vm3-head'), { rotation: -1.5, y: 0.7, duration: 0.54, ease: 'sine.out' }, 1.1);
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
      viewBox="0 -2 160 122"
      shapeRendering="geometricPrecision"
      className="h-full w-auto max-w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Whisper-soft Centered Halo matching the 5-card visual rhythm */}
      <circle cx="80" cy="54" r="36" fill={halo} />

      {/* Centered Creator Bust (mirrors Code & Digital symmetry with razor-sharp strokes) */}
      <g className="cf-vm3-torso">
        {/* Clean Crew-Neck Slate Tee & Symmetric Shoulders */}
        <path
          d="M52 78 C53 64, 62 56, 72 55 H88 C98 56, 107 64, 108 78 L112 104 H48 Z"
          fill={slate}
          stroke={ink}
          strokeWidth="1.5"
        />
        <path d="M71 55 Q80 62 89 55" stroke={white} strokeWidth="1.2" opacity="0.65" />
        {/* Neck */}
        <rect x="74.5" y="48" width="11" height="9" rx="3" fill={paper} stroke={ink} strokeWidth="1.4" />
        {/* Hands gripping laptop edges cleanly */}
        <path d="M46 86 C42 86, 41 94, 46 95" fill={paper} stroke={ink} strokeWidth="1.45" />
        <path d="M114 86 C118 86, 119 94, 114 95" fill={paper} stroke={ink} strokeWidth="1.45" />

        {/* Large Sharp 4K Head, Swept Hair & Round Glasses */}
        <g className="cf-vm3-head">
          <ellipse cx="67.5" cy="36.5" rx="2.6" ry="4" fill={paper} stroke={ink} strokeWidth="1.4" />
          <ellipse cx="92.5" cy="36.5" rx="2.6" ry="4" fill={paper} stroke={ink} strokeWidth="1.4" />
          <path
            d="M68 28 C68 17, 92 17, 92 28 C92 41, 87 50, 80 50 C73 50, 68 41, 68 28 Z"
            fill={paper}
            stroke={ink}
            strokeWidth="1.55"
          />
          {/* Crisp Swept Monochrome Hair */}
          <path
            d="M66 32 C64 21, 70 14, 81 14 C91 14, 95 20, 93 29 C89 23.5, 83 22, 76 24 C71.5 25.5, 68.5 28.5, 66 32 Z"
            fill={ink}
          />
          {/* Large High-Contrast Round Glasses */}
          <circle cx="74" cy="35.5" r="5" fill={white} stroke={ink} strokeWidth="1.5" />
          <circle cx="86" cy="35.5" r="5" fill={white} stroke={ink} strokeWidth="1.5" />
          <path d="M79 35.2 H81" stroke={ink} strokeWidth="1.5" />
          <circle cx="74.2" cy="35.8" r="1.25" fill={ink} />
          <circle cx="85.8" cy="35.8" r="1.25" fill={ink} />
          <g className="cf-vm3-brows">
            <path d="M71 29.2 Q74 28 77 29.2 M83 29.2 Q86 28 89 29.2" stroke={ink} strokeWidth="1.3" />
          </g>
          <path className="cf-vm3-mouth" d={MOUTH_REST} stroke={ink} strokeWidth="1.45" />
        </g>
      </g>

      {/* Clean Studio Desk Line + Storyboard Sheets on Right */}
      <line x1="16" y1="112" x2="144" y2="112" stroke={ink} strokeWidth="2.2" />
      <path d="M120 105 L134 103 L139 111 H122 Z" fill={white} stroke={ink} strokeWidth="1.2" />
      <line x1="125" y1="107.5" x2="133" y2="107" stroke={mutedInk} strokeWidth="1.1" />

      {/* Centered Sleek Open Laptop Lid + Shadow Rim + Keyboard Base */}
      <rect x="44" y="106" width="72" height="5.5" rx="2" fill={deckGray} stroke={ink} strokeWidth="1.4" />
      <rect x="49.5" y="71.5" width="63" height="36" rx="4" fill={ink} />
      <rect x="47.5" y="69.5" width="63" height="36" rx="4" fill={white} stroke={ink} strokeWidth="1.65" />
      {/* Sharp Centered Video Play Badge & Scrubber Strip on Lid */}
      <rect x="68" y="77" width="22" height="15" rx="3" fill={paper} stroke={ink} strokeWidth="1.4" />
      <path d="M76 80.5 L83.5 84.5 L76 88.5 Z" fill={ink} />
      <line x1="62" y1="97" x2="96" y2="97" stroke={softGray} strokeWidth="1.6" />
      <line x1="62" y1="97" x2="80" y2="97" stroke={ink} strokeWidth="1.8" />
      <circle cx="80" cy="97" r="1.8" fill={ink} />

      {/* Motion Trails & Emerging Swirl Ribbons (flanking centered creator symmetrically) */}
      <path className="cf-vm3-trail" d="M18 46 Q30 28 48 16" stroke={softGray} strokeWidth="1.4" strokeDasharray="3 3" />
      <path className="cf-vm3-trail" d="M132 54 Q142 38 134 22" stroke={mutedInk} strokeWidth="1.2" strokeDasharray="2.5 3" />

      <path
        className="cf-vm3-swirl"
        d="M46 72 C34 62, 16 56, 16 42 C16 28, 32 22, 46 28 C54 32, 52 44, 42 46"
        stroke={ink}
        strokeWidth="1.4"
      />
      <path
        className="cf-vm3-swirl"
        d="M112 72 C126 62, 140 54, 138 38 C136 25, 122 21, 110 28"
        stroke={mutedInk}
        strokeWidth="1.25"
      />

      {/* Crisp Floating Motion Doodles Flanking the Centered Creator */}
      <g className="cf-vm3-doodle">
        <circle cx="48" cy="20" r="4.5" fill={white} stroke={ink} strokeWidth="1.35" />
        <path d="M46 24.5 H50 M46.8 26.5 H49.2" stroke={ink} strokeWidth="1.25" />
        <path d="M48 12.5 V10.5 M54 15 L55.5 13.5 M55 20 H57 M42 15 L40.5 13.5" stroke={slate} strokeWidth="1.2" />
      </g>

      <g className="cf-vm3-doodle">
        <path d="M35 45 L40 40.5 L44.5 45.5 L39.5 50 Z" fill={slate} stroke={ink} strokeWidth="1.25" />
        <circle cx="39.8" cy="45.2" r="1.3" fill={white} />
      </g>

      <g className="cf-vm3-doodle">
        <rect x="114" y="34" width="13" height="9.5" rx="2" transform="rotate(10 120 38.5)" fill={paper} stroke={ink} strokeWidth="1.3" />
        <path d="M119 36 L124 38.5 L119 41 Z" fill={ink} />
      </g>

      <g className="cf-vm3-doodle">
        <path d="M16 48 L22 44.5 L28 48 V55 L22 58.5 L16 55 Z" fill={white} stroke={ink} strokeWidth="1.25" />
        <path d="M16 48 L22 51.5 L28 48 M22 51.5 V58.5" stroke={ink} strokeWidth="1.15" />
      </g>

      <g className="cf-vm3-doodle">
        <circle cx="118" cy="54" r="3.2" fill={white} stroke={ink} strokeWidth="1.25" />
        <path d="M118 52 V56 M116 54 H120" stroke={ink} strokeWidth="1.15" />
      </g>

      {/* Swooping Monochrome Sketching Pencil */}
      <g className="cf-vm3-pencil">
        <path d="M34 15 L38.5 18 L29 29 L24.5 26 Z" fill={white} stroke={ink} strokeWidth="1.35" />
        <path d="M34 15 L37 12 C38.5 11.2, 40.8 12.6, 39.8 14.4 L38.5 18 Z" fill={slate} stroke={ink} strokeWidth="1.25" />
        <path d="M32.5 16.6 L37 19.6" stroke={ink} strokeWidth="1.1" />
        <path d="M24.5 26 L29 29 L23.5 31 Z" fill={ink} stroke={ink} strokeWidth="1.1" />
      </g>
    </svg>
  );
};
