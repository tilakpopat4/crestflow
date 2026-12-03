import React, { useMemo, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  type Variants,
} from 'motion/react';
import { hasPlayedAnimation, markAnimationPlayed } from './animationCache';

export interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  variant?: Variants;
  duration?: number;
  delay?: number;
  offset?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  inView?: boolean;
  /** Optional session cache key so completed entrances skip replay on revisit. */
  cacheKey?: string;
}

/**
 * Lightweight GPU-composited entrance wrapper with session playback caching,
 * memoized variants, and automatic willChange release.
 */
export const BlurFade: React.FC<BlurFadeProps> = ({
  children,
  className = '',
  variant,
  duration = 0.38,
  delay = 0,
  offset = 8,
  direction = 'up',
  inView = false,
  cacheKey,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const alreadyCached = useMemo(() => hasPlayedAnimation(cacheKey), [cacheKey]);
  const [settled, setSettled] = useState(alreadyCached);
  const inViewResult = useInView(ref, { once: true, margin: '0px' });
  const prefersReduced = useReducedMotion();
  const isInView = !inView || inViewResult || alreadyCached;

  const defaultVariants = useMemo<Variants>(() => {
    const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
    const sign = direction === 'right' || direction === 'down' ? -offset : offset;
    return {
      hidden: {
        [axis]: sign,
        opacity: 0,
      },
      visible: {
        [axis]: 0,
        opacity: 1,
      },
    };
  }, [direction, offset]);

  if (prefersReduced || alreadyCached) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={isInView ? 'visible' : 'hidden'}
      variants={variant || defaultVariants}
      transition={{
        delay,
        duration,
        ease: [0.22, 1, 0.36, 1],
      }}
      onAnimationComplete={() => {
        if (isInView) {
          markAnimationPlayed(cacheKey);
          setSettled(true);
        }
      }}
      style={{
        willChange: settled ? 'auto' : 'transform, opacity',
        backfaceVisibility: 'hidden',
        transform: 'translateZ(0)',
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
