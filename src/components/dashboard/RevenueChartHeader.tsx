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
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-6">
      <div className="max-w-xl min-w-0">
        <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
          Net Revenue (INR)
        </p>
        <h3
          id={`chart-title-${chartId}`}
          className="mt-1 text-base sm:text-lg font-semibold text-text-primary tracking-tight tabular-figures"
        >
          {headline}
        </h3>
        <p className="mt-0.5 text-xs text-text-secondary">
          {periodLabel}{totalPrev > 0 ? ` · vs ${comparisonLabel}` : ''}
        </p>
      </div>

      {/* Series Toggles */}
      <div role="group" aria-label="Series shown" className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={shown.now}
          onClick={() => toggle('now')}
          className="group/key inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs whitespace-nowrap bg-pill-active-bg text-pill-active-fg font-semibold border-0 transition-colors duration-150 aria-[pressed=false]:text-pill-inactive-fg aria-[pressed=false]:bg-transparent aria-[pressed=false]:font-medium aria-[pressed=false]:hover:bg-pill-hover-bg aria-[pressed=false]:hover:text-pill-hover-fg aria-[pressed=false]:line-through"
        >
          <span
            aria-hidden="true"
            className="flex size-3.5 shrink-0 items-center justify-center"
          >
            <span className="h-0.5 w-3.5 shrink-0 rounded-full bg-current" />
          </span>
          <span>{seriesButtonLabel}</span>
        </button>

        <button
          type="button"
          aria-pressed={shown.prev}
          onClick={() => toggle('prev')}
          className="group/key inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs whitespace-nowrap bg-pill-active-bg text-pill-active-fg font-semibold border-0 transition-colors duration-150 aria-[pressed=false]:text-pill-inactive-fg aria-[pressed=false]:bg-transparent aria-[pressed=false]:font-medium aria-[pressed=false]:hover:bg-pill-hover-bg aria-[pressed=false]:hover:text-pill-hover-fg aria-[pressed=false]:line-through"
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
