import React from 'react';
import { formatCurrency } from './chartUtils';
import './dashboard-hero-kpi.css';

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
        <span className="cf-dash-hero-sub block text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary mb-1">
          Monthly Earnings Trend
        </span>
        <h3
          id={`chart-title-${chartId}`}
          className="cf-dash-hero-title text-xl sm:text-2xl font-normal tracking-[-0.015em] text-text-primary leading-tight"
        >
          Net Revenue (INR)
        </h3>
        <p className="cf-dash-allo-inside mt-1.5 text-sm text-text-secondary tabular-figures">
          <span className="font-medium text-text-primary">{headline}</span> · {periodLabel}
          {totalPrev > 0 ? ` · vs ${comparisonLabel}` : ''}
        </p>
      </div>

      {/* Borderless G2 Series Toggles */}
      <div role="group" aria-label="Series shown" className="cf-dash-seg-group inline-flex flex-wrap items-center gap-1">
        <button
          type="button"
          aria-pressed={shown.now}
          onClick={() => toggle('now')}
          className="cf-dash-seg-pill cf-dash-allo-inside inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap aria-[pressed=false]:line-through"
        >
          <span aria-hidden="true" className="flex size-3 shrink-0 items-center justify-center">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-current" />
          </span>
          <span>{seriesButtonLabel}</span>
        </button>

        <button
          type="button"
          aria-pressed={shown.prev}
          onClick={() => toggle('prev')}
          className="cf-dash-seg-pill cf-dash-allo-inside inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap aria-[pressed=false]:line-through"
        >
          <span aria-hidden="true" className="flex size-3.5 shrink-0 items-center justify-center">
            <span className="w-3.5 shrink-0 border-t-2 border-dashed border-current" />
          </span>
          <span>{hasPrevYearData ? 'Year before' : 'Invoiced'}</span>
        </button>
      </div>
    </div>
  );
};

export default RevenueChartHeader;
