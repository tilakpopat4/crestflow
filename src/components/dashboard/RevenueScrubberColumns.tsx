import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MonthDataPoint, formatCurrency, calculateChange } from './chartUtils';
import './dashboard-hero-kpi.css';

interface RevenueScrubberColumnsProps {
  months: MonthDataPoint[];
  active: number | null;
  yAt: (v: number) => string;
  comparisonLabel: string;
  hasPrevYearData: boolean;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const RevenueScrubberColumns: React.FC<RevenueScrubberColumnsProps> = ({
  months,
  active,
  yAt,
  comparisonLabel,
  hasPrevYearData,
}) => {
  const reduced = useReducedMotion();

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex">
      {months.map((p, i) => {
        const isActive = i === active;
        const ch = calculateChange(p.now, p.prev);
        return (
          <span
            key={`${p.year}-${p.month}`}
            data-active={isActive ? '' : undefined}
            className="relative min-w-0 flex-1"
          >
            {isActive && (
              <svg className="pointer-events-none absolute inset-0 size-full overflow-visible">
                <line x1="50%" x2="50%" y1="0" y2="100%" className="stroke-border-default" />
                {p.prev > 0 && p.prev !== p.now && (
                  <circle
                    cx="50%"
                    cy={yAt(p.prev)}
                    r="3.5"
                    strokeWidth="2"
                    className="fill-text-secondary stroke-bg-surface-raised"
                  />
                )}
                {p.now > 0 && (
                  <circle
                    cx="50%"
                    cy={yAt(p.now)}
                    r="4.5"
                    strokeWidth="2"
                    className="fill-accent-critical stroke-bg-surface-raised"
                  />
                )}
              </svg>
            )}

            <AnimatePresence>
              {isActive && (
                <motion.span
                  initial={reduced ? undefined : { opacity: 0, y: 6, scale: 0.95 }}
                  animate={reduced ? undefined : { opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? undefined : { opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className={`cf-dash-tooltip-card cf-dash-allo-inside pointer-events-none absolute top-1 z-20 w-44 p-3.5 text-left text-xs sm:w-48 ${
                    i < months.length / 2 ? 'left-[calc(50%+12px)]' : 'right-[calc(50%+12px)]'
                  }`}
                >
                  <span className="cf-dash-hero-sub block font-semibold text-text-primary">
                    {p.month} {p.year}
                  </span>
                  <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-text-secondary">
                    <span className="h-2 w-2 shrink-0 rounded-[3px] bg-text-primary" />
                    Paid
                    <span className="cf-dash-allo-num ml-auto pl-2 text-text-primary tabular-figures">
                      {formatCurrency(p.now)}
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-text-secondary">
                    <span className="cf-dash-hatch h-2 w-2 shrink-0 rounded-[3px]" />
                    {hasPrevYearData ? `${p.year - 1}` : 'Invoiced'}
                    <span className="cf-dash-allo-num ml-auto pl-2 text-text-primary tabular-figures">
                      {formatCurrency(p.prev)}
                    </span>
                  </span>
                  <span className="mt-2 block border-t border-border-default pt-1.5 font-medium text-text-primary">
                    {`${ch < 0 ? '↓' : '↑'} ${Math.abs(ch).toFixed(1)}% vs ${comparisonLabel}`}
                  </span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        );
      })}
    </div>
  );
};

export default RevenueScrubberColumns;
