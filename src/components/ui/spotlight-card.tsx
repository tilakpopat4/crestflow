import React, { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface GlowCardProps {
  children: ReactNode;
  className?: string;
  glowColor?: 'blue' | 'purple' | 'green' | 'red' | 'orange' | 'mono';
  size?: 'sm' | 'md' | 'lg';
  width?: string | number;
  height?: string | number;
  customSize?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onFocus?: () => void;
  style?: React.CSSProperties;
}

const GLOW_COLORS: Record<NonNullable<GlowCardProps['glowColor']>, [string, string, string]> = {
  blue: ['rgba(96, 165, 250, 0.9)', 'rgba(96, 165, 250, 0.34)', 'rgba(59, 130, 246, 0.14)'],
  purple: ['rgba(192, 132, 252, 0.9)', 'rgba(192, 132, 252, 0.34)', 'rgba(168, 85, 247, 0.14)'],
  green: ['rgba(45, 212, 160, 0.9)', 'rgba(45, 212, 160, 0.34)', 'rgba(45, 212, 160, 0.14)'],
  red: ['rgba(255, 45, 74, 0.92)', 'rgba(255, 45, 74, 0.36)', 'rgba(224, 0, 43, 0.15)'],
  orange: ['rgba(251, 146, 60, 0.9)', 'rgba(251, 146, 60, 0.34)', 'rgba(249, 115, 22, 0.14)'],
  mono: ['rgba(255, 255, 255, 0.78)', 'rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0.11)'],
};

const sizeMap = {
  sm: 'w-48 h-64',
  md: 'w-64 h-80',
  lg: 'w-80 h-96',
};

const SPOTLIGHT_STYLES = `
  .cf-glow-card {
    --glow-x: 50%;
    --glow-y: 50%;
    --glow-opacity: 0;
    --glow-border: rgba(255, 45, 74, 0.92);
    --glow-border-mid: rgba(255, 45, 74, 0.36);
    --glow-surface: rgba(224, 0, 43, 0.15);
    position: relative;
    isolation: isolate;
    border: 0;
  }

  /* Seamless edge-lit spotlight ring hugging the exact rounded boundary (no outer border seam) */
  .cf-glow-card::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    padding: 2px;
    pointer-events: none;
    z-index: 6;
    background: radial-gradient(
      340px circle at var(--glow-x) var(--glow-y),
      var(--glow-border) 0%,
      var(--glow-border-mid) 30%,
      rgba(255, 255, 255, 0.10) 56%,
      transparent 82%
    );
    mix-blend-mode: screen;
    -webkit-mask:
      linear-gradient(#000 0 0) content-box,
      linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask:
      linear-gradient(#000 0 0) content-box,
      linear-gradient(#000 0 0);
    mask-composite: exclude;
    opacity: var(--glow-opacity);
    transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1);
    will-change: opacity;
  }

  /* Delicate resting inner glass hairline painted OVER the image for subpixel-smooth edges */
  .cf-glow-card > .cf-glow-edge {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    z-index: 5;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
    transition: box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  /* Soft inner edge light spill following the cursor */
  .cf-glow-card > .cf-glow-inner {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    z-index: 3;
    background: radial-gradient(
      380px circle at var(--glow-x) var(--glow-y),
      var(--glow-surface),
      transparent 68%
    );
    opacity: var(--glow-opacity);
    transition: opacity 300ms cubic-bezier(0.22, 1, 0.36, 1);
    will-change: opacity;
  }

  @media (prefers-reduced-motion: reduce) {
    .cf-glow-card::before,
    .cf-glow-card > .cf-glow-inner,
    .cf-glow-card > .cf-glow-edge {
      transition: none;
      opacity: 0;
    }
  }
`;

let stylesInjected = false;

/**
 * Smooth rAF-lerped border spotlight card (card-relative coordinates, zero scroll jitter).
 */
export const GlowCard: React.FC<GlowCardProps> = ({
  children,
  className = '',
  glowColor = 'red',
  size = 'md',
  width,
  height,
  customSize = false,
  onClick,
  onMouseEnter,
  onFocus,
  style,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    if (!stylesInjected && typeof document !== 'undefined') {
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-cf-spotlight', 'true');
      styleEl.textContent = SPOTLIGHT_STYLES;
      document.head.appendChild(styleEl);
      stylesInjected = true;
    }
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const tick = () => {
    const el = cardRef.current;
    if (!el) {
      rafRef.current = null;
      return;
    }
    const cur = currentRef.current;
    const tgt = targetRef.current;
    cur.x += (tgt.x - cur.x) * 0.22;
    cur.y += (tgt.y - cur.y) * 0.22;
    el.style.setProperty('--glow-x', `${cur.x.toFixed(1)}px`);
    el.style.setProperty('--glow-y', `${cur.y.toFixed(1)}px`);

    const dist = Math.hypot(tgt.x - cur.x, tgt.y - cur.y);
    if (dist > 0.35 || activeRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      rafRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    targetRef.current.x = e.clientX - rect.left;
    targetRef.current.y = e.clientY - rect.top;
    if (!activeRef.current) {
      currentRef.current.x = targetRef.current.x;
      currentRef.current.y = targetRef.current.y;
      activeRef.current = true;
      el.style.setProperty('--glow-opacity', '1');
    }
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(tick);
    }
  };

  const handlePointerLeave = () => {
    activeRef.current = false;
    cardRef.current?.style.setProperty('--glow-opacity', '0');
  };

  const [borderCol, borderMidCol, surfaceCol] = GLOW_COLORS[glowColor] || GLOW_COLORS.mono;

  const inlineStyles: React.CSSProperties = {
    ['--glow-border' as string]: borderCol,
    ['--glow-border-mid' as string]: borderMidCol,
    ['--glow-surface' as string]: surfaceCol,
    backgroundColor: '#111111',
    border: 0,
    borderRadius: '28px',
    ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}),
    ...(height !== undefined ? { height: typeof height === 'number' ? `${height}px` : height } : {}),
    ...style,
  };

  return (
    <div
      ref={cardRef}
      data-glow
      style={inlineStyles}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        !customSize && sizeMap[size],
        !customSize && 'aspect-[3/4]',
        'cf-glow-card relative overflow-hidden shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)]',
        onClick &&
          'cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-2',
        className,
      )}
    >
      <div className="cf-glow-inner" aria-hidden="true" />
      <div className="cf-glow-edge" aria-hidden="true" />
      {children}
    </div>
  );
};

export default GlowCard;
