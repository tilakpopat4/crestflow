"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

export type BarDatum = { label: string; value: number; meta?: string };

const PLOT_H = 190;
const CAP = 6;
const STAGGER = 0.04;
const GROW = { type: "spring", visualDuration: 0.45, bounce: 0 } as const;
const EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";

export interface BarChartProps {
  data: BarDatum[];
  max: number;
  ticks: number[];
  unit: string;
  suffix: string;
  label: string;
  className?: string;
  tickGutterClassName?: string;
  formatTick?: (tick: number) => string;
  formatTooltip?: (datum: BarDatum) => React.ReactNode;
  plotHeight?: number;
  showGridLines?: boolean;
  averageValue?: number;
  averageLabel?: string;
}

/**
 * Interactive bar chart with spring bar growth, roving keyboard focus, and tracking tooltip.
 */
export function BarChart({
  data, max, ticks, unit, suffix, label, className,
  tickGutterClassName = "w-6",
  formatTick = (t) => String(t),
  formatTooltip,
  plotHeight = PLOT_H,
  showGridLines = false,
  averageValue,
  averageLabel,
}: BarChartProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);
  const inView = useInView(plotRef, { once: true });
  const [active, setActive] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);

  const safeMax = max > 0 ? max : 1;
  const move = (i: number) => {
    const next = Math.min(Math.max(i, 0), data.length - 1);
    setFocusIndex(next);
    barRefs.current[next]?.focus();
  };
  const avgTop =
    averageValue && averageValue > 0 ? plotHeight - Math.min(1, averageValue / safeMax) * plotHeight : null;

  return (
    <div className={cn("flex w-[520px] max-w-full", className)}>
      <div
        aria-hidden
        className={cn("relative mr-3 shrink-0 text-right text-xs text-text-secondary tabular-nums", tickGutterClassName)}
        style={{ height: plotHeight }}
      >
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-0 -translate-y-1/2 leading-none"
            style={{ top: plotHeight - (t / safeMax) * plotHeight }}
          >
            {formatTick(t)}
          </span>
        ))}
      </div>

      <div className="flex-1 min-w-0">
        <div
          ref={plotRef}
          role="group"
          aria-label={label}
          className="relative flex"
          style={{ height: plotHeight }}
          onPointerLeave={(e) => { if (e.pointerType !== "touch") setActive(null); }}
        >
          {showGridLines && ticks.map((t) => (
            <div key={t} aria-hidden className="absolute inset-x-0 h-px bg-border-default" style={{ top: plotHeight - (t / safeMax) * plotHeight }} />
          ))}
          {avgTop !== null && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 z-[2] border-t border-dashed border-text-secondary/50" style={{ top: avgTop }}>
              {averageLabel && <span className="cf-cb-avg-badge absolute -top-5 right-0 text-[0.6875rem] font-semibold">{averageLabel}</span>}
            </div>
          )}
          {data.map((d, i) => (
            <Bar
              key={`${d.label}-${i}`}
              ref={(el) => { barRefs.current[i] = el; }}
              datum={d}
              fraction={Math.min(1, Math.max(0, d.value / safeMax))}
              plotHeight={plotHeight}
              index={i}
              started={inView}
              unit={unit}
              suffix={suffix}
              formatTooltip={formatTooltip}
              active={active === i}
              dimmed={active !== null && active !== i}
              tabIndex={i === focusIndex ? 0 : -1}
              onActivate={() => setActive(i)}
              onFocus={() => { setFocusIndex(i); setActive(i); }}
              onBlur={(e) => { if (!plotRef.current?.contains(e.relatedTarget as Node)) setActive(null); }}
              onKeyDown={(e) => {
                const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: data.length - 1 }[e.key];
                if (next === undefined) return;
                e.preventDefault();
                move(next);
              }}
            />
          ))}
        </div>
        <div aria-hidden className="mt-3 flex">
          {data.map((d, i) => (
            <span
              key={`${d.label}-${i}`}
              className={cn("flex-1 text-center text-sm transition-colors duration-150 ease-out", active === i ? "text-text-primary font-medium" : "text-text-secondary")}
            >
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Bar({
  ref, datum, fraction, plotHeight, index, started, unit, suffix, formatTooltip,
  active, dimmed, tabIndex, onActivate, onFocus, onBlur, onKeyDown,
}: {
  ref: (el: HTMLDivElement | null) => void;
  datum: BarDatum; fraction: number; plotHeight: number; index: number; started: boolean;
  unit: string; suffix: string; formatTooltip?: (d: BarDatum) => React.ReactNode;
  active: boolean; dimmed: boolean; tabIndex: number;
  onActivate: () => void; onFocus: () => void;
  onBlur: (e: React.FocusEvent) => void; onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const reduceMotion = useReducedMotion();
  const height = useMotionValue(0);
  const grown = useRef(false);
  const controls = useRef<AnimationPlaybackControls>(undefined);

  useEffect(() => {
    if (!started) return;
    const target = fraction * plotHeight;
    if (reduceMotion) height.jump(target);
    else controls.current = animate(height, target, { ...GROW, delay: grown.current ? 0 : index * STAGGER });
    grown.current = true;
  }, [started, fraction, plotHeight, index, reduceMotion, height]);

  useEffect(() => () => controls.current?.stop(), []);

  return (
    <div
      ref={ref}
      role="img"
      tabIndex={tabIndex}
      aria-label={`${datum.label}, ${datum.value} ${unit}`}
      className="relative flex-1 rounded-sm outline-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(e) => { if (e.pointerType !== "touch") onActivate(); }}
      onPointerDown={(e) => { if (e.pointerType === "touch") onActivate(); }}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    >
      <BarShape height={height} plotHeight={plotHeight} dimmed={dimmed} />
      <Tooltip height={height} visible={active}>
        {formatTooltip ? formatTooltip(datum) : (<><span className="font-semibold tabular-nums">{datum.value}</span> {suffix}</>)}
      </Tooltip>
    </div>
  );
}

function BarShape({ height, plotHeight, dimmed }: { height: MotionValue<number>; plotHeight: number; dimmed: boolean }) {
  const bodyH = Math.max(1, plotHeight - CAP);
  const body = useTransform(height, (h) => `scaleY(${Math.max(h - CAP, 0) / bodyH})`);
  const cap = useTransform(height, (h) => `translateY(${-Math.max(h - CAP - 1, 0)}px)`);
  const capOpacity = useTransform(height, (h) => (h < 0.5 ? 0 : 1));

  return (
    <div
      aria-hidden
      className={cn("absolute bottom-0 left-1/2 w-[min(calc(var(--cf-tune-bar-w,3rem)*var(--cf-geo-scale,1)),72%)] -translate-x-1/2 transition-opacity duration-150 ease-out", dimmed ? "opacity-40" : "opacity-100")}
      style={{ height: plotHeight }}
    >
      <motion.div className="absolute inset-x-0 bottom-0 origin-bottom bg-text-primary" style={{ height: bodyH, transform: body }} />
      <motion.div
        className="absolute inset-x-0 bottom-0 bg-text-primary"
        style={{
          height: CAP + 1,
          borderTopLeftRadius: "var(--cf-tune-bar-cap, 8px)",
          borderTopRightRadius: "var(--cf-tune-bar-cap, 8px)",
          transform: cap,
          opacity: capOpacity,
        }}
      />
    </div>
  );
}

function Tooltip({ height, visible, children }: { height: MotionValue<number>; visible: boolean; children: React.ReactNode }) {
  const transform = useTransform(height, (h) => `translate(-50%, ${-h - 8}px)`);
  return (
    <div aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 z-10">
      <motion.div style={{ transform }}>
        <div
          className={cn(
            "rounded-full bg-text-primary px-3 py-1.5 text-sm whitespace-nowrap text-bg-app transition-[opacity,translate] ease-out motion-reduce:transition-opacity",
            visible ? "translate-y-0 opacity-100 duration-100" : "translate-y-1 opacity-0 duration-75 motion-reduce:translate-y-0",
          )}
        >
          {children}
        </div>
      </motion.div>
    </div>
  );
}

const DEMO_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEMO_SETS = { "This week": [6.5, 7.2, 5.1, 8.4, 6, 2.3, 1.2], "Last week": [5.2, 6.1, 7.4, 4.8, 5.5, 3.1, 0.8] };

export default function BarChartDemo() {
  const [week, setWeek] = useState<keyof typeof DEMO_SETS>("This week");
  const values = DEMO_SETS[week];
  const data = DEMO_DAYS.map((label, i) => ({ label, value: values[i] }));
  return (
    <div className="flex w-[520px] max-w-full flex-col gap-6">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[15px] text-text-secondary">Focus hours</p>
          <p className="text-3xl font-semibold tracking-tight text-text-primary tabular-nums">{values.reduce((a, b) => a + b, 0).toFixed(1)} h</p>
        </div>
        <div className="relative flex rounded-full bg-bg-app p-1">
          <span aria-hidden className={cn("absolute top-1 bottom-1 left-1 w-[96px] rounded-full bg-bg-surface shadow-sm transition-transform duration-200 motion-reduce:transition-none", EASE, week === "Last week" && "translate-x-full")} />
          {(["This week", "Last week"] as const).map((w) => (
            <button key={w} type="button" aria-pressed={week === w} onClick={() => setWeek(w)} className={cn("relative h-9 w-[96px] rounded-full text-sm font-medium select-none", week === w ? "text-text-primary" : "text-text-secondary hover:text-text-primary")}>
              {w}
            </button>
          ))}
        </div>
      </div>
      <BarChart data={data} max={10} ticks={[0, 5, 10]} unit="hours" suffix="h" label={`Focus hours per day, ${week.toLowerCase()}`} />
    </div>
  );
}
