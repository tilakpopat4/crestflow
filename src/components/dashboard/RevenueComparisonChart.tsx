import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Invoice } from "../../types";
import { CorbelCount, usePlotSize } from "./CorbelCount";
import type { RevenueSeriesMode } from "./CorbelRevenueTooltip";
import { RevenueChartEmptyState } from "./RevenueChartEmptyState";
import { RevenueChartHeader } from "./RevenueChartHeader";
import { RevenueScrubberColumns, fillY } from "./RevenueScrubberColumns";
import { buildMonthlyDataFromInvoices, formatCompact, formatCurrency } from "./chartUtils";
import "./corbel-revenue-chart.css";
import "./dashboard-hero-kpi.css";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const AXIS_STEPS = [
  250, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 25000,
  30000, 40000, 50000, 75000, 100000, 150000, 250000, 500000,
];

function computeAxisMax(values: number[]): number {
  const peak = Math.max(...values, 1000);
  const target = peak * 1.08;
  const step = AXIS_STEPS.find((s) => s * 4 >= target) ?? Math.ceil(target / 4);
  return step * 4;
}

interface RevenueComparisonChartProps {
  invoices?: Invoice[];
  freelanceStartDate?: string | null;
  workItems?: { date?: string | number; createdAt?: number | string; [key: string]: any }[];
  onNavigateToInvoices?: () => void;
}

/**
 * Corbel-inspired monochrome revenue chart adapted to live CrestFlow invoice data.
 * Uses DM Serif Display headings, Inter subheadings, Allo tabular numerals, and G2 curves.
 */
export function RevenueComparisonChart({
  invoices,
  freelanceStartDate,
  workItems,
  onNavigateToInvoices,
}: RevenueComparisonChartProps) {
  const reduce = useReducedMotion();
  const { data, hasData, hasPrevYearData } = useMemo(
    () => buildMonthlyDataFromInvoices(invoices, freelanceStartDate, workItems),
    [invoices, freelanceStartDate, workItems]
  );

  const [series, setSeries] = useState<RevenueSeriesMode>("now");
  const values = useMemo(() => data.map((point) => point[series]), [data, series]);

  const defaultPinned = useMemo(() => {
    for (let i = values.length - 1; i >= 0; i -= 1) {
      if ((values[i] ?? 0) > 0) return i;
    }
    return Math.max(0, data.length - 1);
  }, [values, data.length]);

  const [pinned, setPinned] = useState<number>(defaultPinned);
  const [shown, setShown] = useState<number>(defaultPinned);
  const [showTooltip, setShowTooltip] = useState(false);
  const [capKey, setCapKey] = useState(0);
  const [entered, setEntered] = useState(false);

  const [plotRef, plotSize] = usePlotSize<HTMLDivElement>();
  const colsRef = useRef<HTMLDivElement>(null);
  const btnsRef = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    setPinned((prev) => (prev < data.length ? prev : defaultPinned));
    setShown((prev) => (prev < data.length ? prev : defaultPinned));
  }, [data.length, defaultPinned]);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), reduce ? 0 : 950);
    return () => window.clearTimeout(timer);
  }, [reduce]);

  if (!hasData || data.length === 0) {
    return <RevenueChartEmptyState onNavigateToInvoices={onNavigateToInvoices} />;
  }

  const max = computeAxisMax(values);
  const totalAmount = values.reduce((sum, v) => sum + v, 0);
  const earningMonthsCount = values.filter((v) => v > 0).length;
  const avg = earningMonthsCount > 0 ? totalAmount / earningMonthsCount : 0;
  const firstPoint = data[0];
  const sinceLabel = firstPoint ? `Since ${firstPoint.shortMonth} ${firstPoint.year}` : "";

  const activeVal = values[shown] ?? 0;
  const activePoint = data[shown] ?? firstPoint;
  const H = plotSize.h || 236;
  const barTop = (H * fillY(activeVal, max)) / 100;
  const tipY = Math.max(-8, Math.min(H - 102, barTop - 104));

  const handleKeyNav = (idx: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const last = data.length - 1;
    const next =
      e.key === "ArrowRight"
        ? idx + 1
        : e.key === "ArrowLeft"
          ? idx - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : -1;
    if (next < 0 || next > last) return;
    e.preventDefault();
    setPinned(next);
    setShown(next);
    setShowTooltip(true);
    btnsRef.current[next]?.focus();
  };

  return (
    <div className="cf-cb-chart-shell flex flex-1 h-full flex-col">
      <RevenueChartHeader
        totalAmount={totalAmount}
        sinceLabel={sinceLabel}
        series={series}
        hasPrevYearData={hasPrevYearData}
        onSeriesChange={(next) => setSeries(next)}
      />

      <div className="relative flex-1 flex flex-col pb-6">
        <div ref={plotRef} className="relative flex-1 min-h-[11.5625rem] max-sm:min-h-[10.9375rem]">
          {/* Animated 5-line dashed Y-axis scale */}
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-12 max-sm:pl-10">
                <motion.i
                  className="cf-cb-grid-line block origin-left"
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.85, ease: EXPO, delay: 0.1 + i * 0.04 }}
                />
                <span className="cf-dash-allo-inside absolute left-0 -top-2 w-10 text-right text-[0.6875rem] font-medium text-zinc-400 max-sm:w-8">
                  <CorbelCount
                    value={max * (1 - i / 4)}
                    format={(n) => (n < 50 ? "₹0" : formatCompact(Math.round(n)))}
                    duration={0.7}
                  />
                </span>
              </div>
            ))}
          </div>

          {/* Semantic token baseline hairline marker */}
          <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0" aria-hidden="true">
            <line className="stroke-border-default stroke-bg-surface-raised" x1="0" y1="0" x2="100%" y2="0" />
          </svg>

          {/* Animated horizontal average reference line */}
          {avg > 0 && (
            <motion.div
              className="cf-cb-avg-line pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 max-sm:left-10"
              initial={reduce ? false : { opacity: 0, y: H }}
              animate={{ opacity: 1, y: H * (1 - avg / max) }}
              transition={
                reduce ? { duration: 0 } : { duration: 0.85, ease: EXPO, delay: entered ? 0.08 : 0.45 }
              }
              aria-hidden="true"
            >
              <span className="cf-cb-avg-badge cf-dash-allo-inside absolute -top-[1.375rem] right-0 text-[0.6875rem] font-semibold">
                avg {formatCompact(Math.round(avg))}
              </span>
            </motion.div>
          )}

          <RevenueScrubberColumns
            data={data}
            values={values}
            series={series}
            max={max}
            pinned={pinned}
            shown={shown}
            showTooltip={showTooltip}
            capKey={capKey}
            entered={entered}
            tipY={tipY}
            colsRef={colsRef}
            btnsRef={btnsRef}
            onHover={(idx) => {
              setShown(idx);
              setShowTooltip(true);
            }}
            onLeave={() => {
              setShown(pinned);
              setShowTooltip(false);
            }}
            onSelect={(idx) => {
              setPinned(idx);
              setShown(idx);
              setCapKey((k) => k + 1);
            }}
            onKeyNav={handleKeyNav}
          />
        </div>

        <p className="sr-only" aria-live="polite">
          {activePoint ? `${activePoint.shortMonth} ${activePoint.year}: ${formatCurrency(activeVal)}` : ""}
        </p>
      </div>
    </div>
  );
}

export default RevenueComparisonChart;
