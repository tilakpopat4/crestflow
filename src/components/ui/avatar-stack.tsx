import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { resolveSkillIcon } from '@/lib/skillIcons';

export interface AvatarStackItem {
  id: string;
  label: string;
  shortLabel?: string;
  src?: string;
  bg?: string;
  fg?: string;
  fullBleed?: boolean;
}

export interface AvatarStackProps {
  items: AvatarStackItem[];
  dark?: boolean;
  size?: number;
  max?: number;
  className?: string;
}

function getFallbackShort(label: string): string {
  return (
    label
      .split(/[\s.-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || '?'
  );
}

/**
 * Seamless borderless AvatarStack displaying crisp vector skill icons resolved from
 * `/public/assets/skills/`. Shows only the first skill label by default; hovering (or
 * focusing/tapping) an icon swaps the label with a smooth transition, and leaving reverts to default.
 */
export const AvatarStack: React.FC<AvatarStackProps> = ({
  items,
  dark = false,
  size = 40,
  max = 5,
  className,
}) => {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const visible = items.slice(0, max);
  const overflowCount = Math.max(0, items.length - visible.length);
  const [activeIndex, setActiveIndex] = useState(0);

  const safeIndex = activeIndex < visible.length ? activeIndex : 0;
  const activeItem = visible[safeIndex];

  // Revert to the default first skill when clicking outside or pressing Escape.
  useEffect(() => {
    if (safeIndex === 0) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setActiveIndex(0);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveIndex(0);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [safeIndex]);

  const handleLeave = () => {
    setActiveIndex(0);
  };

  const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setActiveIndex(0);
    }
  };

  return (
    <div
      ref={rootRef}
      onMouseLeave={handleLeave}
      onBlur={handleBlur}
      className={cn('group/stack inline-flex flex-wrap items-center gap-3.5', className)}
      aria-label={`Skills: ${items.map((i) => i.label).join(', ')}`}
    >
      <div className="inline-flex items-center" role="tablist" aria-label="Skill icons">
        {visible.map((item, idx) => {
          const resolved = item.src ? null : resolveSkillIcon(item.label);
          const iconSrc = item.src || resolved?.src;
          const isFullBleed = item.fullBleed ?? resolved?.fullBleed ?? false;
          const bgColor = item.bg || resolved?.bg || (dark ? '#1B1B22' : '#111111');
          const fgColor = item.fg || '#F7F7F8';
          const isSelected = idx === safeIndex;

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={item.label}
              onMouseEnter={() => setActiveIndex(idx)}
              onFocus={() => setActiveIndex(idx)}
              onClick={() => setActiveIndex(idx)}
              style={{
                width: size,
                height: size,
                marginLeft: idx === 0 ? 0 : -10,
                zIndex: isSelected ? visible.length + 10 : visible.length - idx,
                backgroundColor: bgColor,
                color: fgColor,
                fontFamily: '"Allo", "Inter", system-ui, sans-serif',
                fontVariantNumeric: 'tabular-nums',
                WebkitFontSmoothing: 'antialiased',
              }}
              className={cn(
                'relative inline-flex shrink-0 items-center justify-center overflow-visible rounded-full border-0 p-0 text-[11px] font-bold tracking-tight select-none cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] before:content-[""] before:absolute before:-inset-[2px] before:rounded-full transition-[margin,transform,opacity] duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2',
                dark ? 'focus-visible:outline-[#F7F7F8]' : 'focus-visible:outline-[#111111]',
                idx > 0 && '[@media(hover:hover)_and_(pointer:fine)]:group-hover/stack:!ml-1.5 group-focus-within/stack:!ml-1.5',
                '[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:hover:scale-[1.06] hover:!z-30',
                isSelected && safeIndex !== 0 && 'scale-[1.06]',
                safeIndex !== 0 && !isSelected && 'opacity-75 [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-100',
              )}
            >
              {iconSrc ? (
                <span className="inline-flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                  <img
                    src={iconSrc}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    decoding="async"
                    style={{ shapeRendering: 'geometricPrecision' }}
                    className={cn(
                      'block select-none pointer-events-none',
                      isFullBleed
                        ? 'h-full w-full object-cover'
                        : 'h-[66%] w-[66%] object-contain',
                    )}
                  />
                </span>
              ) : (
                <span className="inline-flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                  {item.shortLabel || getFallbackShort(item.label)}
                </span>
              )}
            </button>
          );
        })}

        {overflowCount > 0 && (
          <span
            title={items
              .slice(max)
              .map((i) => i.label)
              .join(', ')}
            style={{
              width: size,
              height: size,
              marginLeft: -10,
              zIndex: 0,
              backgroundColor: dark ? '#1B1B22' : '#EFEFF1',
              color: dark ? '#A1A1AA' : '#52525B',
              fontFamily: '"Allo", "Inter", system-ui, sans-serif',
              fontVariantNumeric: 'tabular-nums',
            }}
            className="relative inline-flex shrink-0 items-center justify-center rounded-full border-0 text-[11px] font-semibold transition-[margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none group-hover/stack:!ml-1.5"
          >
            +{overflowCount}
          </span>
        )}
      </div>

      {/* Single interruptible active skill label: defaults to first skill, swaps instantly on hover, reverts on leave */}
      {activeItem && (
        <div
          aria-live="polite"
          className="relative flex min-h-[22px] min-w-[150px] items-center overflow-hidden"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${activeItem.id}-${safeIndex}`}
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'translate3d(0, 6px, 0)' }
              }
              animate={{ opacity: 1, transform: 'translate3d(0, 0, 0)' }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'translate3d(0, -6px, 0)' }
              }
              transition={
                reduceMotion
                  ? { duration: 0.01 }
                  : { duration: 0.16, ease: [0.23, 1, 0.32, 1] }
              }
              style={{
                color: dark ? '#F7F7F8' : '#111111',
                fontFamily: '"Allo", "Inter", system-ui, sans-serif',
              }}
              className="inline-block whitespace-nowrap text-[13px] font-medium tracking-[-0.01em]"
            >
              {activeItem.label}
            </motion.span>
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};

export default AvatarStack;
