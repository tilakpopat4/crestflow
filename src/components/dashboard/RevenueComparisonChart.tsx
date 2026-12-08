import React, { useId, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Invoice } from '../../types';
import {
  MonthDataPoint,
  buildMonthlyDataFromInvoices,
  formatCurrency,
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

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Interactive Fernly-inspired monthly revenue capsule bar chart (semantic tokens: stroke-border-default, stroke-bg-surface-raised).
 * Omits Y-axis number/gridline clutter and animates bars smoothly on click or header replay.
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
  const peakVal = Math.max(...months.map((m) => Math.max(m.now, m.prev)), 1);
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

      <div
        id={`plot-${chartId}`}
        role="region"
        aria-label={`Monthly revenue chart from ${months[0]?.month} to ${last?.month}`}
        onPointerLeave={() => setHovered(null)}
        className="relative h-52 sm:h-56"
      >
        {/* Clean Fernly-style Vertical Capsule Bars (no Y-axis numbers or gridlines) */}
        <div
          key={replaySeed}
          className="relative z-10 flex h-full items-end gap-2 sm:gap-3"
        >
          {months.map((p, i) => {
            const paidPct = p.now > 0 ? Math.max(24, Math.min(92, (p.now / peakVal) * 90)) : 0;
            const prevPct = p.prev > 0 ? Math.max(24, Math.min(92, (p.prev / peakVal) * 90)) : 0;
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
                <div className="relative h-full w-full max-w-[38px] flex items-end justify-center">
                  {paidPct === 0 && prevPct === 0 ? (
                    <motion.div
                      key={`empty-${p.year}-${p.month}-${isPulsing ? barPulse.tick : 0}`}
                      initial={reduced ? undefined : { scaleY: isPulsing ? 0.25 : 0 }}
                      animate={reduced ? undefined : { scaleY: 1 }}
                      transition={
                        isPulsing
                          ? { type: 'spring', stiffness: 360, damping: 24 }
                          : { duration: 0.45, ease: EASE_OUT, delay: 0.025 * i }
                      }
                      className="cf-dash-hatch h-10 w-full rounded-full transition-[filter] group-hover/bar:brightness-95"
                      style={{ transformOrigin: 'bottom' }}
                    />
                  ) : (
                    <>
                      {prevPct > 0 && p.prev > p.now && (
                        <motion.div
                          key={`prev-${p.year}-${p.month}-${isPulsing ? barPulse.tick : 0}`}
                          initial={reduced ? undefined : { scaleY: 0 }}
                          animate={reduced ? undefined : { scaleY: 1 }}
                          transition={{ duration: 0.45, ease: EASE_OUT, delay: isPulsing ? 0 : 0.025 * i }}
                          className="cf-dash-hatch absolute inset-x-0 bottom-0 min-h-10 rounded-full"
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
                          className={`relative z-[1] w-full min-h-10 rounded-full transition-colors duration-150 ${
                            isSelected ? 'bg-btn-primary-bg' : 'bg-btn-primary-hover group-hover/bar:bg-btn-primary-bg'
                          }`}
                          style={{ height: `${paidPct}%`, transformOrigin: 'bottom' }}
                        />
                      )}
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <RevenueScrubberColumns
          months={months}
          active={active}
          comparisonLabel={comparisonLabel}
          hasPrevYearData={hasPrevYearData}
        />
      </div>

      {/* X-Axis Month Labels */}
      <div
        aria-hidden="true"
        className="mt-3 flex gap-2 sm:gap-3 text-xs font-medium text-text-secondary tabular-figures cf-dash-allo-inside"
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
  );
}
