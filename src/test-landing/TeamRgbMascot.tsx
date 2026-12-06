import React from 'react';
import { motion, useReducedMotion, type Transition } from 'motion/react';

const CELL_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 26,
  mass: 0.65,
};

/**
 * Matte three-cell pentagon mascot for Team RGB dev inspired by the Tricell
 * geometric lockup, rendered in calm matte Red / Green / Blue pigments on warm cream.
 */
export const TeamRgbMascot: React.FC = () => {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial="rest"
      whileHover={reduced ? undefined : 'hover'}
      className="relative flex min-h-[10.875rem] w-full shrink-0 flex-col items-center justify-center overflow-hidden rounded-[0.75rem] border border-[#E6DFC5]/35 bg-[#FAF6E8] px-4 py-4 text-[#111111] sm:w-[13.375rem]"
    >
      {/* Subtle monochrome corner hairline framing matching CrestFlow card grammar */}
      <svg
        viewBox="0 0 214 174"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
        fill="none"
      >
        <path
          d="M14 28 V14 H28 M186 14 H200 V28 M14 146 V160 H28 M186 160 H200 V146"
          stroke="#A19776"
          strokeWidth="1.1"
        />
      </svg>

      {/* Matte three-cell R / G / B pentagon cluster */}
      <svg
        viewBox="24 26 172 146"
        className="relative z-10 h-[6rem] w-[7rem] overflow-visible"
        role="img"
        aria-label="Team RGB dev three-cell mascot"
      >
        {/* Top-left matte Red cell */}
        <motion.polygon
          points="106.8,93.2 65.2,117.2 34.0,84.6 63.0,34.4 106.8,45.1"
          fill="#A9534E"
          variants={{
            rest: { x: 0, y: 0 },
            hover: { x: -2.5, y: -1.8 },
          }}
          transition={CELL_SPRING}
        />

        {/* Top-right matte Blue cell */}
        <motion.polygon
          points="113.2,93.2 113.2,45.1 157.0,34.4 186.0,84.6 154.8,117.2"
          fill="#5A83A6"
          variants={{
            rest: { x: 0, y: 0 },
            hover: { x: 2.5, y: -1.8 },
          }}
          transition={CELL_SPRING}
        />

        {/* Bottom matte Green cell */}
        <motion.polygon
          points="110.0,98.7 151.6,122.7 139.0,166.0 81.0,166.0 68.4,122.7"
          fill="#73944C"
          variants={{
            rest: { x: 0, y: 0 },
            hover: { x: 0, y: 2.8 },
          }}
          transition={CELL_SPRING}
        />
      </svg>

      <span className="lt-font-sub relative z-10 mt-2.5 text-[1rem] font-bold tracking-[0.14em] text-[#111111]">
        RGB dev
      </span>
    </motion.div>
  );
};
