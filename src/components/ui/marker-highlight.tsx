import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface MarkerHighlightProps {
  before?: string;
  highlight: string;
  after?: string;
  markerColor?: string;
  baseColor?: string;
  highlightedTextColor?: string;
  /** Delays the sweep entrance in seconds. */
  delay?: number;
  /** Controls when the marker sweep triggers (e.g. after an intro overlay). */
  active?: boolean;
  className?: string;
}

/**
 * Inline spring-animated highlighter sweep adapted for CrestFlow hero typography.
 * Sweeps left-to-right behind `highlight` using GPU-composited scaleX with
 * reduced-motion support and zero video-player bundle overhead.
 */
export const MarkerHighlight: React.FC<MarkerHighlightProps> = ({
  before = '',
  highlight,
  after = '',
  markerColor = '#facc15',
  baseColor = '#171717',
  highlightedTextColor = '#171717',
  delay = 0.5,
  active = true,
  className = '',
}) => {
  const reducedMotion = useReducedMotion();
  const shouldShow = reducedMotion || active;

  return (
    <span className={className} style={{ color: baseColor }}>
      {before}
      <span className="relative inline-block">
        <motion.span
          aria-hidden="true"
          initial={{ scaleX: reducedMotion ? 1 : 0 }}
          animate={{ scaleX: shouldShow ? 1 : 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  type: 'spring',
                  stiffness: 180,
                  damping: 14,
                  mass: 0.9,
                  delay,
                }
          }
          style={{
            position: 'absolute',
            inset: '0.06em -0.08em 0.02em',
            background: markerColor,
            transformOrigin: 'left center',
            borderRadius: '0.04em',
            zIndex: 0,
          }}
        />
        <motion.span
          className="relative z-10"
          initial={{ color: reducedMotion ? highlightedTextColor : baseColor }}
          animate={{ color: shouldShow ? highlightedTextColor : baseColor }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  duration: 0.25,
                  delay: delay + 0.14,
                  ease: [0.22, 1, 0.36, 1],
                }
          }
        >
          {highlight}
        </motion.span>
      </span>
      {after}
    </span>
  );
};
