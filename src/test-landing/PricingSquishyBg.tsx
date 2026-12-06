import React from 'react';
import { motion, type Transition } from 'motion/react';

const FAST_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 30,
  mass: 0.6,
};

const FAST_EASE: Transition = {
  duration: 0.26,
  ease: [0.16, 1, 0.3, 1],
};

interface BgProps {
  /** Keeps subtle continuous ambient motion alive after clicking a card. */
  active?: boolean;
  /** Switches bubble fills to rich studio obsidian shades for dark mode cards. */
  dark?: boolean;
}

/**
 * Warm cream squishy morphing motif for Card 1 (7-Day Trial) & modal preview.
 */
export const TrialModalBg: React.FC<BgProps> = ({ active = false, dark = false }) => (
  <motion.svg
    viewBox="0 0 320 384"
    preserveAspectRatio="none"
    aria-hidden="true"
    fill="none"
    variants={{
      rest: { scale: 1 },
      hover: { scale: 1.2 },
    }}
    transition={FAST_SPRING}
    className="pointer-events-none absolute inset-0 z-0 h-full w-full"
  >
    <motion.g
      animate={active ? { y: [0, -8, 0], scale: [1, 1.05, 1] } : { y: 0, scale: 1 }}
      transition={active ? { duration: 3, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
      style={{ originX: '248px', originY: '84px' }}
    >
      <motion.circle
        cx="248"
        cy="84"
        r="112"
        fill={dark ? '#212127' : '#EFE4BD'}
        fillOpacity={dark ? '0.9' : '0.78'}
        variants={{
          rest: { x: 0, y: 0, scale: 1 },
          hover: { x: -16, y: 14, scale: 1.08 },
        }}
        transition={FAST_EASE}
      />
    </motion.g>
    <motion.g
      animate={active ? { x: [0, 10, 0], scale: [1, 1.06, 1] } : { x: 0, scale: 1 }}
      transition={active ? { duration: 3.4, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
      style={{ originX: '88px', originY: '310px' }}
    >
      <motion.ellipse
        cx="88"
        cy="310"
        rx="128"
        ry="90"
        fill={dark ? '#1B1B21' : '#E7D8A6'}
        fillOpacity={dark ? '0.84' : '0.74'}
        variants={{
          rest: { x: 0, y: 0, scaleY: 1 },
          hover: { x: 18, y: -16, scaleY: 1.15 },
        }}
        transition={FAST_EASE}
      />
    </motion.g>
  </motion.svg>
);

/**
 * Snappy squishing circle & ellipse motif for Card 1 (Monthly, cool off-white stone).
 * Stays continuously alive when clicked (`active`) while still responding immediately to hover.
 */
export const SquishyBgCircles: React.FC<BgProps> = ({ active = false, dark = false }) => (
  <motion.svg
    viewBox="0 0 320 384"
    preserveAspectRatio="none"
    aria-hidden="true"
    fill="none"
    variants={{
      rest: { scale: 1 },
      hover: { scale: 1.28 },
    }}
    transition={FAST_SPRING}
    className="pointer-events-none absolute inset-0 z-0 h-full w-full"
  >
    <motion.g
      animate={active ? { y: [0, -10, 0], scaleY: [1, 0.88, 1] } : { y: 0, scaleY: 1 }}
      transition={active ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
      style={{ originX: '160.5px', originY: '116px' }}
    >
      <motion.circle
        cx="160.5"
        cy="116"
        r="100"
        fill={dark ? '#23232A' : '#E3E3EA'}
        variants={{
          rest: { scaleY: 1, y: 0 },
          hover: { scaleY: 0.56, y: -22 },
        }}
        transition={FAST_EASE}
      />
    </motion.g>
    <motion.g
      animate={active ? { y: [0, 8, 0], scaleY: [1, 1.18, 1] } : { y: 0, scaleY: 1 }}
      transition={active ? { duration: 3.1, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
      style={{ originX: '160.5px', originY: '272px' }}
    >
      <motion.ellipse
        cx="160.5"
        cy="272"
        rx="100"
        ry="44"
        fill={dark ? '#1C1C23' : '#DADAE4'}
        variants={{
          rest: { scaleY: 1, y: 0 },
          hover: { scaleY: 1.95, y: -24 },
        }}
        transition={FAST_EASE}
      />
    </motion.g>
  </motion.svg>
);

/**
 * Snappy swapping rounded squares motif for Card 2 (Quarterly, warm ivory).
 * Gently counter-floats when clicked (`active`) and snaps cleanly on hover.
 */
export const SquishyBgBlocks: React.FC<BgProps> = ({ active = false, dark = false }) => (
  <motion.svg
    viewBox="0 0 320 384"
    preserveAspectRatio="none"
    aria-hidden="true"
    fill="none"
    variants={{
      rest: { scale: 1 },
      hover: { scale: 1.09 },
    }}
    transition={FAST_SPRING}
    className="pointer-events-none absolute inset-0 z-0 h-full w-full"
  >
    <motion.g
      animate={active ? { y: [0, 12, 0], rotate: [0, 6, 0] } : { y: 0, rotate: 0 }}
      transition={active ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
      style={{ originX: '88px', originY: '88px' }}
    >
      <motion.rect
        x="14"
        y="14"
        width="148"
        height="148"
        rx="18"
        fill={dark ? '#25252D' : '#E9E5D8'}
        style={{ originX: '88px', originY: '88px' }}
        variants={{
          rest: { y: 0, rotate: 0, scaleX: 1 },
          hover: { y: 204, rotate: 90, scaleX: 1.75 },
        }}
        transition={FAST_EASE}
      />
    </motion.g>
    <motion.g
      animate={active ? { y: [0, -12, 0], rotate: [0, -6, 0] } : { y: 0, rotate: 0 }}
      transition={active ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
      style={{ originX: '232px', originY: '294px' }}
    >
      <motion.rect
        x="158"
        y="220"
        width="148"
        height="148"
        rx="18"
        fill={dark ? '#1E1E26' : '#E2DCCB'}
        style={{ originX: '232px', originY: '294px' }}
        variants={{
          rest: { y: 0, rotate: 0, scaleX: 1 },
          hover: { y: -204, rotate: 90, scaleX: 1.75 },
        }}
        transition={FAST_EASE}
      />
    </motion.g>
  </motion.svg>
);

/**
 * Layered rising diamond planes in translucent white for Card 3 (Yearly, studio black).
 */
export const SquishyBgDiamonds: React.FC<BgProps> = ({ active = false, dark = false }) => (
  <motion.svg
    viewBox="0 0 320 384"
    preserveAspectRatio="none"
    aria-hidden="true"
    fill="none"
    variants={{
      rest: { scale: 1 },
      hover: { scale: 1.2 },
    }}
    transition={FAST_SPRING}
    className="pointer-events-none absolute inset-0 z-0 h-full w-full"
  >
    <motion.g
      animate={active ? { y: [0, -10, 0] } : { y: 0 }}
      transition={active ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
    >
      <motion.path
        variants={{ rest: { y: 0 }, hover: { y: -40 } }}
        transition={{ ...FAST_EASE, delay: 0.04 }}
        d="M148.893 157.531C154.751 151.673 164.249 151.673 170.107 157.531L267.393 254.818C273.251 260.676 273.251 270.173 267.393 276.031L218.75 324.674C186.027 357.397 132.973 357.397 100.25 324.674L51.6068 276.031C45.7489 270.173 45.7489 260.676 51.6068 254.818L148.893 157.531Z"
        fill={dark ? 'rgba(255, 255, 255, 0.105)' : 'rgba(255, 255, 255, 0.09)'}
      />
    </motion.g>
    <motion.g
      animate={active ? { y: [0, -14, 0] } : { y: 0 }}
      transition={active ? { duration: 3.1, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
    >
      <motion.path
        variants={{ rest: { y: 0 }, hover: { y: -40 } }}
        transition={{ ...FAST_EASE, delay: 0.02 }}
        d="M148.893 99.069C154.751 93.2111 164.249 93.2111 170.107 99.069L267.393 196.356C273.251 202.213 273.251 211.711 267.393 217.569L218.75 266.212C186.027 298.935 132.973 298.935 100.25 266.212L51.6068 217.569C45.7489 211.711 45.7489 202.213 51.6068 196.356L148.893 99.069Z"
        fill={dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.07)'}
      />
    </motion.g>
    <motion.g
      animate={active ? { y: [0, -18, 0] } : { y: 0 }}
      transition={active ? { duration: 3.4, repeat: Infinity, ease: 'easeInOut' } : FAST_EASE}
    >
      <motion.path
        variants={{ rest: { y: 0 }, hover: { y: -40 } }}
        transition={FAST_EASE}
        d="M148.893 40.6066C154.751 34.7487 164.249 34.7487 170.107 40.6066L267.393 137.893C273.251 143.751 273.251 153.249 267.393 159.106L218.75 207.75C186.027 240.473 132.973 240.473 100.25 207.75L51.6068 159.106C45.7489 153.249 45.7489 143.751 51.6068 137.893L148.893 40.6066Z"
        fill={dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.055)'}
      />
    </motion.g>
  </motion.svg>
);
