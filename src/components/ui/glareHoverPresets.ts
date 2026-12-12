import type { CSSProperties, ReactNode } from 'react';

export interface GlareHoverProps {
  children: ReactNode;
  width?: string;
  height?: string;
  background?: string;
  borderRadius?: string;
  borderColor?: string;
  glareColor?: string;
  glareOpacity?: number;
  glareAngle?: number;
  glareSize?: number;
  softness?: number;
  variant?: 'streak' | 'twin' | 'sheen';
  blendMode?: 'screen' | 'normal' | 'overlay' | 'soft-light';
  rimGlint?: boolean;
  mode?: 'hover' | 'follow' | 'loop' | 'click';
  transitionDuration?: number;
  interval?: number;
  playOnce?: boolean;
  intro?: boolean;
  className?: string;
  style?: CSSProperties;
}

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const bump = (t: number, center: number, half: number) => {
  const distance = Math.abs(t - center);
  return distance >= half ? 0 : smootherstep(1 - distance / half);
};

const PROFILES: Record<'streak' | 'twin' | 'sheen', (t: number, softness: number) => number> = {
  streak: (t, softness) => bump(t, 0.5, 0.06 + 0.16 * softness) + 0.32 * bump(t, 0.5, 0.5),
  twin: (t, softness) =>
    bump(t, 0.36, 0.08 + 0.18 * softness) +
    0.85 * bump(t, 0.7, 0.03 + 0.06 * softness) +
    0.26 * bump(t, 0.5, 0.5),
  sheen: (t, softness) => 0.55 * bump(t, 0.5, 0.25 + 0.25 * softness) + 0.3 * bump(t, 0.5, 0.5),
};

export const buildGlareGradient = (
  color: string,
  opacity: number,
  variant: 'streak' | 'twin' | 'sheen',
  softness: number,
) => {
  const profile = PROFILES[variant] ?? PROFILES.streak;
  const stops = Array.from({ length: 33 }, (_, index) => {
    const t = index / 32;
    const alpha = Math.round(Math.min(1, profile(t, softness) * opacity) * 1000) / 10;
    return `color-mix(in srgb, ${color} ${alpha}%, transparent) ${(t * 100).toFixed(1)}%`;
  });
  return `linear-gradient(90deg, ${stops.join(', ')})`;
};

export const easeCos = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
