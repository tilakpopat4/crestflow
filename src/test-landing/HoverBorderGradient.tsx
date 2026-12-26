import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

type Direction = 'TOP' | 'LEFT' | 'BOTTOM' | 'RIGHT';

const DIRECTIONS: readonly Direction[] = ['TOP', 'LEFT', 'BOTTOM', 'RIGHT'];

const MOVING_MAP: Record<Direction, string> = {
  TOP: 'radial-gradient(28% 58% at 50% 0%, rgba(17, 17, 17, 0.72) 0%, rgba(17, 17, 17, 0) 100%)',
  LEFT: 'radial-gradient(24% 48% at 0% 50%, rgba(17, 17, 17, 0.72) 0%, rgba(17, 17, 17, 0) 100%)',
  BOTTOM: 'radial-gradient(28% 58% at 50% 100%, rgba(17, 17, 17, 0.72) 0%, rgba(17, 17, 17, 0) 100%)',
  RIGHT: 'radial-gradient(24% 48% at 100% 50%, rgba(17, 17, 17, 0.72) 0%, rgba(17, 17, 17, 0) 100%)',
};

const HOVER_HIGHLIGHT =
  'radial-gradient(85% 180% at 50% 50%, #3984FF 0%, rgba(17, 17, 17, 0.55) 55%, rgba(255, 255, 255, 0) 100%)';

export interface HoverBorderGradientProps extends React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
  href?: string;
  containerClassName?: string;
  className?: string;
  duration?: number;
  clockwise?: boolean;
  children: React.ReactNode;
}

/**
 * Aceternity-inspired rotating perimeter gradient border tailored for light canvas:
 * orbits a subtle graphite beam at rest and blooms with radial spotlight on hover.
 */
export const HoverBorderGradient: React.FC<HoverBorderGradientProps> = ({
  children,
  containerClassName = '',
  className = '',
  as: TagProp = 'button',
  duration = 1,
  clockwise = true,
  ...props
}) => {
  const Tag = TagProp as React.ComponentType<React.HTMLAttributes<HTMLElement> & { href?: string }>;
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [direction, setDirection] = useState<Direction>('TOP');

  useEffect(() => {
    if (hovered || reduced) return;
    const interval = window.setInterval(() => {
      setDirection((prev) => {
        const idx = DIRECTIONS.indexOf(prev);
        const next = clockwise
          ? (idx - 1 + DIRECTIONS.length) % DIRECTIONS.length
          : (idx + 1) % DIRECTIONS.length;
        return DIRECTIONS[next];
      });
    }, duration * 1000);
    return () => window.clearInterval(interval);
  }, [hovered, duration, clockwise, reduced]);

  return (
    <Tag
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative inline-flex h-min flex-col items-center justify-center overflow-visible rounded-full border border-[#E4E4E7] bg-[#F4F4F5] p-[2px] transition-shadow duration-300 hover:shadow-[0_10px_28px_-8px_rgba(57,132,255,0.28)] ${containerClassName}`}
      {...props}
    >
      <div className={`relative z-10 rounded-[inherit] bg-[#FFFFFF] text-[#111111] ${className}`}>
        {children}
      </div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
        style={{ filter: 'blur(2px)' }}
        initial={{ background: MOVING_MAP[direction] }}
        animate={{
          background: hovered ? [MOVING_MAP[direction], HOVER_HIGHLIGHT] : MOVING_MAP[direction],
        }}
        transition={reduced ? { duration: 0 } : { ease: 'linear', duration }}
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-[2px] z-0 rounded-[inherit] bg-[#FFFFFF]" />
    </Tag>
  );
};
