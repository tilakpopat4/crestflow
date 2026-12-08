import React from 'react';
import { formatCurrency } from './chartUtils';

interface RevenueChartHeaderProps {
  chartId: string;
  overallChange: number;
  comparisonLabel: string;
  totalNow: number;
  totalPrev: number;
  shown: { now: boolean; prev: boolean };
  toggle: (key: 'now' | 'prev') => void;
  hasPrevYearData: boolean;
  monthsCount?: number;
  startMonthLabel?: string;
}

export const RevenueChartHeader: React.FC<RevenueChartHeaderProps> = ({
  chartId,
  overallChange,
  comparisonLabel,
  totalNow,
  totalPrev,
  shown,
  toggle,
  hasPrevYearData,
  monthsCount = 12,
  startMonthLabel,
}) => {
  const periodLabel =
    monthsCount === 12
      ? 'Last 12 months'
      : startMonthLabel
        ? `Since ${startMonthLabel}`
        : `Last ${monthsCount} months`;

  const seriesButtonLabel =
    monthsCount === 12 ? 'Last 12m' : `Last ${monthsCount}m`;

  let headline = '';
  if (totalNow === 0 && totalPrev === 0) {
    headline = 'No revenue yet';
  } else if (totalPrev === 0) {
    headline = formatCurrency(totalNow);
  } else if (totalNow === 0) {
    headline = `₹0 / ${formatCurrency(totalPrev)}`;
  } else if (overallChange === 0) {
    headline = `${formatCurrency(totalNow)} / ${formatCurrency(totalPrev)} (100%)`;
  } else {
    headline = `${formatCurrency(totalNow)} / ${formatCurrency(totalPrev)} (${overallChange > 0 ? '+' : ''}${overallChange.toFixed(0)}%)`;
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 mb-7">
      <div className="max-w-xl min-w-0">
        <h3
          id={`chart-title-${chartId}`}
          className="font-sans text-lg sm:text-xl font-semibold tracking-[-0.02em] text-text-primary leading-tight"
        >
          Net Revenue (INR)
        </h3>
        <p className="mt-1 text-sm text-text-secondary tabular-figures">
          {headline} · {periodLabel}{totalPrev > 0 ? ` · vs ${comparisonLabel}` : ''}
        </p>
      </div>

      {/* Series Toggles */}
      <div role="group" aria-label="Series shown" className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={shown.now}
          onClick={() => toggle('now')}
          className="group/key inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-xs whitespace-nowrap bg-pill-active-bg text-pill-active-fg font-medium border border-transparent transition-colors duration-150 aria-[pressed=false]:text-pill-inactive-fg aria-[pressed=false]:bg-bg-app aria-[pressed=false]:border-border-default aria-[pressed=false]:font-normal aria-[pressed=false]:hover:text-pill-hover-fg aria-[pressed=false]:line-through"
        >
          <span
            aria-hidden="true"
            className="flex size-3 shrink-0 items-center justify-center"
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-current" />
          </span>
          <span>{seriesButtonLabel}</span>
        </button>

        <button
          type="button"
          aria-pressed={shown.prev}
          onClick={() => toggle('prev')}
          className="group/key inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-xs whitespace-nowrap bg-bg-app text-text-primary border border-border-default font-medium transition-colors duration-150 aria-[pressed=false]:text-pill-inactive-fg aria-[pressed=false]:bg-transparent aria-[pressed=false]:font-normal aria-[pressed=false]:hover:text-pill-hover-fg aria-[pressed=false]:line-through"
        >
          <span
            aria-hidden="true"
            className="flex size-3.5 shrink-0 items-center justify-center"
          >
            <span className="w-3.5 shrink-0 border-t-2 border-dashed border-current" />
          </span>
          <span>{hasPrevYearData ? 'Year before' : 'Invoiced'}</span>
        </button>
      </div>
    </div>
  );
};

export default RevenueChartHeader;
