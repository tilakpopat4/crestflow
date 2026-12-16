import React, { useState } from 'react';

interface ManimItemMeta {
  id: string;
  label: string;
  className: string;
  depth: number;
}

const ITEMS: readonly ManimItemMeta[] = [
  { id: 'showcase', label: 'Case Studies', className: 'left-[2.5%] top-[14%] w-[21%] max-w-[195px]', depth: 0.95 },
  { id: 'bezier', label: 'Bezier Craft', className: 'left-[4%] bottom-[14%] w-[19%] max-w-[180px]', depth: 1.1 },
  { id: 'golden', label: 'Golden Grid', className: 'right-[3%] top-[14%] w-[19%] max-w-[180px]', depth: 0.85 },
  { id: 'browser', label: 'Live Canvas', className: 'right-[3%] bottom-[16%] w-[21%] max-w-[200px]', depth: 1.05 },
  { id: 'analytics', label: 'Reach Curve', className: 'left-[24%] bottom-[2%] w-[18%] max-w-[175px]', depth: 0.7 },
  { id: 'domain', label: 'Custom Link', className: 'right-[23%] bottom-[3%] w-[18%] max-w-[170px]', depth: 0.8 },
];

export interface PortfolioManimArtProps {
  /** Subtle pointer offset in px [-1..1] for depth parallax. */
  pointerOffset: { x: number; y: number };
}

/**
 * Manim-inspired vector portfolio illustrations along the section borders.
 * Carries a subtle blur + SVG fractalNoise grain that sharpens into crisp focus on hover.
 */
