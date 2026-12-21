import React from 'react';
import { motion, useReducedMotion, type Transition } from 'motion/react';

const CELL_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 26,
  mass: 0.65,
};

/**
 * Transparent three-cell faceted pentagon mascot for Team RGB dev
 * preserving exact footer dimensions and spring hover separation.
 */
export const TeamRgbMascot: React.FC = () => {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial="rest"
      whileHover={reduced ? undefined : 'hover'}
      className="relative flex min-h-[10.875rem] w-full shrink-0 flex-col items-center justify-center overflow-visible px-4 py-4 text-[#FAF6E8] sm:w-[13.375rem]"
    >
      <svg
        viewBox="48 48 882 770"
        className="relative z-10 h-[6rem] w-[7rem] overflow-visible"
        role="img"
        aria-label="Team RGB dev three-cell mascot"
        fill="none"
      >
        {/* Top-left Red faceted cell */}
        <motion.g
          variants={{
            rest: { x: 0, y: 0 },
            hover: { x: -13, y: -9 },
          }}
          transition={CELL_SPRING}
        >
          <polygon points="59,345 238,61 260,159 161,326" fill="#E43E26" />
          <polygon points="238,61 470,120 474,389 403,356 402,192 260,159" fill="#F96D55" />
          <polygon points="474,389 234,528 59,345 161,326 261,427 403,356" fill="#B08DD9" />
          <polygon points="260,159 402,192 403,356 261,427 161,326" fill="#E43E26" />
          <line x1="161" y1="326" x2="260" y2="159" stroke="#490206" strokeWidth="6" strokeLinecap="round" />
        </motion.g>

        {/* Top-right Blue faceted cell */}
        <motion.g
          variants={{
            rest: { x: 0, y: 0 },
            hover: { x: 13, y: -9 },
          }}
          transition={CELL_SPRING}
        >
          <polygon points="505,393 507,120 753,59 719,158 577,192 576,354" fill="#273ABD" />
          <polygon points="753,59 918,347 815,326 719,158" fill="#394CE8" />
          <polygon points="918,347 745,528 718,425 815,326" fill="#3FC6C8" />
          <polygon points="745,528 505,393 576,354 718,425" fill="#2AA0A6" />
          <polygon points="719,158 815,326 718,425 576,354 577,192" fill="#394CE8" />
          <line x1="719" y1="158" x2="815" y2="326" stroke="#140E56" strokeWidth="6" strokeLinecap="round" />
        </motion.g>

        {/* Bottom Green faceted cell */}
        <motion.g
          variants={{
            rest: { x: 0, y: 0 },
            hover: { x: 0, y: 14 },
          }}
          transition={CELL_SPRING}
        >
          <polygon points="334,806 255,558 494,421 494,513 357,585 394,720" fill="#16634B" />
          <polygon points="494,421 724,572 651,804 587,719 625,591 494,513" fill="#C5CA31" />
          <polygon points="651,804 334,806 394,720 587,719" fill="#2A9C9D" />
          <polygon points="494,513 625,591 587,719 394,720 357,585" fill="#668B3C" />
          <polyline points="357,585 394,720 587,719" stroke="#121C15" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </motion.g>
      </svg>

      <span className="lt-font-sub relative z-10 mt-2.5 text-[1rem] font-bold tracking-[0.14em] text-[#FAF6E8]">
        RGB Dev
      </span>
    </motion.div>
  );
};
