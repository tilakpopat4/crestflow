import React, { useState, useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Invoice } from '../../types';
import { 
  MonthDataPoint, 
  buildMonthlyDataFromInvoices, 
  formatCurrency, 
  formatCompact, 
  calculateChange 
} from './chartUtils';
import { RevenueComparisonTable } from './RevenueComparisonTable';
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

/**
 * Interactive monthly revenue comparison line chart.
 * Renders live monthly earnings and comparisons from user invoices starting from
 * when the freelancer started work up to the current date.
 * When an account is new with no invoice revenue, renders a clean empty state.
 * Strictly adheres to GEMINI.md design standards: slate neutrals, graphite surfaces, no green.
 */
export default function RevenueComparisonChart({
  invoices = [],
  freelanceStartDate,
  workItems,
  onNavigateToInvoices,
}: RevenueComparisonChartProps) {
  const chartId = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const { data: months, hasData, hasPrevYearData } = React.useMemo(
    () => buildMonthlyDataFromInvoices(invoices, freelanceStartDate, workItems),
    [invoices, freelanceStartDate, workItems]
  );

  const [shown, setShown] = useState({ now: true, prev: true });
  const toggle = (key: 'now' | 'prev') => setShown((prev) => ({ ...prev, [key]: !prev[key] }));

  const [active, setActive] = useState<number | null>(null);
  const [point, setPoint] = useState(months.length - 1);
  const end = months.length - 1;

  const [tableOpen, setTableOpen] = useState(false);

  // If new account has no paid or invoiced records, render clean zero-state without mock numbers
  if (!hasData || months.length === 0) {
    return <RevenueChartEmptyState onNavigateToInvoices={onNavigateToInvoices} />;
  }

  const comparisonLabel = hasPrevYearData ? 'year before' : 'invoiced';

  // Dynamic maximum rounded to a clean increment
  const maxVal = Math.max(...months.map((m) => Math.max(m.now, m.prev, 1000)));
  const MAX = Math.ceil((maxVal * 1.15) / 10000) * 10000 || 80000;

  const yAt = (v: number) => `${r(100 - (v / MAX) * 100)}%`;
  const left = (i: number) => `${r(((i + 0.5) / months.length) * 100)}%`;

  const totalNow = months.reduce((acc, m) => acc + m.now, 0);
  const totalPrev = months.reduce((acc, m) => acc + m.prev, 0);
  const overallChange = calculateChange(totalNow, totalPrev);
  const last = months[months.length - 1];

  const label = (p: MonthDataPoint) => {
    const ch = calculateChange(p.now, p.prev);
    return `${p.month} ${p.year}: ${formatCurrency(p.now)}. ${p.prev ? `${comparisonLabel}: ${formatCurrency(p.prev)}.` : ''} ${ch >= 0 ? 'Up' : 'Down'} ${Math.abs(ch).toFixed(1)}%.`;
  };

  const pick = (i: number) => {
    setPoint(i);
    setActive(i);
  };

  const onScrubMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    pick(Math.max(0, Math.min(end, Math.floor(((event.clientX - box.left) / box.width) * (end + 1)))));
  };

  const onScrubLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    setActive(event.currentTarget.matches(':focus-visible') ? point : null);
  };

  const onScrubFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.matches(':focus-visible')) setActive(point);
  };

  const onScrubKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const keyMap: Record<string, number> = {
      ArrowRight: point + 1,
      ArrowUp: point + 1,
      ArrowLeft: point - 1,
      ArrowDown: point - 1,
      Home: 0,
      End: end,
    };
    if (event.key === 'Escape') setActive(null);
    const to = keyMap[event.key];
    if (to === undefined) return;
    event.preventDefault();
    pick(Math.max(0, Math.min(end, to)));
  };

  return (
    <div className="flex flex-col min-w-0">
      <RevenueChartHeader
        chartId={chartId}
        overallChange={overallChange}
        comparisonLabel={comparisonLabel}
        totalNow={totalNow}
        totalPrev={totalPrev}
        shown={shown}
        toggle={toggle}
        hasPrevYearData={hasPrevYearData}
        monthsCount={months.length}
        startMonthLabel={months[0] ? `${months[0].shortMonth} ${months[0].year}` : undefined}
      />

      {/* SVG Plot & Scrubber */}
      <div className="pl-11 pr-2">
        <div
          id={`plot-${chartId}`}
          data-off-now={shown.now ? undefined : ''}
          data-off-prev={shown.prev ? undefined : ''}
          className="group/plot relative h-56 sm:h-64"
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

          {/* Architectural Slim G2 Columns (Hatched comparison + Solid Paid) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-end gap-1.5 sm:gap-2 px-1"
          >
            {months.map((p, i) => {
              const paidPct = p.now > 0 ? Math.max(4, Math.min(100, (p.now / MAX) * 100)) : 0;
              const prevPct = p.prev > 0 ? Math.max(4, Math.min(100, (p.prev / MAX) * 100)) : 0;
              const isSelected = active === i;
              const dimOthers = active !== null && !isSelected;

              return (
                <div
                  key={`bar-${p.year}-${p.month}`}
                  className={`flex-1 h-full flex items-end justify-center transition-opacity duration-150 ${
                    dimOthers ? 'cf-dash-col-dim' : ''
                  }`}
                >
                  <div className="relative h-full w-full max-w-[36px] flex items-end justify-center">
                    {shown.prev && prevPct > 0 && (
                      <motion.div
                        initial={reduced ? undefined : { scaleY: 0 }}
                        animate={reduced ? undefined : { scaleY: 1 }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.02 * i }}
                        className="cf-dash-hatch absolute inset-x-0 bottom-0 rounded-t-[10px] rounded-b-[4px]"
                        style={{ height: `${prevPct}%`, transformOrigin: 'bottom' }}
                      />
                    )}
                    {shown.now && (
                      <motion.div
                        initial={reduced ? undefined : { scaleY: 0 }}
                        animate={reduced ? undefined : { scaleY: 1 }}
                        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.03 * i }}
                        className={`relative z-[1] w-full transition-colors duration-150 ${
                          paidPct > 0
                            ? `rounded-t-[10px] rounded-b-[4px] ${
                                isSelected ? 'bg-btn-primary-bg' : 'bg-btn-primary-hover'
                              }`
                            : `h-[2px] rounded-full ${isSelected ? 'bg-text-primary' : 'bg-border-default'}`
                        }`}
                        style={paidPct > 0 ? { height: `${paidPct}%`, transformOrigin: 'bottom' } : { transformOrigin: 'bottom' }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <svg
            role="img"
            aria-label={`Monthly revenue comparison chart from ${months[0]?.month} to ${last?.month}`}
            viewBox="0 0 600 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            <path d="M0 0H600M0 50H600M0 100H600M0 150H600" fill="none" strokeWidth="1" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" className="stroke-border-default" />
            <path d="M0 200H600" fill="none" strokeWidth="1" vectorEffect="non-scaling-stroke" className="stroke-border-default" />
          </svg>

          {last && last.now > 0 && (
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible group-data-off-now/plot:hidden">
              <circle cx={left(months.length - 1)} cy={yAt(last.now)} r="4" strokeWidth="2" className="fill-accent-critical stroke-bg-surface-raised group-has-[[data-active]]/plot:hidden" />
            </svg>
          )}

          {/* Interactive Scrubbing Columns & Tooltip */}
          <RevenueScrubberColumns
            months={months}
            active={active}
            yAt={yAt}
            comparisonLabel={comparisonLabel}
            hasPrevYearData={hasPrevYearData}
          />

          {/* Accessible Scrubber Slider Overlay */}
          <div
            id={`scrub-${chartId}`}
            role="slider"
            tabIndex={0}
            aria-label="Revenue by month scrubber. Use arrow keys to explore each month."
            aria-valuemin={1}
            aria-valuemax={months.length}
            aria-valuenow={point + 1}
            aria-valuetext={label(months[point])}
            onPointerDown={onScrubMove}
            onPointerMove={onScrubMove}
            onPointerLeave={onScrubLeave}
            onFocus={onScrubFocus}
            onBlur={() => setActive(null)}
            onKeyDown={onScrubKey}
            className="absolute inset-0 cursor-crosshair touch-pan-y rounded-md focus:outline-none"
          />
        </div>

        {/* X-Axis Month Abbreviations dynamically distributed */}
        <div
          aria-hidden="true"
          className="mt-2.5 flex text-xs font-medium text-text-secondary tabular-figures cf-dash-allo-inside"
        >
          {months.map((p, i) => (
            <span
              key={`${p.year}-${p.month}-lbl`}
              className={`flex flex-1 min-w-0 justify-center whitespace-nowrap${
                months.length > 6 && (months.length - 1 - i) % 2 ? ' max-sm:invisible' : ''
              }`}
            >
              {p.shortMonth}
            </span>
          ))}
        </div>
      </div>

      {/* Footer & Toggle Table Button */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border-default pt-3">
        <p className="cf-dash-allo-inside text-xs text-text-secondary">
          Net of refunds · {new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
        </p>

        <button
          type="button"
          aria-expanded={tableOpen}
          onClick={() => setTableOpen(!tableOpen)}
          className="cf-dash-row-pill cf-dash-allo-inside inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium cursor-pointer"
        >
          <svg className="size-3.5 text-current" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 9h18" />
            <path d="M9 3v18" />
            <rect x="3" y="3" width="18" height="18" rx="2" />
          </svg>
          <span>{tableOpen ? 'Hide table' : 'View table'}</span>
        </button>
      </div>

      {/* Expandable Data Table */}
      {tableOpen && (
        <RevenueComparisonTable months={months} hasPrevYearData={hasPrevYearData} />
      )}
    </div>
  );
}
