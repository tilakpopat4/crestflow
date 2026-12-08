import React from 'react';
import { MonthDataPoint, formatCurrency, calculateChange } from './chartUtils';

interface RevenueScrubberColumnsProps {
  months: MonthDataPoint[];
  active: number | null;
  yAt: (v: number) => string;
  comparisonLabel: string;
  hasPrevYearData: boolean;
}

export const RevenueScrubberColumns: React.FC<RevenueScrubberColumnsProps> = ({
  months,
  active,
  yAt,
  comparisonLabel,
  hasPrevYearData,
}) => {
  return (
    <div aria-hidden="true" className="absolute inset-0 flex">
      {months.map((p, i) => {
        const ch = calculateChange(p.now, p.prev);
        return (
          <span
            key={`${p.year}-${p.month}`}
            data-active={i === active ? '' : undefined}
            className="group/pt relative min-w-0 flex-1"
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden size-full overflow-visible group-data-active/pt:block"
            >
              <line
                x1="50%"
                x2="50%"
                y1="0"
                y2="100%"
                className="stroke-border-default"
              />
              <circle
                cx="50%"
                cy={yAt(p.prev)}
                r="3.5"
                strokeWidth="2"
                className="fill-text-secondary stroke-bg-surface-raised group-data-off-prev/plot:hidden"
              />
              <circle
                cx="50%"
                cy={yAt(p.now)}
                r="4.5"
                strokeWidth="2"
                className="fill-accent-critical stroke-bg-surface-raised group-data-off-now/plot:hidden"
              />
            </svg>

            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 z-20 hidden w-44 rounded-[10px] bg-bg-app border border-border-default p-3 text-left text-xs cf-nav-active-3d group-data-active/pt:block sm:w-48 ${
                i < months.length / 2 ? 'left-[calc(50%+12px)]' : 'right-[calc(50%+12px)]'
              }`}
            >
              <span className="block font-semibold text-text-primary">
                {p.month} {p.year}
              </span>
              <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-text-secondary group-data-off-now/plot:hidden">
                <span className="h-0.5 w-3 shrink-0 rounded-full bg-text-primary" />
                Paid
                <span className="ml-auto pl-2 font-semibold text-text-primary tabular-figures">
                  {formatCurrency(p.now)}
                </span>
              </span>
              <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-text-secondary group-data-off-prev/plot:hidden">
                <span className="w-3 shrink-0 border-t-2 border-dashed border-text-secondary" />
                {hasPrevYearData ? `${p.year - 1}` : 'Invoiced'}
                <span className="ml-auto pl-2 font-semibold text-text-primary tabular-figures">
                  {formatCurrency(p.prev)}
                </span>
              </span>
              <span
                className="mt-2 block border-t border-border-default pt-1.5 font-medium text-text-primary group-data-off-now/plot:hidden group-data-off-prev/plot:hidden"
              >
                {`${ch < 0 ? '↓' : '↑'} ${Math.abs(ch).toFixed(1)}% vs ${comparisonLabel}`}
              </span>
            </span>
          </span>
        );
      })}
    </div>
  );
};

export default RevenueScrubberColumns;

