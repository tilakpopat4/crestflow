import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CorbelCount } from "./CorbelCount";
import type { RevenueSeriesMode } from "./CorbelRevenueTooltip";
import { formatCurrency } from "./chartUtils";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface RevenueChartHeaderProps {
  title?: string;
  eyebrow?: string;
  totalAmount: number;
  sinceLabel: string;
  series: RevenueSeriesMode;
  hasPrevYearData: boolean;
  onSeriesChange: (series: RevenueSeriesMode) => void;
}

/**
 * Header for Corbel-styled Revenue chart:
 * DM Serif Display heading, Inter eyebrow, Allo live odometer figure,
 * and sliding pill segmented toggle for Paid / Invoiced (/ Prev Year).
 */
export function RevenueChartHeader({
  title = "Net Revenue (INR)",
  eyebrow = "Monthly Earnings Trend",
  totalAmount,
  sinceLabel,
  series,
  hasPrevYearData,
  onSeriesChange,
}: RevenueChartHeaderProps) {
  const reduce = useReducedMotion();

  const items: { id: RevenueSeriesMode; label: string }[] = [
    { id: "now", label: "Paid" },
    { id: "invoiced", label: "Invoiced" },
    ...(hasPrevYearData ? [{ id: "prev" as const, label: "Last Year" }] : []),
  ];

  const activeIdx = Math.max(
    0,
    items.findIndex((item) => item.id === series)
  );

  const handleSegmentKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const nextIdx =
      (activeIdx + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[nextIdx];
    if (!next) return;
    onSeriesChange(next.id);
    const buttons = e.currentTarget.querySelectorAll("button");
    buttons[nextIdx]?.focus();
  };

  return (
    <header className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 shrink-0">
      <div className="min-w-0">
        <p className="cf-dash-allo-sub text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-zinc-500">
          {eyebrow}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="cf-dash-allo-heading text-[1.5rem] text-[#111111] sm:text-[1.75rem]">
            {title}
          </h2>
          <span className="cf-dash-allo-inside text-[0.84375rem] font-medium text-zinc-500">
            <strong className="cf-dash-allo-num font-semibold text-[#111111]">
              <CorbelCount value={totalAmount} format={formatCurrency} duration={0.9} />
            </strong>
            <span className="mx-1.5 text-zinc-300">·</span>
            <span className="cf-dash-hero-sub text-[0.78125rem]">{sinceLabel}</span>
          </span>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Revenue series view"
        onKeyDown={handleSegmentKey}
        className="cf-cb-seg cf-dash-allo-inside ml-auto"
      >
        <span
          className="pointer-events-none absolute inset-y-[3px] left-[3px]"
          style={{ width: `calc((100% - 6px) / ${items.length})` }}
          aria-hidden="true"
        >
          <motion.span
            className="cf-cb-seg-pill"
            initial={false}
            animate={{ x: `${activeIdx * 100}%` }}
            transition={reduce ? { duration: 0 } : { duration: 0.45, ease: EXPO }}
          />
        </span>

        {items.map((item) => {
          const isActive = item.id === series;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              data-active={isActive}
              onClick={() => onSeriesChange(item.id)}
              className="cf-cb-seg-btn"
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
