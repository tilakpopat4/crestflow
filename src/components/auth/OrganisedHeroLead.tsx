import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface LeafDef {
  /** Anchor coordinate (x, y) where the leaflet joins the stem */
  x: number;
  y: number;
  /** Rotation in degrees from vertical upward */
  rot: number;
  /** Scale multiplier for organic size tapering toward tips */
  scale: number;
  fill: string;
}

const LEFT_TWIG_LEAVES: readonly LeafDef[] = [
  { x: 54, y: 112, rot: -66, scale: 0.96, fill: '#27272A' },
  { x: 51, y: 97, rot: -60, scale: 1.0, fill: '#18181B' },
  { x: 48, y: 82, rot: -55, scale: 0.95, fill: '#3F3F46' },
  { x: 46, y: 67, rot: -48, scale: 0.88, fill: '#18181B' },
  { x: 46, y: 52, rot: -38, scale: 0.8, fill: '#52525B' },
  { x: 57, y: 105, rot: 42, scale: 0.9, fill: '#52525B' },
  { x: 54, y: 90, rot: 36, scale: 0.92, fill: '#3F3F46' },
  { x: 51, y: 74, rot: 30, scale: 0.88, fill: '#18181B' },
  { x: 49, y: 59, rot: 22, scale: 0.82, fill: '#27272A' },
  { x: 49, y: 42, rot: -6, scale: 0.78, fill: '#111111' },
];

const RIGHT_TWIG_LEAVES: readonly LeafDef[] = [
  { x: 88, y: 98, rot: -26, scale: 1.0, fill: '#18181B' },
  { x: 100, y: 82, rot: -24, scale: 1.04, fill: '#3F3F46' },
  { x: 113, y: 66, rot: -20, scale: 0.96, fill: '#27272A' },
  { x: 125, y: 51, rot: -14, scale: 0.86, fill: '#52525B' },
  { x: 96, y: 104, rot: 68, scale: 0.96, fill: '#3F3F46' },
  { x: 108, y: 88, rot: 62, scale: 1.0, fill: '#18181B' },
  { x: 121, y: 72, rot: 56, scale: 0.94, fill: '#52525B' },
  { x: 133, y: 56, rot: 48, scale: 0.84, fill: '#27272A' },
  { x: 139, y: 38, rot: 14, scale: 0.82, fill: '#18181B' },
  { x: 146, y: 26, rot: 38, scale: 0.76, fill: '#111111' },
];

const DARK_LEAF_FILL_MAP: Record<string, string> = {
  '#111111': 'rgba(255, 255, 255, 0.22)',
  '#18181B': 'rgba(244, 244, 245, 0.16)',
  '#27272A': 'rgba(228, 228, 231, 0.12)',
  '#3F3F46': 'rgba(212, 212, 216, 0.08)',
  '#52525B': 'rgba(161, 161, 170, 0.05)',
};

const DARK_LEAF_STROKE_MAP: Record<string, string> = {
  '#111111': '#F4F4F5',
  '#18181B': '#E4E4E7',
  '#27272A': '#D4D4D8',
  '#3F3F46': '#B4B4BE',
  '#52525B': '#9E9EA9',
};

