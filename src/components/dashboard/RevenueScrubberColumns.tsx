import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CorbelRevenueTooltip, type RevenueSeriesMode } from "./CorbelRevenueTooltip";
import { MonthDataPoint, formatCompact } from "./chartUtils";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function fillY(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 100;
  return (1 - Math.min(1, value / max)) * 100;
}

interface RevenueScrubberColumnsProps {
  data: MonthDataPoint[];
  values: number[];
  series: RevenueSeriesMode;
  max: number;
  pinned: number;
  shown: number;
  capKey: number;
  entered: boolean;
  tipY: number;
  colsRef: RefObject<HTMLDivElement | null>;
  btnsRef: RefObject<(HTMLButtonElement | null)[]>;
  onHover: (idx: number) => void;
  onLeave: () => void;
  onSelect: (idx: number) => void;
  onKeyNav: (idx: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
}

/**
 * Interactive hatched bars + gliding solid Corbel lens + floating dark tooltip.
 */
export function RevenueScrubberColumns({
  data,
  values,
  series,
  max,
  pinned,
  shown,
  capKey,
  entered,
  tipY,
  colsRef,
  btnsRef,
  onHover,
  onLeave,
  onSelect,
  onKeyNav,
}: RevenueScrubberColumnsProps) {
  const reduce = useReducedMotion();
  const totalCols = Math.max(1, data.length);
  const colWidthPct = `${100 / totalCols}%`;
  const activeVal = values[shown] ?? 0;
  const activePoint = data[shown] ?? data[0];

  const nearestIndex = (clientX: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(
      0,
      Math.min(totalCols - 1, Math.floor(((clientX - box.left) / box.width) * totalCols))
    );
  };

  const glide = reduce
    ? { duration: 0 }
    : entered
      ? { duration: 0.45, ease: EXPO }
      : { duration: 0.65, ease: EXPO, delay: 0.35 };

  return (
    <div
      ref={colsRef}
      role="group"
      aria-label="Monthly revenue columns. Hover, tap, or use arrow keys to inspect each month."
      style={{ gridTemplateColumns: `repeat(${totalCols}, minmax(0, 1fr))` }}
      className="absolute inset-y-0 left-12 right-0 grid max-sm:left-10"
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") {
          const idx = nearestIndex(e.clientX);
          if (idx !== shown) onHover(idx);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") onLeave();
      }}
      onClick={(e) => {
        const idx = nearestIndex(e.clientX);
        onSelect(idx);
      }}
    >
      {/* Gliding solid Corbel lens */}
      <motion.div
        className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
        style={{ width: colWidthPct }}
        initial={reduce ? false : { x: `${shown * 100}%`, opacity: 0 }}
        animate={{ x: `${shown * 100}%`, opacity: 1 }}
        transition={
          reduce
            ? { duration: 0 }
            : { x: glide, opacity: { duration: 0.25, delay: entered ? 0 : 0.3 } }
        }
        aria-hidden="true"
      >
        <span className="relative h-full w-[min(30px,68%)] overflow-hidden rounded-full">
          <motion.span
            className="cf-cb-lens absolute inset-0"
            initial={reduce ? false : { y: "100%" }}
            animate={{ y: `${fillY(activeVal, max)}%` }}
            transition={
              reduce
                ? { duration: 0 }
                : entered
                  ? { duration: 0.5, ease: EXPO }
                  : { duration: 0.75, ease: EXPO, delay: 0.25 }
            }
          >
            {activeVal > 0 && (
              <motion.span
                key={capKey}
                className="cf-cb-lens-dot absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full"
                initial={reduce ? false : { scale: capKey ? 1.8 : 1 }}
                animate={{ scale: 1 }}
                transition={reduce ? { duration: 0 } : { duration: 0.55, ease: BACK }}
              />
            )}
          </motion.span>
        </span>
      </motion.div>

      {/* Background hatched month columns */}
      {data.map((point, i) => {
        const val = values[i] ?? 0;
        const isActive = i === shown;
        return (
          <button
            key={`${point.shortMonth}-${point.year}`}
            ref={(el) => {
              if (btnsRef.current) btnsRef.current[i] = el;
            }}
            type="button"
            tabIndex={i === pinned ? 0 : -1}
            aria-label={`${point.month} ${point.year}: ${formatCompact(val)}`}
            onFocus={() => onHover(i)}
            onBlur={onLeave}
            onKeyDown={onKeyNav(i)}
            className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111]"
          >
            <span className="relative h-full w-[min(30px,68%)] overflow-hidden rounded-full">
              <motion.span
                className="cf-cb-hatch absolute inset-0"
                initial={reduce ? false : { y: "100%" }}
                animate={{ y: `${fillY(val, max)}%` }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : {
                        duration: entered ? 0.65 : 0.9,
                        ease: EXPO,
                        delay: (entered ? 0.04 : 0.12) + i * (entered ? 0.025 : 0.035),
                      }
                }
              />
            </span>
            <motion.span
              className={`cf-dash-allo-inside absolute -bottom-[26px] text-[11px] transition-colors ${
                isActive ? "font-semibold text-[#111111]" : "text-zinc-400"
              }`}
              initial={reduce ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduce ? { duration: 0 } : { duration: 0.4, delay: 0.18 + i * 0.02 }}
            >
              {point.shortMonth}
            </motion.span>
          </button>
        );
      })}

      {activePoint && (
        <CorbelRevenueTooltip
          point={activePoint}
          series={series}
          shown={shown}
          totalCols={totalCols}
          tipY={tipY}
          entered={entered}
        />
      )}
    </div>
  );
}
