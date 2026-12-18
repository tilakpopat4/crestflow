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
  { id: 'center', xVw: 50, yVh: 26, delay: 0.04, scale: 1.05 },
  { id: 'left', xVw: 28, yVh: 34, delay: 0.16, scale: 0.88 },
  { id: 'right', xVw: 72, yVh: 32, delay: 0.24, scale: 0.9 },
];

const COLORS = ['#2DD4A0', '#FFC145', '#FF2D4A', '#F7F7F8', '#2DD4A0', '#FFC145'];

const RAYS = Array.from({ length: 20 }, (_, i) => {
  const angleDeg = (360 / 20) * i + (i % 2 === 0 ? -4 : 4);
  const dist = 120 + (i % 3) * 58;
  const shape = i % 3 === 0 ? 'spark' : i % 3 === 1 ? 'ribbon' : 'dot';
  return {
    id: i,
    angleDeg,
    dist,
    shape,
    color: COLORS[i % COLORS.length],
    size: shape === 'dot' ? 7 : shape === 'ribbon' ? 8 : 6,
    spin: (i % 2 === 0 ? 1 : -1) * (120 + (i % 4) * 45),
  };
});

interface CouponCelebrationBurstProps {
  burstKey: number;
}

/**
 * Full-viewport multi-burst firecracker & party-popper celebration
 * rendered smoothly when a coupon code is successfully applied.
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
          {/* Soft flash core */}
          <motion.span
            initial={{ scale: 0.1, opacity: 0 }}
            animate={{ scale: [0.1, 1.4 * origin.scale, 2.2 * origin.scale], opacity: [0, 0.85, 0] }}
            transition={{ duration: 0.55, delay: origin.delay, ease: [0.16, 1, 0.3, 1] }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#FFC145]/30 blur-md"
          />

          {/* Expanding firecracker ring */}
          <motion.span
            initial={{ scale: 0.2, opacity: 0 }}
            animate={{ scale: [0.2, 2.6 * origin.scale], opacity: [0.8, 0] }}
            transition={{ duration: 0.72, delay: origin.delay, ease: [0.16, 1, 0.3, 1] }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-[#2DD4A0]/70"
          />

          {/* Radial sparks & confetti ribbons with gentle gravity drift */}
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
                  y: [0, ty * 0.72, ty + 34],
                  scale: [0.2, 1.1, 0.55],
                  opacity: [0, 1, 1, 0],
                  rotate: ray.spin,
                }}
                transition={{
                  duration: 1.05,
                  delay: origin.delay + (ray.id % 4) * 0.025,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  width: ray.shape === 'spark' ? ray.size * 2.4 : ray.shape === 'ribbon' ? ray.size * 1.4 : ray.size,
                  height: ray.shape === 'spark' ? 3 : ray.shape === 'ribbon' ? 5 : ray.size,
                  backgroundColor: ray.color,
                  borderRadius: ray.shape === 'ribbon' ? 2 : 999,
                  boxShadow: `0 0 8px ${ray.color}66`,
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
