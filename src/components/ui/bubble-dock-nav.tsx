import React, { useRef, useState, type ReactNode } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { motion } from 'motion/react';
import { ChevronUp, Lock, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DOCK_SPRING, useDockPillMotion } from './use-dock-pill-motion';
import './bubble-dock-nav.css';

export interface BubbleDockNavItem<T extends string = string> {
  id: T;
  label: string;
  icon: LucideIcon;
  locked?: boolean;
  badge?: string;
}

export interface BubbleDockNavProps<T extends string = string> {
  items: readonly BubbleDockNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  trailing?: ReactNode;
  isCollapsed?: boolean;
  onExpand?: () => void;
  className?: string;
}

/**
 * Backgroundless centered floating G2-bubble navigation dock combining ObsidianUI
 * continuous spring hover gliding and Corbel asymmetric clipPath active pill motion.
 */
export function BubbleDockNav<T extends string>({
  items,
  activeId,
  onSelect,
  trailing,
  isCollapsed = false,
  onExpand,
  className,
}: BubbleDockNavProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<T | null>(null);
  const { reduced, clipPath, op, hx, hw, ho } = useDockPillMotion(
    trackRef,
    activeId,
    hoveredId,
    isCollapsed,
  );

  const activeItem = items.find((item) => item.id === activeId);

  const renderButtonRow = (isOverlay: boolean) =>
    items.map((item) => {
      const Icon = item.icon;
      const isActive = item.id === activeId && !item.locked;

      const inner = (
        <>
          <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span className="hidden md:inline-block whitespace-nowrap leading-none">
            {item.label}
          </span>
          {item.locked && item.badge && (
            <span className="hidden lg:inline-flex items-center gap-1 ml-0.5 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider cf-bubble-g2-chip">
              <Lock className="h-2.5 w-2.5" strokeWidth={2.2} aria-hidden="true" />
              <span>{item.badge}</span>
            </span>
          )}
          {item.locked && (
            <Lock
              className="lg:hidden h-2.5 w-2.5 shrink-0"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          )}
        </>
      );

      const baseClass =
        'relative inline-flex items-center justify-center gap-2 whitespace-nowrap h-10 px-3.5 md:px-4 text-[13px] font-medium select-none cf-bubble-g2-pill';

      if (isOverlay) {
        return (
          <span key={item.id} className={baseClass} aria-hidden="true">
            {inner}
          </span>
        );
      }

      return (
        <TooltipPrimitive.Root key={item.id}>
          <TooltipPrimitive.Trigger asChild>
            <motion.button
              type="button"
              data-dock-tab={item.id}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                item.locked
                  ? `${item.label} (Paid Pro subscription required)`
                  : item.label
              }
              whileTap={reduced ? undefined : { scale: 0.96 }}
              onClick={() => onSelect(item.id)}
              onPointerEnter={() => setHoveredId(item.id)}
              onFocus={() => setHoveredId(item.id)}
              className={cn(
                baseClass,
                'cf-bubble-g2-btn z-[1] cursor-pointer transition-colors duration-150',
                isActive
                  ? 'text-[var(--cf-dock-ink)]'
                  : 'cf-bubble-g2-inactive-text text-[var(--cf-dock-muted)] hover:text-[var(--cf-dock-ink)]',
              )}
            >
              {inner}
            </motion.button>
          </TooltipPrimitive.Trigger>
          <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
              side="top"
              sideOffset={10}
              className="md:hidden cf-bubble-g2-layer cf-bubble-g2-tip z-50 px-3 py-1.5 text-xs font-semibold pointer-events-none"
            >
              {item.locked ? `${item.label} (${item.badge || 'PRO'})` : item.label}
            </TooltipPrimitive.Content>
          </TooltipPrimitive.Portal>
        </TooltipPrimitive.Root>
      );
    });

  return (
    <TooltipPrimitive.Provider delayDuration={240}>
      <nav
        aria-label="Primary navigation"
        className={cn(
          'cf-bubble-g2-scope pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex max-w-[calc(100vw-1rem)] justify-center pb-[env(safe-area-inset-bottom)]',
          className,
        )}
      >
        {isCollapsed ? (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={reduced ? undefined : { y: -3, scale: 1.02 }}
            transition={DOCK_SPRING}
            className="pointer-events-auto inline-flex items-center gap-2 cf-bubble-g2-dock"
          >
            {onExpand && (
              <button
                type="button"
                onClick={onExpand}
                aria-label="Expand sidebar"
                title="Show navigation dock"
                className="inline-flex items-center gap-2 h-10 px-4 text-[13px] font-semibold cursor-pointer cf-bubble-g2-pill cf-bubble-g2-btn cf-bubble-g2-active"
              >
                <span>{activeItem?.label || 'Menu'}</span>
                <ChevronUp className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={reduced ? undefined : { y: -3 }}
            transition={DOCK_SPRING}
            className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 p-1 cf-bubble-g2-dock max-w-full"
          >
            <div
              className="cf-bubble-noscroll min-w-0 max-md:overflow-x-auto md:overflow-visible cf-bubble-g2-pill"
              onPointerLeave={() => setHoveredId(null)}
            >
              <div ref={trackRef} className="relative flex w-max items-center gap-1 p-0.5">
                <motion.span
                  aria-hidden="true"
                  style={{ x: hx, width: hw, opacity: ho }}
                  className="pointer-events-none absolute left-0 top-0.5 h-10 z-0 cf-bubble-g2-hover"
                />
                {renderButtonRow(false)}
                <motion.span
                  aria-hidden="true"
                  style={{ clipPath, opacity: op }}
                  className="pointer-events-none absolute inset-0 z-[2] flex items-center gap-1 p-0.5 cf-bubble-g2-active"
                >
                  {renderButtonRow(true)}
                </motion.span>
              </div>
            </div>

            {trailing && (
              <div className="flex items-center gap-1.5 shrink-0">{trailing}</div>
            )}
          </motion.div>
        )}
      </nav>
    </TooltipPrimitive.Provider>
  );
}
