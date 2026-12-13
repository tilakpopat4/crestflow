/**
 * Looping Manim-rendered CrestGuide mascot badge with static poster fallback.
 * Uses transparent VP9 WebM video and switches to the static PNG under reduced motion.
 */

import React, { useEffect, useState } from 'react';

interface CrestGuideManimMascotProps {
  /** Pixel/Tailwind size class for the square mascot stage. */
  className?: string;
  /** Accessible alternative text when rendered standalone. */
  alt?: string;
}

const MANIM_VIDEO_SRC = '/videos/crestguide-manim.webm';
const MANIM_POSTER_SRC = '/videos/crestguide-manim-poster.png';

/**
 * Renders the Manim Python-rendered waving mascot as a muted transparent loop.
 */
export const CrestGuideManimMascot: React.FC<CrestGuideManimMascotProps> = ({
  className = 'w-10 h-10',
  alt = 'CrestGuide waving mascot (Manim)',
}) => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  if (prefersReducedMotion || videoFailed) {
    return (
      <img
        src={MANIM_POSTER_SRC}
        alt={alt}
        className={`object-contain select-none pointer-events-none ${className}`}
      />
    );
  }

  return (
    <video
      src={MANIM_VIDEO_SRC}
      poster={MANIM_POSTER_SRC}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      aria-label={alt}
      onError={() => setVideoFailed(true)}
      className={`object-contain select-none pointer-events-none ${className}`}
    />
  );
};
