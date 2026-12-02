import React, { useCallback, useEffect, useRef, useState } from 'react';
import { startPendulumLoop, type PendulumBundle } from './pendulumPhysics';

export interface FallingLetterProps {
  /** Character rendered inline before dropping on hover/tap. */
  character?: string;
  /** CSS font-size override (inherits parent heading size when omitted). */
  fontSize?: string | number;
  /** Ink color for the letter. */
  color?: string;
  /** Optional extra classes on the character span. */
  className?: string;
  /** Resting tilt angle in degrees before dropping (default 30deg). */
  initialTiltDeg?: number;
  /** Length of the hanging string in px when tethered. */
  stringLength?: number;
  /** Element ("o") where the top of the string is anchored. */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Page container used as the coordinate space for physics. */
  boundsContainerRef?: React.RefObject<HTMLElement | null>;
  /** Horizontal line element acting as the hard floor boundary. */
  floorRef?: React.RefObject<HTMLElement | null>;
  /** Fires whenever fallen state toggles between static and hanging. */
  onFallChange?: (hasFallen: boolean) => void;
  /** Incrementing this counter restores the letter to its inline slot. */
  resetSignal?: number;
}

/**
 * Renders an inline hero character ("N") tilted at ~30deg that drops on hover
 * (or tap on touch devices) while tethered by an SVG string anchored to the
 * preceding "o", swinging smoothly via GSAP ticker and hanging at an angle.
 */
