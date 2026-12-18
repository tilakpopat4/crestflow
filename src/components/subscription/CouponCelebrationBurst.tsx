import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface BurstOrigin {
  id: string;
  xVw: number;
  yVh: number;
  delay: number;
  scale: number;
}

const ORIGINS: BurstOrigin[] = [
  { id: 'center', xVw: 50, yVh: 20, delay: 0.02, scale: 1.0 },
  { id: 'left', xVw: 32, yVh: 26, delay: 0.12, scale: 0.85 },
  { id: 'right', xVw: 68, yVh: 24, delay: 0.2, scale: 0.88 },
];

const COLORS = ['#2DD4A0', '#FFC145', '#F7F7F8', '#FF2D4A', '#A1A1AA'];

const RAYS = Array.from({ length: 18 }, (_, i) => {
  const angleDeg = (360 / 18) * i + (i % 2 === 0 ? -5 : 5);
  const dist = 105 + (i % 3) * 52;
  const shape = i % 3 === 0 ? 'spark' : i % 3 === 1 ? 'ribbon' : 'dot';
  return {
    id: i,
    angleDeg,
    dist,
    shape,
    color: COLORS[i % COLORS.length],
    size: shape === 'dot' ? 5 : shape === 'ribbon' ? 7 : 5,
    spin: (i % 2 === 0 ? 1 : -1) * (110 + (i % 4) * 40),
  };
});

interface CouponCelebrationBurstProps {
  burstKey: number;
}

/**
 * Clean multi-burst confetti & spark celebration without distracting ring outlines.
 */
export function CouponCelebrationBurst({ burstKey }: CouponCelebrationBurstProps) {
  const reduced = useReducedMotion();
  if (burstKey <= 0 || reduced) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[120] overflow-hidden"
    >
      {ORIGINS.map((origin) => (
        <div
          key={origin.id}
          style={{ left: `${origin.xVw}vw`, top: `${origin.yVh}vh` }}
          className="absolute -translate-x-1/2 -translate-y-1/2"
        >
          <motion.span
            initial={{ scale: 0.2, opacity: 0 }}
            animate={{ scale: [0.2, 1.3 * origin.scale, 1.9 * origin.scale], opacity: [0, 0.5, 0] }}
            transition={{ duration: 0.5, delay: origin.delay, ease: [0.16, 1, 0.3, 1] }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FFC145]/25 blur-md"
          />

          {RAYS.map((ray) => {
            const rad = (ray.angleDeg * Math.PI) / 180;
            const tx = Math.cos(rad) * ray.dist * origin.scale;
            const ty = Math.sin(rad) * ray.dist * origin.scale;
            return (
              <motion.span
                key={ray.id}
                initial={{ x: 0, y: 0, scale: 0.2, opacity: 0, rotate: 0 }}
                animate={{
                  x: [0, tx * 0.78, tx],
                  y: [0, ty * 0.72, ty + 32],
                  scale: [0.2, 1.05, 0.5],
                  opacity: [0, 1, 1, 0],
                  rotate: ray.spin,
                }}
                transition={{
                  duration: 0.98,
                  delay: origin.delay + (ray.id % 4) * 0.02,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  width: ray.shape === 'spark' ? ray.size * 2.2 : ray.shape === 'ribbon' ? ray.size * 1.35 : ray.size,
                  height: ray.shape === 'spark' ? 2.5 : ray.shape === 'ribbon' ? 4.5 : ray.size,
                  backgroundColor: ray.color,
                  borderRadius: ray.shape === 'ribbon' ? 2 : 999,
                  boxShadow: `0 0 6px ${ray.color}55`,
                }}
                className="absolute block"
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