const Leaflet: React.FC<{
  leaf: LeafDef;
  idx: number;
  dark: boolean;
  reduced: boolean | null;
}> = ({ leaf, idx, dark, reduced }) => {
  const leafFill = dark ? DARK_LEAF_FILL_MAP[leaf.fill] ?? 'rgba(244, 244, 245, 0.14)' : leaf.fill;
  const leafStroke = dark ? DARK_LEAF_STROKE_MAP[leaf.fill] ?? '#D4D4D8' : 'none';
  const veinStroke = dark ? 'rgba(255, 255, 255, 0.55)' : '#D4D4D8';

  return (
    <g transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.rot}) scale(${leaf.scale})`}>
      <motion.g
        initial={reduced ? false : { scale: 0.4, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { duration: 0.62, ease: EASE_OUT, delay: 0.16 + idx * 0.026 }
        }
        style={{ transformOrigin: '0px 0px' }}
      >
        <path
          d="M 0 0 C -7 -7, -8 -21, 0 -29 C 8 -21, 7 -7, 0 0 Z"
          fill={leafFill}
          stroke={leafStroke}
          strokeWidth={dark ? 1.05 : 0}
          strokeLinejoin="round"
          className="transition-all duration-300"
        />
        <path
          d="M 0 -2 L 0 -24"
          stroke={veinStroke}
          strokeWidth={dark ? 0.8 : 0.95}
          strokeLinecap="round"
          opacity={dark ? 0.75 : 0.72}
          className="transition-colors duration-300"
        />
      </motion.g>
    </g>
  );
};

/**
 * Large editorial monochrome botanical illustration placed to the left of the headline,
 * featuring sequential SVG stem draw-in, staggered leaflet unfurl, and GPU-smooth sway.
 */
const HeroBotanicalBranch: React.FC<{ dark: boolean }> = ({ dark }) => {
  const reduced = useReducedMotion();
  const stemStroke = dark ? '#FFFFFF' : '#27272A';

  return (
    <svg
      viewBox="0 0 176 196"
      aria-hidden="true"
      className={`h-[12.5rem] w-[11.125rem] sm:h-[16.75rem] sm:w-[14.875rem] xl:h-[19.75rem] xl:w-[17.625rem] shrink-0 select-none overflow-visible ${
        reduced ? '' : 'cf-breeze-trunk'
      }`}
      style={{ transformOrigin: '70px 196px' }}
    >
      {/* Left twig swaying slightly out of phase for organic breeze */}
      <g
        className={reduced ? '' : 'cf-breeze-left'}
        style={{ transformOrigin: '68px 134px' }}
      >
        <motion.path
          d="M 70 196 C 69 162, 67 138, 60 112 C 53 86, 48 64, 49 42"
          fill="none"
          stroke={stemStroke}
          strokeWidth="2.2"
          strokeLinecap="round"
          className="transition-colors duration-300"
          initial={reduced ? false : { pathLength: 0, opacity: 0.25 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 0.95, ease: EASE_OUT }}
        />
        {LEFT_TWIG_LEAVES.map((leaf, idx) => (
          <Leaflet key={`l-${idx}`} leaf={leaf} idx={idx} dark={dark} reduced={reduced} />
        ))}
      </g>

      {/* Right reaching canopy twig */}
      <g
        className={reduced ? '' : 'cf-breeze-right'}
        style={{ transformOrigin: '67px 128px' }}
      >
        <motion.path
          d="M 67 132 C 80 108, 108 74, 146 26"
          fill="none"
          stroke={stemStroke}
          strokeWidth="2.1"
          strokeLinecap="round"
          className="transition-colors duration-300"
          initial={reduced ? false : { pathLength: 0, opacity: 0.25 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 0.95, ease: EASE_OUT, delay: 0.1 }
          }
        />
        {RIGHT_TWIG_LEAVES.map((leaf, idx) => (
          <Leaflet
            key={`r-${idx}`}
            leaf={leaf}
            idx={idx + 2}
            dark={dark}
            reduced={reduced}
          />
        ))}
      </g>
    </svg>
  );
};

/**
 * Editorial monochrome left-column lead pairing the large botanical branch
 * beside CrestFlow landing typography with the stem base aligned to the subtitle.
 */
export const OrganisedHeroLead: React.FC<{ dark?: boolean }> = ({ dark = false }) => {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE_OUT }}
      className="flex flex-col sm:flex-row items-center sm:items-end justify-center lg:justify-start gap-3 sm:gap-0 pt-4 lg:pt-0"
    >
      <HeroBotanicalBranch dark={dark} />

      <div className="sm:-ml-12 xl:-ml-14 max-w-[30.625rem] text-center sm:text-left">
        <h2
          className={`lt-font-hero text-[2.125rem] sm:text-[2.625rem] xl:text-[2.875rem] font-normal leading-[1.06] tracking-[-0.02em] transition-colors duration-300 ${
            dark ? 'text-[#FFFFFF]' : 'text-[#111111]'
          }`}
        >
          Get Ready to Be Organised
        </h2>
        <p
          className={`lt-font-sub mt-2.5 text-[0.9375rem] sm:text-[1.03125rem] font-normal leading-[1.58] tracking-[-0.01em] transition-colors duration-300 ${
            dark ? 'text-[#B4B4BE]' : 'text-[#52525B]'
          }`}
        >
          An all-in-one CRM for freelancers at a low price, for better work and invoice management, while effortlessly telling everyone about your work.
        </p>
      </div>
    </motion.div>
  );
};