export const PortfolioManimArt: React.FC<PortfolioManimArtProps> = ({ pointerOffset }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const renderSvg = (id: string) => {
    switch (id) {
      case 'showcase':
        return (
          <svg viewBox="0 0 190 156" fill="none" className="w-full h-auto overflow-visible">
            {/* Editorial crop marks */}
            <path className="lt-manim-stroke" d="M10 20 V10 H20 M170 10 H180 V20 M10 136 V146 H20 M170 146 H180 V136" stroke="#71717A" strokeWidth="1.3" strokeLinecap="round" />
            {/* Stacked portfolio card */}
            <rect className="lt-manim-stroke" x="22" y="22" width="112" height="86" rx="9" transform="rotate(-6 22 22)" stroke="#111111" strokeWidth="1.5" strokeOpacity="0.65" />
            <rect className="lt-manim-stroke" x="46" y="30" width="120" height="94" rx="10" transform="rotate(3 46 30)" fill="#FFFFFF" fillOpacity="0.9" stroke="#111111" strokeWidth="1.9" />
            {/* Typography specimen "Aa" + layout bars */}
            <path className="lt-manim-stroke" d="M64 78 L74 52 L84 78 M67 70 H81" stroke="#111111" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path className="lt-manim-stroke" d="M97 74 C97 66, 92 64, 88 67 C85 70, 86 77, 92 78 C95 78, 97 76, 97 74 V78" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
            <rect className="lt-manim-stroke" x="110" y="54" width="40" height="24" rx="4" stroke="#FACC15" strokeWidth="2" />
            <line className="lt-manim-stroke" x1="62" y1="94" x2="148" y2="96" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
            <line className="lt-manim-stroke" x1="62" y1="106" x2="120" y2="108" stroke="#71717A" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );
      case 'bezier':
        return (
          <svg viewBox="0 0 180 130" fill="none" className="w-full h-auto overflow-visible">
            <path className="lt-manim-stroke" d="M22 96 C 48 24, 128 108, 156 30" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
            <line className="lt-manim-stroke" x1="22" y1="96" x2="48" y2="24" stroke="#71717A" strokeWidth="1.3" strokeDasharray="4 4" />
            <line className="lt-manim-stroke" x1="156" y1="30" x2="128" y2="108" stroke="#71717A" strokeWidth="1.3" strokeDasharray="4 4" />
            <rect className="lt-manim-stroke" x="17" y="91" width="10" height="10" rx="2" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
            <rect className="lt-manim-stroke" x="151" y="25" width="10" height="10" rx="2" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
            <circle className="lt-manim-stroke" cx="48" cy="24" r="4.5" fill="#FACC15" stroke="#111111" strokeWidth="1.5" />
            <circle className="lt-manim-stroke" cx="128" cy="108" r="4.5" fill="#FACC15" stroke="#111111" strokeWidth="1.5" />
          </svg>
        );
      case 'golden':
        return (
          <svg viewBox="0 0 180 120" fill="none" className="w-full h-auto overflow-visible">
            <rect className="lt-manim-stroke" x="14" y="14" width="152" height="94" rx="4" stroke="#111111" strokeWidth="1.8" />
            <line className="lt-manim-stroke" x1="108" y1="14" x2="108" y2="108" stroke="#111111" strokeWidth="1.4" />
            <line className="lt-manim-stroke" x1="108" y1="72" x2="166" y2="72" stroke="#111111" strokeWidth="1.4" />
            <line className="lt-manim-stroke" x1="130" y1="72" x2="130" y2="108" stroke="#111111" strokeWidth="1.4" />
            <path className="lt-manim-stroke" d="M14 108 A 94 94 0 0 1 108 14 A 58 58 0 0 1 166 72 A 36 36 0 0 1 130 108 A 22 22 0 0 1 108 86" stroke="#EAB308" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );
      case 'browser':
        return (
          <svg viewBox="0 0 200 138" fill="none" className="w-full h-auto overflow-visible">
            <rect className="lt-manim-stroke" x="10" y="12" width="180" height="114" rx="10" fill="#FFFFFF" fillOpacity="0.86" stroke="#111111" strokeWidth="1.9" />
            <line className="lt-manim-stroke" x1="10" y1="34" x2="190" y2="34" stroke="#111111" strokeWidth="1.4" />
            <circle className="lt-manim-stroke" cx="26" cy="23" r="3" stroke="#111111" strokeWidth="1.4" />
            <circle className="lt-manim-stroke" cx="37" cy="23" r="3" stroke="#111111" strokeWidth="1.4" />
            <circle className="lt-manim-stroke" cx="48" cy="23" r="3" stroke="#111111" strokeWidth="1.4" />
            <rect className="lt-manim-stroke" x="24" y="46" width="152" height="30" rx="5" stroke="#111111" strokeWidth="1.5" />
            <rect className="lt-manim-stroke" x="24" y="84" width="46" height="28" rx="4" stroke="#111111" strokeWidth="1.4" />
            <rect className="lt-manim-stroke" x="77" y="84" width="46" height="28" rx="4" stroke="#FACC15" strokeWidth="1.8" />
            <rect className="lt-manim-stroke" x="130" y="84" width="46" height="28" rx="4" stroke="#111111" strokeWidth="1.4" />
          </svg>
        );
      case 'analytics':
        return (
          <svg viewBox="0 0 180 110" fill="none" className="w-full h-auto overflow-visible">
            <path className="lt-manim-stroke" d="M22 14 V 90 H 164" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
            <path className="lt-manim-stroke" d="M28 82 C 54 78, 72 52, 98 56 C 122 60, 134 28, 158 22" stroke="#111111" strokeWidth="2.3" strokeLinecap="round" />
            <circle className="lt-manim-stroke" cx="98" cy="56" r="4" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
            <circle className="lt-manim-stroke" cx="158" cy="22" r="4.5" fill="#FACC15" stroke="#111111" strokeWidth="1.8" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 180 116" fill="none" className="w-full h-auto overflow-visible">
            {/* Custom portfolio URL pill + pointer cursor + orbit */}
            <ellipse className="lt-manim-stroke" cx="90" cy="58" rx="74" ry="38" transform="rotate(-8 90 58)" stroke="#71717A" strokeWidth="1.2" strokeDasharray="4 4" />
            <rect className="lt-manim-stroke" x="26" y="40" width="128" height="36" rx="18" fill="#FFFFFF" fillOpacity="0.92" stroke="#111111" strokeWidth="1.9" />
            <circle className="lt-manim-stroke" cx="46" cy="58" r="6" fill="#FACC15" stroke="#111111" strokeWidth="1.5" />
            <line className="lt-manim-stroke" x1="60" y1="58" x2="124" y2="58" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
            <path className="lt-manim-stroke" d="M132 64 L138 92 L144 82 L156 80 Z" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        );
    }
  };

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* SVG fractalNoise grain filter for tactile pencil/paper texture on border art */}
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="lt-portfolio-grain" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="11" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {ITEMS.map((item) => {
        const isHovered = hoveredId === item.id;
        const tx = pointerOffset.x * item.depth * 10;
        const ty = pointerOffset.y * item.depth * 8;

        return (
          <div
            key={item.id}
            data-manim-group={item.id}
            onMouseEnter={() => setHoveredId(item.id)}
            onMouseLeave={() => setHoveredId(null)}
            className={`pointer-events-auto absolute hidden sm:block transition-[filter,transform,opacity] duration-300 ease-out ${item.className}`}
            style={{
              transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${isHovered ? 1.05 : 1})`,
              filter: isHovered ? 'blur(0px) url(#lt-portfolio-grain)' : 'blur(1.1px) url(#lt-portfolio-grain)',
              opacity: isHovered ? 0.96 : 0.74,
            }}
          >
            {renderSvg(item.id)}
          </div>
        );
      })}
    </div>
  );
};
