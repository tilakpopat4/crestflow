import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useActiveInViewport, useCachedChildRects } from './animationCache';

export interface TrueFocusProps {
  /** Space-separated words rendered as individually focusable tokens. */
  sentence: string;
  /** Blur radius (px) applied to unfocused words. */
  blurAmount?: number;
  /** Color of the 4-corner viewfinder brackets. */
  bracketColor?: string;
  /** Initial word index focused on mount. */
  initialIndex?: number;
  /** Auto-cycle interval (ms) when not hovered/focused; 0 disables cycling. */
  cycleIntervalMs?: number;
  /** Extra Tailwind/CSS classes applied to each word span. */
  wordClassName?: string;
  /** Outer wrapper className. */
  className?: string;
  /** Corner bracket leg size in px. */
  bracketSize?: number;
  /** Extra horizontal/vertical padding (px) around the active word inside the reticle. */
  reticlePaddingX?: number;
  reticlePaddingY?: number;
}

const CORNER_STYLE_BASE: React.CSSProperties = {
  position: 'absolute',
  pointerEvents: 'none',
};

/**
 * Camera-reticle focus typography: blurs inactive words and glides a GPU-accelerated
 * 4-corner viewfinder bracket between cached word coordinates on cycle or hover/tap.
 */
export const TrueFocus: React.FC<TrueFocusProps> = ({
  sentence,
  blurAmount = 3.5,
  bracketColor = '#111111',
  initialIndex = 0,
  cycleIntervalMs = 2200,
  wordClassName = '',
  className = '',
  bracketSize = 11,
  reticlePaddingX = 10,
  reticlePaddingY = 4,
}) => {
  const words = useMemo(() => sentence.trim().split(/\s+/), [sentence]);
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const isActive = useActiveInViewport(containerRef);
  const { rects, setItemRef } = useCachedChildRects(containerRef, words.length);

  const safeInitial = Math.min(Math.max(0, initialIndex), Math.max(0, words.length - 1));
  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    if (reduced || !isActive || cycleIntervalMs <= 0 || hoveredIndex !== null || words.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % words.length);
    }, cycleIntervalMs);
    return () => window.clearInterval(timer);
  }, [reduced, isActive, cycleIntervalMs, hoveredIndex, words.length]);

  const activeIndex = hoveredIndex ?? currentIndex;
  const activeRect = rects[activeIndex];

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => setHoveredIndex(null)}
      style={{ contain: 'layout style' }}
      className={`relative flex flex-wrap items-center justify-center gap-x-[0.42em] gap-y-2 px-5 py-2.5 select-none ${className}`}
    >
      {words.map((word, idx) => {
        const isFocused = reduced || idx === activeIndex;
        return (
          <span
            key={`${word}-${idx}`}
            ref={setItemRef(idx)}
            tabIndex={0}
            onMouseEnter={() => {
              setHoveredIndex(idx);
              setCurrentIndex(idx);
            }}
            onClick={() => {
              setHoveredIndex(idx);
              setCurrentIndex(idx);
            }}
            onFocus={() => {
              setHoveredIndex(idx);
              setCurrentIndex(idx);
            }}
            onBlur={() => setHoveredIndex(null)}
            style={{
              filter: isFocused ? 'blur(0px)' : `blur(${blurAmount}px)`,
              opacity: isFocused ? 1 : 0.45,
              willChange: reduced ? 'auto' : 'filter, opacity',
              backfaceVisibility: 'hidden',
              transform: 'translateZ(0)',
              transition: reduced
                ? 'none'
                : 'filter 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={`relative cursor-pointer rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/40 ${wordClassName}`}
          >
            {word}
          </span>
        );
      })}

      {/* 4-corner viewfinder bracket reticle gliding smoothly between cached word rects */}
      {!reduced && activeRect && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-10"
          initial={false}
          animate={{
            x: activeRect.x - reticlePaddingX,
            y: activeRect.y - reticlePaddingY,
            width: activeRect.width + reticlePaddingX * 2,
            height: activeRect.height + reticlePaddingY * 2,
            opacity: 1,
          }}
          transition={{
            type: 'spring',
            stiffness: 260,
            damping: 28,
            mass: 0.9,
          }}
          style={{ willChange: 'transform, width, height' }}
        >
          {/* Top-left corner */}
          <span
            style={{
              ...CORNER_STYLE_BASE,
              top: 0,
              left: 0,
              width: bracketSize,
              height: bracketSize,
              borderTop: `2px solid ${bracketColor}`,
              borderLeft: `2px solid ${bracketColor}`,
            }}
          />
          {/* Top-right corner */}
          <span
            style={{
              ...CORNER_STYLE_BASE,
              top: 0,
              right: 0,
              width: bracketSize,
              height: bracketSize,
              borderTop: `2px solid ${bracketColor}`,
              borderRight: `2px solid ${bracketColor}`,
            }}
          />
          {/* Bottom-left corner */}
          <span
            style={{
              ...CORNER_STYLE_BASE,
              bottom: 0,
              left: 0,
              width: bracketSize,
              height: bracketSize,
              borderBottom: `2px solid ${bracketColor}`,
              borderLeft: `2px solid ${bracketColor}`,
            }}
          />
          {/* Bottom-right corner */}
          <span
            style={{
              ...CORNER_STYLE_BASE,
              bottom: 0,
              right: 0,
              width: bracketSize,
              height: bracketSize,
              borderBottom: `2px solid ${bracketColor}`,
              borderRight: `2px solid ${bracketColor}`,
            }}
          />
        </motion.div>
      )}
    </div>
  );
};
