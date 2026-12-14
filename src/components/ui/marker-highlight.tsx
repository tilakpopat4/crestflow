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

const CINEMATIC_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Inline cinematic highlighter sweep adapted for CrestFlow hero typography.
 * Uses a fast-attack, long-settle exponential stroke paired with a soft specular
 * sheen pass, GPU-composited transforms, and reduced-motion support.
 */
export const MarkerHighlight: React.FC<MarkerHighlightProps> = ({
  before = '',
  highlight,
  after = '',
  markerColor = '#facc15',
  baseColor = '#171717',
  highlightedTextColor = '#171717',
  delay = 0.35,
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
          initial={{ scaleX: reducedMotion ? 1 : 0, opacity: reducedMotion ? 1 : 0.85 }}
          animate={{ scaleX: shouldShow ? 1 : 0, opacity: shouldShow ? 1 : 0.85 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  scaleX: { duration: 0.95, delay, ease: CINEMATIC_EASE },
                  opacity: { duration: 0.35, delay, ease: 'easeOut' },
                }
          }
          className="overflow-hidden"
          style={{
            position: 'absolute',
            inset: '0.07em -0.09em 0.02em',
            background: `linear-gradient(104deg, color-mix(in srgb, ${markerColor} 88%, #ffffff) 0%, ${markerColor} 60%, color-mix(in srgb, ${markerColor} 90%, #ca8a04) 100%)`,
            transformOrigin: 'left center',
            borderRadius: '0.05em',
            zIndex: 0,
          }}
        >
          {!reducedMotion && (
            <motion.span
              initial={{ x: '-120%', opacity: 0 }}
              animate={shouldShow ? { x: '220%', opacity: [0, 0.55, 0] } : { x: '-120%', opacity: 0 }}
              transition={{
                duration: 0.85,
                delay: delay + 0.32,
                ease: CINEMATIC_EASE,
              }}
              style={{
                position: 'absolute',
                inset: 0,
                width: '45%',
                background: 'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.65) 50%, transparent 100%)',
              }}
            />
          )}
        </motion.span>
        <motion.span
          className="relative z-10 inline-block"
          initial={{
            color: reducedMotion ? highlightedTextColor : baseColor,
            y: reducedMotion ? 0 : 1.5,
          }}
          animate={{
            color: shouldShow ? highlightedTextColor : baseColor,
            y: shouldShow ? 0 : 1.5,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  color: { duration: 0.5, delay: delay + 0.18, ease: CINEMATIC_EASE },
                  y: { duration: 0.7, delay, ease: CINEMATIC_EASE },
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
