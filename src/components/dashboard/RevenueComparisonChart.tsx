import React, { useId, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Invoice } from '../../types';
import {
  MonthDataPoint,
  buildMonthlyDataFromInvoices,
  formatCurrency,
  formatCompact,
  calculateChange,
} from './chartUtils';
import { RevenueScrubberColumns } from './RevenueScrubberColumns';
import { RevenueChartEmptyState } from './RevenueChartEmptyState';
import { RevenueChartHeader } from './RevenueChartHeader';

interface RevenueComparisonChartProps {
  invoices?: Invoice[];
  freelanceStartDate?: string | null;
  workItems?: { date?: string | number; createdAt?: number | string; [key: string]: any }[];
  onNavigateToInvoices?: () => void;
}

const r = (n: number) => Math.round(n * 10) / 10;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Interactive minimalist monthly revenue bar chart (semantic tokens: stroke-border-default, stroke-bg-surface-raised).
 * Removes redundant chart chrome and animates bars smoothly on click or header replay.
 */
export default function RevenueComparisonChart({
  invoices = [],
  freelanceStartDate,
  workItems,
  onNavigateToInvoices,
}: RevenueComparisonChartProps) {
  const chartId = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const { data: months, hasData, hasPrevYearData } = useMemo(
    () => buildMonthlyDataFromInvoices(invoices, freelanceStartDate, workItems),
    [invoices, freelanceStartDate, workItems]
  );

  const [pinned, setPinned] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [replaySeed, setReplaySeed] = useState(0);
  const [barPulse, setBarPulse] = useState<{ index: number; tick: number } | null>(null);
  const end = months.length - 1;
  const active = hovered ?? pinned;

  if (!hasData || months.length === 0) {
    return <RevenueChartEmptyState onNavigateToInvoices={onNavigateToInvoices} />;
  }

  const comparisonLabel = hasPrevYearData ? 'year before' : 'invoiced';
  const maxVal = Math.max(...months.map((m) => Math.max(m.now, m.prev, 1000)));
  const MAX = Math.ceil((maxVal * 1.15) / 10000) * 10000 || 80000;
  const yAt = (v: number) => `${r(100 - (v / MAX) * 100)}%`;

  const totalNow = months.reduce((acc, m) => acc + m.now, 0);
  const totalPrev = months.reduce((acc, m) => acc + m.prev, 0);
  const overallChange = calculateChange(totalNow, totalPrev);
  const last = months[months.length - 1];

  const labelOf = (p: MonthDataPoint) => {
    const ch = calculateChange(p.now, p.prev);
    return `${p.month} ${p.year}: ${formatCurrency(p.now)}. ${p.prev ? `${comparisonLabel}: ${formatCurrency(p.prev)}.` : ''} ${ch >= 0 ? 'Up' : 'Down'} ${Math.abs(ch).toFixed(1)}%.`;
  };

  const handleBarClick = (i: number) => {
    setPinned((prev) => (prev === i ? null : i));
    setBarPulse((prev) => ({ index: i, tick: (prev?.tick ?? 0) + 1 }));
  };

  const handleReplay = () => {
    setPinned(null);
    setHovered(null);
    setReplaySeed((c) => c + 1);
  };

  const handleBarKeyDown = (i: number, event: React.KeyboardEvent<HTMLButtonElement>) => {
    const keyMap: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowUp: i + 1,
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      Home: 0,
      End: end,
    };
    if (event.key === 'Escape') {
      setPinned(null);
      setHovered(null);
      return;
    }
    const target = keyMap[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const clamped = Math.max(0, Math.min(end, target));
    setPinned(clamped);
    setBarPulse((prev) => ({ index: clamped, tick: (prev?.tick ?? 0) + 1 }));
    const sibling = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button[data-bar-col]')[clamped];
    sibling?.focus();
  };

  return (
    <div className="flex flex-col min-w-0">
      <RevenueChartHeader
        chartId={chartId}
        overallChange={overallChange}
        comparisonLabel={comparisonLabel}
        totalNow={totalNow}
        totalPrev={totalPrev}
        monthsCount={months.length}
        startMonthLabel={months[0] ? `${months[0].shortMonth} ${months[0].year}` : undefined}
        selectedMonth={active !== null ? months[active] : null}
        onReplay={handleReplay}
      />

      <div className="pl-11 pr-2 pb-1">
        <div
          id={`plot-${chartId}`}
          onPointerLeave={() => setHovered(null)}
          className="relative h-56 sm:h-64"
        >
          {/* Y-Axis Labels */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-full mr-2 flex flex-col justify-between text-right text-xs whitespace-nowrap text-text-secondary tabular-figures cf-dash-allo-inside"
          >
            <span className="-mt-2">{formatCompact(MAX)}</span>
            <span>{formatCompact(MAX * 0.75)}</span>
            <span>{formatCompact(MAX * 0.5)}</span>
            <span>{formatCompact(MAX * 0.25)}</span>
            <span className="-mb-2">₹0</span>
          </div>

          {/* Horizontal Gridlines & Clean Baseline */}
          <svg
            role="img"
            aria-label={`Monthly revenue chart from ${months[0]?.month} to ${last?.month}`}
            viewBox="0 0 600 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            <path d="M0 0H600M0 50H600M0 100H600M0 150H600" fill="none" strokeWidth="1" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" className="stroke-border-default" />
            <path d="M0 200H600" fill="none" strokeWidth="1" vectorEffect="non-scaling-stroke" className="stroke-border-default" />
          </svg>

          {/* Click-to-Animate Bar Columns */}
          <div
            key={replaySeed}
            className="relative z-10 flex h-full items-end gap-1.5 sm:gap-2 px-1"
          >
            {months.map((p, i) => {
              const paidPct = p.now > 0 ? Math.max(4, Math.min(100, (p.now / MAX) * 100)) : 0;
              const prevPct = p.prev > 0 ? Math.max(4, Math.min(100, (p.prev / MAX) * 100)) : 0;
              const isSelected = active === i;
              const isPulsing = barPulse?.index === i;
              const dimOthers = active !== null && !isSelected;

              return (
                <button
                  key={`${p.year}-${p.month}`}
                  type="button"
                  data-bar-col=""
                  aria-label={labelOf(p)}
                  aria-pressed={pinned === i}
                  onClick={() => handleBarClick(i)}
                  onPointerEnter={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                  onKeyDown={(e) => handleBarKeyDown(i, e)}
                  className={`group/bar relative flex h-full flex-1 items-end justify-center border-0 bg-transparent p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring rounded-lg transition-opacity duration-150 ${
                    dimOthers ? 'cf-dash-col-dim' : ''
                  }`}
                >
                  <div className="relative h-full w-full max-w-[36px] flex items-end justify-center">
                    {prevPct > 0 && p.prev > p.now && (
                      <motion.div
                        key={`prev-${p.year}-${p.month}-${isPulsing ? barPulse.tick : 0}`}
                        initial={reduced ? undefined : { scaleY: 0 }}
                        animate={reduced ? undefined : { scaleY: 1 }}
                        transition={{ duration: 0.45, ease: EASE_OUT, delay: isPulsing ? 0 : 0.025 * i }}
                        className="cf-dash-hatch absolute inset-x-0 bottom-0 rounded-t-[10px] rounded-b-[4px]"
                        style={{ height: `${prevPct}%`, transformOrigin: 'bottom' }}
                      />
                    )}
                    {paidPct > 0 && (
                      <motion.div
                        key={`paid-${p.year}-${p.month}-${isPulsing ? barPulse.tick : 0}`}
                        initial={reduced ? undefined : { scaleY: isPulsing ? 0.15 : 0 }}
                        animate={reduced ? undefined : { scaleY: 1 }}
                        transition={
                          isPulsing
                            ? { type: 'spring', stiffness: 360, damping: 24 }
                            : { duration: 0.55, ease: EASE_OUT, delay: 0.03 * i }
                        }
                        className={`relative z-[1] w-full rounded-t-[10px] rounded-b-[4px] transition-colors duration-150 ${
                          isSelected ? 'bg-btn-primary-bg' : 'bg-btn-primary-hover group-hover/bar:bg-btn-primary-bg'
                        }`}
                        style={{ height: `${paidPct}%`, transformOrigin: 'bottom' }}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <RevenueScrubberColumns
            months={months}
            active={active}
            yAt={yAt}
            comparisonLabel={comparisonLabel}
            hasPrevYearData={hasPrevYearData}
          />
        </div>

        {/* X-Axis Month Labels */}
        <div
          aria-hidden="true"
          className="mt-2.5 flex text-xs font-medium text-text-secondary tabular-figures cf-dash-allo-inside"
        >
          {months.map((p, i) => (
            <span
              key={`${p.year}-${p.month}-lbl`}
              className={`flex flex-1 min-w-0 justify-center whitespace-nowrap transition-colors ${
                active === i ? 'font-semibold text-text-primary' : ''
              }${months.length > 6 && (months.length - 1 - i) % 2 ? ' max-sm:invisible' : ''}`}
            >
              {p.shortMonth}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
