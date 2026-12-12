import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import './dashboard-hero-kpi.css';

interface RevenueChartEmptyStateProps {
  onNavigateToInvoices?: () => void;
}

const PREVIEW_BAR_HEIGHTS = [36, 58, 44, 72, 52, 82, 64] as const;

export const RevenueChartEmptyState: React.FC<RevenueChartEmptyStateProps> = ({
  onNavigateToInvoices,
}) => {
  const reduced = useReducedMotion();

  return (
    <div className="flex flex-col min-w-0 h-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <span className="cf-dash-allo-sub block text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary mb-1">
            Monthly Earnings Trend
          </span>
          <h3 className="cf-dash-allo-heading text-xl sm:text-2xl font-normal leading-tight tracking-[-0.015em] text-text-primary">
            Net Revenue
          </h3>
          <p className="cf-dash-allo-sub text-xs sm:text-sm text-text-secondary mt-1">
            Track paid earnings vs total invoiced revenue over time
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-[240px] sm:min-h-[270px] flex flex-col items-center justify-center text-center py-8 px-4 space-y-5">
        {/* Decorative G2 hatched placeholder bars echoing Fernly planned state without fake numbers */}
        <div
          aria-hidden="true"
          className="flex items-end justify-center gap-2.5 h-24 w-full max-w-[240px] px-2"
        >
          {PREVIEW_BAR_HEIGHTS.map((heightPct, i) => (
            <motion.div
              key={i}
              initial={reduced ? undefined : { scaleY: 0, opacity: 0.4 }}
              animate={reduced ? undefined : { scaleY: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.04 * i }}
              style={{ height: `${heightPct}%`, transformOrigin: 'bottom' }}
              className="cf-dash-hatch flex-1 rounded-full"
            />
          ))}
        </div>

        <div className="space-y-1.5 max-w-sm">
          <p className="cf-dash-allo-inside text-sm text-text-primary font-medium">
            No monthly invoice data yet.
          </p>
          <p className="cf-dash-allo-inside text-xs text-text-secondary">
            Generate invoices to render the earnings line chart.
          </p>
        </div>

        {onNavigateToInvoices && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onNavigateToInvoices}
            className="cf-dash-action-pill-primary cf-dash-allo-inside inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium cursor-pointer"
          >
            Go to Invoicing
            <ArrowRight size={13} strokeWidth={2} />
          </motion.button>
        )}
      </div>
    </div>
  );
};

export default RevenueChartEmptyState;
