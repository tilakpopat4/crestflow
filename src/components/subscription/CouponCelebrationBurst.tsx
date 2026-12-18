import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

const PARTICLES = [
  { angle: -155, dist: 58, color: '#2DD4A0', size: 6, shape: 'dot' },
  { angle: -135, dist: 74, color: '#FFC145', size: 7, shape: 'rect' },
  { angle: -115, dist: 62, color: '#FF2D4A', size: 5, shape: 'dot' },
  { angle: -95, dist: 78, color: '#2DD4A0', size: 6, shape: 'spark' },
  { angle: -75, dist: 66, color: '#FFC145', size: 6, shape: 'dot' },
  { angle: -55, dist: 76, color: '#FF2D4A', size: 7, shape: 'rect' },
  { angle: -35, dist: 60, color: '#2DD4A0', size: 5, shape: 'spark' },
  { angle: -18, dist: 72, color: '#FFC145', size: 6, shape: 'dot' },
  { angle: 12, dist: 64, color: '#2DD4A0', size: 6, shape: 'rect' },
  { angle: 32, dist: 70, color: '#FF2D4A', size: 5, shape: 'dot' },
  { angle: 148, dist: 62, color: '#FFC145', size: 6, shape: 'spark' },
  { angle: 168, dist: 74, color: '#2DD4A0', size: 7, shape: 'rect' },
  { angle: -172, dist: 68, color: '#FF2D4A', size: 5, shape: 'dot' },
  { angle: -125, dist: 46, color: '#FFFFFF', size: 4, shape: 'spark' },
  { angle: -65, dist: 48, color: '#FFC145', size: 4, shape: 'spark' },
  { angle: -25, dist: 44, color: '#2DD4A0', size: 4, shape: 'dot' },
] as const;

interface CouponCelebrationBurstProps {
  burstKey: number;
}

/**
 * Minimal party-popper and firecracker burst shown once when a coupon code succeeds.
 */
export function CouponCelebrationBurst({ burstKey }: CouponCelebrationBurstProps) {
  const reduced = useReducedMotion();
  if (burstKey <= 0 || reduced) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-20"
    >
      {/* Subtle firecracker shockwave ring */}
      <motion.span
        initial={{ scale: 0.35, opacity: 0.7 }}
        animate={{ scale: 1.9, opacity: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="absolute w-10 h-10 rounded-full border border-[#2DD4A0]"
      />

      {PARTICLES.map((p, idx) => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.cos(rad) * p.dist;
        const ty = Math.sin(rad) * p.dist;
        return (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
            animate={{
              x: tx,
              y: ty + 10,
              scale: [0.2, 1.15, 0.6],
              opacity: [1, 1, 0],
              rotate: p.shape === 'rect' ? 140 : 60,
            }}
            transition={{
              duration: 0.68,
              delay: (idx % 4) * 0.02,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{
              width: p.shape === 'spark' ? p.size * 1.8 : p.size,
              height: p.shape === 'spark' ? 2 : p.size,
              backgroundColor: p.color,
              borderRadius: p.shape === 'rect' ? 2 : 999,
            }}
            className="absolute block"
          />
        );
      })}
    </div>
  );
}