export const FallingLetter: React.FC<FallingLetterProps> = ({
  character = 'N',
  fontSize,
  color = '#111111',
  className = '',
  initialTiltDeg = 30,
  stringLength = 128,
  anchorRef,
  boundsContainerRef,
  floorRef,
  onFallChange,
  resetSignal = 0,
}) => {
  const placeholderRef = useRef<HTMLSpanElement>(null);
  const letterRef = useRef<HTMLSpanElement>(null);
  const stringPathRef = useRef<SVGPathElement>(null);
  const knotPinRef = useRef<SVGGElement>(null);
  const physicsRef = useRef<PendulumBundle | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const [hasFallen, setHasFallen] = useState(false);

  const getBounds = useCallback(() => {
    const containerRect = boundsContainerRef?.current?.getBoundingClientRect();
    const w = containerRect ? containerRect.width : window.innerWidth;
    const leftOffset = containerRect ? containerRect.left : 0;
    const topOffset = containerRect ? containerRect.top : 0;
    const floorRect = floorRef?.current?.getBoundingClientRect();
    const floorY = floorRect ? floorRect.top - topOffset : window.innerHeight;
    return { w, leftOffset, topOffset, floorY };
  }, [boundsContainerRef, floorRef]);

  const cleanupPhysics = useCallback(() => {
    dragCleanupRef.current?.();
    dragCleanupRef.current = null;
    physicsRef.current?.destroy();
    physicsRef.current = null;
  }, []);

  const resetLetter = useCallback(() => {
    cleanupPhysics();
    const el = letterRef.current;
    if (el) {
      el.style.position = '';
      el.style.left = '';
      el.style.top = '';
      el.style.width = '';
      el.style.height = '';
      el.style.transform = `rotate(${initialTiltDeg}deg)`;
      el.style.transformOrigin = '18% 82%';
      el.style.willChange = '';
      el.style.zIndex = '';
    }
    setHasFallen(false);
    onFallChange?.(false);
  }, [cleanupPhysics, initialTiltDeg, onFallChange]);

  useEffect(() => {
    if (resetSignal > 0) resetLetter();
  }, [resetSignal, resetLetter]);

  const triggerFall = useCallback(() => {
    if (hasFallen || physicsRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const slot = placeholderRef.current;
    const el = letterRef.current;
    if (!slot || !el) return;

    const { w, leftOffset, topOffset, floorY } = getBounds();
    const rect = slot.getBoundingClientRect();
    const originX = rect.left - leftOffset;
    const originY = rect.top - topOffset;
    const anchorRect = anchorRef?.current?.getBoundingClientRect();
    const anchorX = anchorRect ? anchorRect.left - leftOffset + anchorRect.width * 0.52 : originX - 8;
    const anchorY = anchorRect ? anchorRect.top - topOffset + anchorRect.height * 0.81 : originY + rect.height * 0.81;

    el.style.position = 'absolute';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.transformOrigin = '50% 50%';
    el.style.willChange = 'transform';
    el.style.zIndex = '40';

    setHasFallen(true);
    onFallChange?.(true);

    requestAnimationFrame(() => {
      if (!letterRef.current) return;
      physicsRef.current = startPendulumLoop(
        {
          w,
          floorY,
          originX,
          originY,
          rectWidth: rect.width,
          rectHeight: rect.height,
          anchorX,
          anchorY,
          initialTiltDeg,
          stringLength,
        },
        letterRef.current,
        stringPathRef,
        knotPinRef
      );
    });
  }, [anchorRef, getBounds, hasFallen, initialTiltDeg, onFallChange, stringLength]);

  const handlePointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!hasFallen) {
      e.preventDefault();
      triggerFall();
      return;
    }

    const bundle = physicsRef.current;
    if (!bundle) return;

    e.preventDefault();
    const toLocal = (clientX: number, clientY: number) => {
      const { w, leftOffset, topOffset, floorY } = getBounds();
      return {
        x: Math.max(8, Math.min(w - 8, clientX - leftOffset)),
        y: Math.max(8, Math.min(floorY - 8, clientY - topOffset)),
      };
    };

    const start = toLocal(e.clientX, e.clientY);
    bundle.dragging = true;
    bundle.dragX = start.x;
    bundle.dragY = start.y;

    const onMove = (ev: PointerEvent) => {
      const pt = toLocal(ev.clientX, ev.clientY);
      bundle.dragX = pt.x;
      bundle.dragY = pt.y;
    };

    const onEnd = () => {
      bundle.dragging = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      dragCleanupRef.current = null;
    };

    dragCleanupRef.current?.();
    dragCleanupRef.current = onEnd;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  useEffect(() => {
    if (!hasFallen) return;
    const handleResize = () => {
      const bundle = physicsRef.current;
      if (!bundle) return;
      const { w, floorY } = getBounds();
      bundle.w = w;
      bundle.floorY = floorY;
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [getBounds, hasFallen]);

  useEffect(() => () => cleanupPhysics(), [cleanupPhysics]);

  return (
    <span
      ref={placeholderRef}
      className="relative inline-block align-baseline select-none"
      style={{ fontSize, color }}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') triggerFall();
      }}
    >
      <span aria-hidden="true" className={hasFallen ? 'invisible' : 'hidden'}>
        {character}
      </span>

      {hasFallen && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-30 overflow-visible"
          width="1"
          height="1"
        >
          <path
            ref={stringPathRef}
            fill="none"
            stroke="#52525B"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <g ref={knotPinRef}>
            {/* Pin cap hugging the lower edge of "o" + stem + eyelet ring */}
            <rect x="-3.4" y="-1.6" width="6.8" height="2" rx="1" fill="#111111" />
            <line x1="0" y1="0.4" x2="0" y2="3.1" stroke="#111111" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="0" cy="4.4" r="2.2" fill="#FFFFFF" stroke="#111111" strokeWidth="1.35" />
          </g>
        </svg>
      )}

      <span
        ref={letterRef}
        role={hasFallen ? undefined : 'button'}
        tabIndex={hasFallen ? -1 : 0}
        aria-label={hasFallen ? undefined : `Drop hanging letter ${character}`}
        onPointerDown={handlePointerDown}
        onKeyDown={(e) => {
          if (!hasFallen && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            triggerFall();
          }
        }}
        className={`inline-flex items-center justify-center rounded-xs leading-none select-none touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
          hasFallen ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
        } ${className}`}
        style={{
          fontSize,
          color,
          transform: hasFallen ? undefined : `rotate(${initialTiltDeg}deg)`,
          transformOrigin: hasFallen ? '50% 50%' : '18% 82%',
        }}
      >
        {character}
      </span>
    </span>
  );
};
