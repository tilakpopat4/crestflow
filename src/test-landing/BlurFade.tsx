import React, { useMemo, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  type Variants,
} from 'motion/react';
import { hasPlayedAnimation, markAnimationPlayed } from './animationCache';
import { isConstrainedNetwork } from './assetPreloader';

export interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  variant?: Variants;
  duration?: number;
  delay?: number;
  offset?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  inView?: boolean;
  blur?: string;
  /** Optional session cache key so completed entrances skip replay on revisit. */
  cacheKey?: string;
}

/**
 * Lightweight GPU-accelerated Magic UI-style BlurFade transition with session
 * playback caching, memoized variants, and automatic willChange release.
 */
export const BlurFade: React.FC<BlurFadeProps> = ({
  children,
  className = '',
  variant,
  duration = 0.42,
  delay = 0,
  offset = 8,
  direction = 'up',
  inView = false,
  blur = '5px',
  cacheKey,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const alreadyCached = useMemo(() => hasPlayedAnimation(cacheKey), [cacheKey]);
  const [settled, setSettled] = useState(alreadyCached);
  const inViewResult = useInView(ref, { once: true, margin: '120px 0px' });
  const prefersReduced = useReducedMotion();
  const isInView = !inView || inViewResult || alreadyCached;

  const constrained = useMemo(() => isConstrainedNetwork(), []);

  const defaultVariants = useMemo<Variants>(() => {
    const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
    const sign = direction === 'right' || direction === 'down' ? -offset : offset;
    return {
      hidden: {
        [axis]: sign,
        opacity: 0,
        ...(constrained ? {} : { filter: `blur(${blur})` }),
      },
      visible: {
        [axis]: 0,
        opacity: 1,
        ...(constrained ? {} : { filter: 'blur(0px)' }),
      },
    };
  }, [direction, offset, blur, constrained]);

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
        willChange: settled ? 'auto' : 'transform, opacity, filter',
        backfaceVisibility: 'hidden',
        transform: 'translateZ(0)',
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
