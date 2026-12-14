import { motion, useReducedMotion } from "motion/react";
import { CorbelCount } from "./CorbelCount";
import { MonthDataPoint, calculateChange, formatCurrency } from "./chartUtils";

export type RevenueSeriesMode = "now" | "invoiced" | "prev";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface CorbelRevenueTooltipProps {
  point: MonthDataPoint;
  series: RevenueSeriesMode;
  shown: number;
  totalCols: number;
  tipY: number;
  entered: boolean;
}

/**
 * Floating dark G2 capsule tooltip that tracks the active lens horizontally
 * and flips alignment from left to right across columns without clipping.
 */
export function CorbelRevenueTooltip({
  point,
  series,
  shown,
  totalCols,
  tipY,
  entered,
}: CorbelRevenueTooltipProps) {
  const reduce = useReducedMotion();
  const colPct = `${100 / Math.max(1, totalCols)}%`;
  const edgeShift = 10 + (shown / Math.max(1, totalCols - 1)) * 80;
  const glide = reduce
    ? { duration: 0 }
    : entered
      ? { duration: 0.45, ease: EXPO }
      : { duration: 0.65, ease: EXPO, delay: 0.35 };

  const primaryVal = point[series];
  const primaryLabel =
    series === "now" ? "Paid" : series === "invoiced" ? "Invoiced" : "Last Year";
  const compVal = series === "invoiced" ? point.now : point.invoiced;
  const compLabel = series === "invoiced" ? "Paid" : "Invoiced";
  const delta = point.prev > 0 ? calculateChange(point.now, point.prev) : null;

  return (
    <motion.div
      className="pointer-events-none absolute left-0 top-0 z-[3]"
      style={{ width: colPct }}
      initial={reduce ? false : { x: `${shown * 100}%`, y: tipY + 6, opacity: 0, scale: 0.96 }}
      animate={{ x: `${shown * 100}%`, y: tipY, opacity: 1, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      transition={
        reduce
          ? { duration: 0 }
          : {
              x: glide,
              y: glide,
              opacity: { duration: 0.16 },
              scale: { duration: 0.18, ease: BACK },
            }
      }
      aria-hidden="true"
    >
      <motion.div
        className="cf-cb-tip cf-dash-allo-inside absolute left-1/2 top-0 min-w-[168px] px-3.5 py-2.5 text-xs"
        initial={false}
        animate={{ x: `-${edgeShift}%` }}
        transition={glide}
      >
        <p className="mb-1.5 flex items-center justify-between gap-3 font-semibold text-white">
          <span>
            {point.shortMonth} {point.year}
          </span>
        </p>
        <dl className="m-0 grid gap-1">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">{primaryLabel}</dt>
            <dd className="m-0 font-semibold text-white">
              <CorbelCount value={primaryVal} format={formatCurrency} duration={0.45} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">{compLabel}</dt>
            <dd className="m-0 font-medium text-zinc-200">
              <CorbelCount value={compVal} format={formatCurrency} duration={0.45} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">YoY</dt>
            <dd
              className={`m-0 font-semibold ${
                delta === null
                  ? "text-zinc-400"
                  : delta >= 0
                    ? "cf-cb-tip-up"
                    : "cf-cb-tip-down"
              }`}
            >
              {delta === null ? "—" : `${delta >= 0 ? "+" : "−"}${Math.abs(delta)}%`}
            </dd>
          </div>
        </dl>
      </motion.div>
    </motion.div>
  );
}
