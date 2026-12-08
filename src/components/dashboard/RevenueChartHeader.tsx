import React from 'react';
import { MonthDataPoint, formatCurrency } from './chartUtils';
import './dashboard-hero-kpi.css';

interface RevenueChartHeaderProps {
  chartId: string;
  overallChange: number;
  comparisonLabel: string;
  totalNow: number;
  totalPrev: number;
  monthsCount?: number;
  startMonthLabel?: string;
  selectedMonth?: MonthDataPoint | null;
  onReplay?: () => void;
}

/**
 * Minimalist clickable chart header that replays bar animations on click without redundant toggle chrome.
 */
export const RevenueChartHeader: React.FC<RevenueChartHeaderProps> = ({
  chartId,
  overallChange,
  comparisonLabel,
  totalNow,
  totalPrev,
  monthsCount = 12,
  startMonthLabel,
  selectedMonth,
  onReplay,
}) => {
  const periodLabel =
    monthsCount === 12
      ? 'Last 12 months'
      : startMonthLabel
        ? `Since ${startMonthLabel}`
        : `Last ${monthsCount} months`;

  let headline = '';
  if (totalNow === 0 && totalPrev === 0) {
    headline = 'No revenue yet';
  } else if (totalPrev === 0 || totalPrev === totalNow) {
    headline = formatCurrency(totalNow);
  } else if (totalNow === 0) {
    headline = `₹0 / ${formatCurrency(totalPrev)}`;
  } else {
    headline = `${formatCurrency(totalNow)} / ${formatCurrency(totalPrev)} (${overallChange > 0 ? '+' : ''}${overallChange.toFixed(0)}%)`;
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 mb-6">
      <button
        type="button"
        onClick={onReplay}
        title="Click to animate graph"
        className="text-left max-w-xl min-w-0 cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring rounded-lg"
      >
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
          {totalPrev > 0 && totalPrev !== totalNow ? ` · vs ${comparisonLabel}` : ''}
        </p>
      </button>

      {selectedMonth ? (
        <span className="cf-dash-chip cf-dash-allo-inside inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium tabular-figures">
          <span>{selectedMonth.shortMonth} {selectedMonth.year}</span>
          <span className="cf-dash-allo-num text-text-primary">{formatCurrency(selectedMonth.now)}</span>
        </span>
      ) : null}
    </div>
  );
};

export default RevenueChartHeader;
