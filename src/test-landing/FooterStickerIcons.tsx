import React from 'react';
import { motion, useReducedMotion, type Transition } from 'motion/react';

interface StickerItem {
  id: string;
  label: string;
  href: string;
  external?: boolean;
  tiltDeg: number;
  shiftY: number;
  icon: React.ReactNode;
}

const STICKER_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 26,
  mass: 0.6,
};

const STICKERS: readonly StickerItem[] = [
  {
    id: 'mail',
    label: 'Email Support',
    href: 'mailto:support.crestflow@gmail.com',
    tiltDeg: -6,
    shiftY: 3,
    icon: (
      <svg
        viewBox="0 0 24 24"
        shapeRendering="geometricPrecision"
        className="h-9 w-9 sm:h-10 sm:w-10"
        fill="none"
        aria-hidden="true"
      >
        <rect x="2.2" y="4.6" width="19.6" height="14.8" rx="3" fill="#FAF6E8" />
        <path
          d="M3.4 6.5 12 13.1l8.6-6.6"
          stroke="#16161B"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    href: 'https://linkedin.com',
    external: true,
    tiltDeg: 4,
    shiftY: 0,
    icon: (
      <svg
        viewBox="0 0 24 24"
        shapeRendering="geometricPrecision"
        className="h-9 w-9 sm:h-10 sm:w-10"
        fill="#FAF6E8"
        aria-hidden="true"
      >
        <circle cx="5.2" cy="5.5" r="2.1" />
        <rect x="3.35" y="9.1" width="3.7" height="11.4" rx="0.9" />
        <path d="M9.5 9.1h3.45v1.6c.64-.98 1.88-1.95 3.7-1.95 2.75 0 4.35 1.75 4.35 5.15v6.6h-3.65v-5.8c0-1.62-.58-2.65-1.95-2.65-1.22 0-2.2.88-2.2 2.55v5.9H9.5V9.1Z" />
      </svg>
    ),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://instagram.com',
    external: true,
    tiltDeg: -3,
    shiftY: 2,
    icon: (
      <svg
        viewBox="0 0 24 24"
        shapeRendering="geometricPrecision"
        className="h-9 w-9 sm:h-10 sm:w-10"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="5.2"
          stroke="#FAF6E8"
          strokeWidth="2.2"
        />
        <circle cx="12" cy="12" r="4.1" stroke="#FAF6E8" strokeWidth="2.2" />
        <circle cx="17.25" cy="6.75" r="1.25" fill="#FAF6E8" />
      </svg>
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube',
    href: 'https://youtube.com',
    external: true,
    tiltDeg: 5,
    shiftY: 0,
    icon: (
      <svg
        viewBox="0 0 24 24"
        shapeRendering="geometricPrecision"
        className="h-10 w-10 sm:h-11 sm:w-11"
        fill="none"
        aria-hidden="true"
      >
        <rect x="2" y="5" width="20" height="14" rx="4.2" fill="#FAF6E8" />
        <path d="M10.1 8.85 16 12l-5.9 3.15V8.85Z" fill="#16161B" />
      </svg>
    ),
  },
  {
    id: 'x',
    label: 'X / Twitter',
    href: 'https://x.com',
    external: true,
    tiltDeg: -4,
    shiftY: 2,
    icon: (
      <svg
        viewBox="0 0 24 24"
        shapeRendering="geometricPrecision"
        className="h-9 w-9 sm:h-10 sm:w-10"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4.1 3.5h3.7l4.2 6 5.2-6h2.6l-6.4 7.35L20 20.5h-3.7l-4.5-6.4-5.5 6.4H3.7l6.8-7.85L4.1 3.5Z"
          stroke="#FAF6E8"
          strokeWidth="1.95"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

/**
 * Overlapping tilted tactile sticker icon cards featuring sharp monochrome geometric
 * glyphs (Mail, LinkedIn, Instagram, YouTube, X) and Apple-inspired specular depth.
 */
export const FooterStickerIcons: React.FC = () => {
  const reduced = useReducedMotion();

  return (
    <div className="flex flex-wrap items-end pt-1">
      {STICKERS.map((item, idx) => (
        <motion.a
          key={item.id}
          href={item.href}
          target={item.external ? '_blank' : undefined}
          rel={item.external ? 'noreferrer' : undefined}
          aria-label={item.label}
          initial={false}
          animate={{ rotate: item.tiltDeg, y: item.shiftY }}
          whileHover={
            reduced
              ? undefined
              : { rotate: 0, y: -9, scale: 1.08, zIndex: 20 }
          }
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={STICKER_SPRING}
          className={`group relative flex h-[66px] w-[66px] sm:h-[72px] sm:w-[72px] items-center justify-center rounded-[15px] border-[1.75px] border-[#FAF6E8]/90 bg-gradient-to-b from-[#23232A] to-[#16161B] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_24px_-6px_rgba(0,0,0,0.62)] transition-colors duration-150 hover:border-[#FFFFFF] hover:from-[#2C2C35] hover:to-[#1C1C22] focus-visible:z-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8] ${
            idx > 0 ? '-ml-2 sm:-ml-2.5' : ''
          }`}
          style={{ willChange: 'transform', zIndex: idx + 1 }}
        >
          {item.icon}
          <span className="font-sans pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#111114] px-2 py-0.5 text-[10.5px] font-medium text-[#FAF6E8] opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100">
            {item.label}
          </span>
        </motion.a>
      ))}
    </div>
  );
};
