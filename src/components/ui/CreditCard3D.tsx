import React, { useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface CreditCard3DProps {
  children: ReactNode;
  background: string;
  borderRadius?: number;
  maxTilt?: number;
  glareOpacity?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Interactive 3D-tilting credit card shell with perspective transform, specular pointer sheen,
 * and smooth spring-back recovery on pointer leave.
 */
export const CreditCard3D: React.FC<CreditCard3DProps> = ({
  children,
  background,
  borderRadius = 26,
  maxTilt = 11,
  glareOpacity = 0.28,
  className = '',
  style,
}) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const isReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || isReducedMotion()) return;
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 2 * maxTilt;
    const rx = -(py - 0.5) * 2 * maxTilt;

    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div
      ref={frameRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={className}
      style={{ perspective: '950px', ...style }}
    >
      <div
        className="relative w-full h-full overflow-hidden will-change-transform"
        style={{
          borderRadius: `${borderRadius}px`,
          cornerShape: 'superellipse(1.5)',
          background,
          transformStyle: 'preserve-3d',
          transform: tilt.active
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale3d(1.015, 1.015, 1.015)`
            : 'rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
          transition: tilt.active
            ? 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
        } as CSSProperties}
      >
        {children}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{
            opacity: tilt.active ? glareOpacity : 0,
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.18) 38%, transparent 70%)`,
            mixBlendMode: 'overlay',
            transition: 'opacity 240ms ease',
          }}
        />
      </div>
    </div>
  );
};

export default CreditCard3D;
