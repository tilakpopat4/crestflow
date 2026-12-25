import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface AnimatedTestimonialItem {
  quote: string;
  name: string;
  designation: string;
  src?: string;
}

export interface AnimatedTestimonialsProps {
  testimonials: AnimatedTestimonialItem[];
  autoplay?: boolean;
  dark?: boolean;
  /** 'paper' adapts ink contrast for the matte warm-stone torn-paper footer. */
  tone?: 'auto' | 'paper';
  className?: string;
}

const CARD_ANGLES = [-7, 5, -4, 7, -5] as const;

function getFirstCharacter(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

/**
 * Clean, borderless AnimatedTestimonials deck (no divider line, arrows, or counter).
 * - Displays reviewer photo when provided, or the single first character of their name.
 * - Click/tap anywhere on the card (or swipe left/right on phones) to cycle reviews.
 * - Hovering gently cycles through reviews when multiple exist.
 */
export const AnimatedTestimonials: React.FC<AnimatedTestimonialsProps> = ({
  testimonials,
  autoplay = false,
  dark = false,
  tone = 'auto',
  className,
}) => {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const count = testimonials.length;
  const safeActive = count > 0 ? active % count : 0;

  const handleNext = useCallback(() => {
    if (count <= 1) return;
    setActive((prev) => (prev + 1) % count);
  }, [count]);

  const handlePrev = useCallback(() => {
    if (count <= 1) return;
    setActive((prev) => (prev - 1 + count) % count);
  }, [count]);

  // Cycle continuously while hovered (or when autoplay is explicitly enabled), pausing in hidden tabs.
  useEffect(() => {
    if (count <= 1 || reduced) return;
    if (!isHovered && !autoplay) return;
    const delay = isHovered ? 2400 : 5000;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      handleNext();
    }, delay);
    return () => window.clearInterval(interval);
  }, [autoplay, isHovered, count, reduced, handleNext]);

  const isPaper = tone === 'paper';
  const current = testimonials[safeActive];
  const ink = isPaper ? '#F7F7F8' : dark ? '#F7F7F8' : '#111111';
  const muted = isPaper ? '#F0EEEB' : dark ? '#A1A1AA' : '#52525B';
  const subtle = isPaper ? '#EBE9E5' : '#71717A';
  const fallbackBg = isPaper ? '#121215' : dark ? '#1B1B22' : '#E4E4E7';
  const cardShadow = isPaper
    ? '0 14px 28px rgba(11, 11, 14, 0.36)'
    : dark
      ? '0 10px 26px rgba(0,0,0,0.42)'
      : '0 10px 24px rgba(17,17,17,0.12)';

  if (count === 0 || !current) {
    return (
      <div
        className={cn(
          isPaper
            ? 'flex h-full min-h-[72px] sm:min-h-[120px] items-center justify-start py-2'
            : 'flex h-full min-h-[72px] sm:min-h-[240px] items-center justify-center px-2 py-4 sm:px-4',
          className,
        )}
        style={{ fontFamily: '"Allo", "Inter", system-ui, sans-serif' }}
      >
        <p
          className={isPaper ? 'text-xs font-medium tracking-[0.02em]' : 'text-xs font-medium'}
          style={{
            color: isPaper ? '#F0EEEB' : dark ? '#F7F7F8' : subtle,
            textShadow: !isPaper && dark ? '0 1px 12px rgba(0, 0, 0, 0.72)' : undefined,
          }}
        >
          No client reviews yet.
        </p>
      </div>
    );
  }

  return (
    <div
      role={count > 1 ? 'button' : undefined}
      tabIndex={count > 1 ? 0 : undefined}
      aria-label={count > 1 ? 'Client review. Click or press Enter for next review.' : 'Client review'}
      onClick={count > 1 ? handleNext : undefined}
      onKeyDown={
        count > 1
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
                e.preventDefault();
                handleNext();
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                handlePrev();
              }
            }
          : undefined
      }
      onMouseEnter={() => {
        if (count > 1) setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        isPaper
          ? 'flex h-full flex-col justify-center rounded-[22px] py-2 touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]'
          : 'flex h-full flex-col justify-center rounded-[22px] px-2 py-4 sm:px-4 touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]',
        count > 1 && 'cursor-pointer',
        className,
      )}
      style={{ fontFamily: '"Allo", "Inter", system-ui, sans-serif' }}
    >
      {/* Side-by-side compact layout on phones & desktop */}
      <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[152px_minmax(0,1fr)] sm:gap-6">
        {/* Stacked portrait card deck (supports swipe left/right when count > 1) */}
        <motion.div
          className="relative h-[126px] w-[100px] shrink-0 sm:h-[204px] sm:w-[152px] touch-pan-y select-none"
          drag={count > 1 ? 'x' : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragEnd={(_e, info) => {
            if (count <= 1) return;
            if (info.offset.x < -36 || info.velocity.x < -300) handleNext();
            else if (info.offset.x > 36 || info.velocity.x > 300) handlePrev();
          }}
        >
          <AnimatePresence initial={false}>
            {testimonials.map((item, index) => {
              const isActive = index === safeActive;
              const angle = CARD_ANGLES[index % CARD_ANGLES.length];
              const hasValidPhoto = Boolean(item.src) && !failedSrcs[item.src!];

              return (
                <motion.div
                  key={`${item.name}-${index}`}
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          transform: `translate3d(0, 0, 0) scale(0.92) rotate(${angle}deg)`,
                        }
                  }
                  animate={{
                    opacity: isActive ? 1 : 0.65,
                    zIndex: isActive ? count + 2 : count - index,
                    transform: isActive
                      ? 'translate3d(0, 0, 0) scale(1) rotate(0deg)'
                      : `translate3d(0, 0, 0) scale(0.93) rotate(${angle}deg)`,
                  }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          transform: `translate3d(0, 0, 0) scale(0.92) rotate(${angle}deg)`,
                        }
                  }
                  transition={
                    reduced
                      ? { duration: 0.12 }
                      : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
                  }
                  className={cn(
                    'absolute inset-0 origin-bottom overflow-hidden rounded-[18px] sm:rounded-[22px]',
                    isActive && 'will-change-transform',
                  )}
                  style={{
                    backgroundColor: fallbackBg,
                    boxShadow: cardShadow,
                  }}
                >
                  {hasValidPhoto ? (
                    <img
                      src={item.src}
                      alt={item.name}
                      draggable={false}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => {
                        if (!item.src) return;
                        setFailedSrcs((prev) => ({ ...prev, [item.src!]: true }));
                      }}
                      className="h-full w-full select-none object-cover object-center"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-4xl sm:text-6xl font-bold leading-none tracking-[-0.04em] select-none"
                      style={{ color: ink }}
                      aria-hidden="true"
                    >
                      {getFirstCharacter(item.name)}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {/* Name, designation, and interruptible composite-only quote reveal */}
        <div className="flex min-w-0 flex-col justify-center gap-2 sm:gap-3 py-0.5 sm:py-1">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={`${current.name}-${safeActive}`}
              initial={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'translate3d(0, 6px, 0)' }
              }
              animate={{ opacity: 1, transform: 'translate3d(0, 0, 0)' }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'translate3d(0, -6px, 0)' }
              }
              transition={
                reduced
                  ? { duration: 0.1 }
                  : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
              }
              className="space-y-2 sm:space-y-3"
            >
              <div>
                <h3
                  className="text-base sm:text-[19px] font-bold leading-tight tracking-[-0.02em] truncate"
                  style={{ color: ink }}
                >
                  {current.name}
                </h3>
                <p className="mt-0.5 text-xs truncate" style={{ color: subtle }}>
                  {current.designation}
                </p>
              </div>

              <p
                className="text-[13.5px] sm:text-[14px] leading-relaxed"
                style={{ color: muted }}
              >
                {current.quote}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default AnimatedTestimonials;
