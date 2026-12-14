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
      <svg viewBox="0 0 24 24" className="h-11 w-11 sm:h-12 sm:w-12" fill="none" aria-hidden="true">
        <rect x="2" y="4.5" width="20" height="15" rx="2.8" fill="#FAF6E8" />
        <path
          d="M3.2 6.2 12 13.2l8.8-7"
          stroke="#18181C"
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/company/crestflow1/',
    external: true,
    tiltDeg: 4,
    shiftY: 0,
    icon: (
      <svg viewBox="0 0 24 24" className="h-11 w-11 sm:h-12 sm:w-12" fill="#FAF6E8" aria-hidden="true">
        <circle cx="5.2" cy="5.5" r="2.15" />
        <rect x="3.3" y="9.1" width="3.8" height="11.5" rx="1" />
        <path d="M9.5 9.1h3.5v1.65c.65-1 1.9-2 3.75-2 2.8 0 4.45 1.8 4.45 5.25v6.6h-3.7v-5.9c0-1.65-.6-2.7-2-2.7-1.25 0-2.25.9-2.25 2.6v6H9.5V9.1Z" />
      </svg>
    ),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://www.instagram.com/crestflow.space/?hl=en',
    external: true,
    tiltDeg: -3,
    shiftY: 2,
    icon: (
      <svg viewBox="0 0 24 24" className="h-11 w-11 sm:h-12 sm:w-12" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5.2" stroke="#FAF6E8" strokeWidth="2.15" />
        <circle cx="12" cy="12" r="4.1" stroke="#FAF6E8" strokeWidth="2.15" />
        <circle cx="17.25" cy="6.75" r="1.35" fill="#FAF6E8" />
      </svg>
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube',
    href: 'https://www.youtube.com/@CrestFlow-i1u',
    external: true,
    tiltDeg: 5,
    shiftY: 3,
    icon: (
      <svg viewBox="0 0 24 24" className="h-11 w-11 sm:h-12 sm:w-12" fill="none" aria-hidden="true">
        <rect x="2.2" y="5" width="19.6" height="14" rx="4.2" fill="#FAF6E8" />
        <path d="M10.2 8.85 15.8 12l-5.6 3.15V8.85Z" fill="#18181C" />
      </svg>
    ),
  },
  {
    id: 'x',
    label: 'X / Twitter',
    href: 'https://x.com/crestflowspace',
    external: true,
    tiltDeg: -4,
    shiftY: 1,
    icon: (
      <svg viewBox="0 0 24 24" className="h-10 w-10 sm:h-11 sm:w-11" fill="none" aria-hidden="true">
        <path
          d="M3.8 3.2h3.9l4.4 6.2 5.4-6.2H20l-6.6 7.6 7 9.9h-3.9l-4.7-6.65-5.7 6.65H3.6l7.05-8.1L3.8 3.2Z"
          stroke="#FAF6E8"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

/**
 * Overlapping tilted tactile sticker icon cards anchored at the bottom-left edge
 * with larger proportional icon silhouettes and snappy spring hover pop.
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
              : { rotate: 0, y: -10, scale: 1.08, zIndex: 20 }
          }
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={STICKER_SPRING}
          className={`group relative flex h-[4.5rem] w-[4.5rem] sm:h-[4.875rem] sm:w-[4.875rem] items-center justify-center rounded-[1rem] border-[2.5px] border-[#FAF6E8] bg-[#1A1A20] shadow-[0_12px_26px_-6px_rgba(0,0,0,0.55)] transition-colors duration-150 hover:bg-[#24242B] focus-visible:z-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8] ${
            idx > 0 ? '-ml-2.5 sm:-ml-3' : ''
          }`}
          style={{ willChange: 'transform', zIndex: idx + 1 }}
        >
          {item.icon}
          <span className="lt-font-sub pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#3F3F46] bg-[#141417] px-2 py-0.5 text-[0.65625rem] font-medium text-[#FAF6E8] opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100">
            {item.label}
          </span>
        </motion.a>
      ))}
    </div>
  );
};
