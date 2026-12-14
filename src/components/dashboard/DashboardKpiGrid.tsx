import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, ArrowUpRight, Clock, IndianRupee, TrendingUp } from 'lucide-react';
import { Digits } from '../ui/number-animation';
import './dashboard-hero-kpi.css';

export interface DashboardMetricsSummary {
  totalEarned: number;
  totalDue: number;
  overdueAmount: number;
  totalInvoicesThisMonth: number;
}

interface DashboardKpiGridProps {
  metrics: DashboardMetricsSummary;
  onNavigateToInvoices?: () => void;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const formatInr = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;
const formatCount = (value: number) => `${Math.round(value)}`;

interface KpiItemConfig {
  id: string;
  label: string;
  value: number;
  format: (n: number) => string;
  note: string;
  badgeText?: string;
  hero?: boolean;
  critical?: boolean;
  icon: typeof IndianRupee;
}

/**
 * Dashboard Element 1 (4 KPI Cards): G2-curve cards with Allo slot-reel numerals and hover lift.
 */
export function DashboardKpiGrid({ metrics, onNavigateToInvoices }: DashboardKpiGridProps) {
  const reduced = useReducedMotion();

  const items: KpiItemConfig[] = [
    {
      id: 'earned',
      label: 'Earned',
      value: metrics.totalEarned,
      format: formatInr,
      note: 'This month',
      badgeText: `${metrics.totalInvoicesThisMonth} paid`,
      hero: true,
      icon: IndianRupee,
    },
    {
      id: 'due',
      label: 'Total due',
      value: metrics.totalDue,
      format: formatInr,
      note: 'Active',
      badgeText: metrics.totalDue > 0 ? 'Pending' : 'Clear',
      icon: Clock,
    },
    {
      id: 'overdue',
      label: 'Overdue',
      value: metrics.overdueAmount,
      format: formatInr,
      note: metrics.overdueAmount > 0 ? 'Past due' : 'On time',
      badgeText: metrics.overdueAmount > 0 ? 'Follow up' : 'Healthy',
      critical: true,
      icon: AlertCircle,
    },
    {
      id: 'issued',
      label: 'Issued',
      value: metrics.totalInvoicesThisMonth,
      format: formatCount,
      note: 'This month',
      badgeText: 'Invoices',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="cf-tune-kpi-grid grid grid-cols-2 grid-rows-2 gap-3.5 sm:gap-4 flex-1">
      {items.map((item, i) => {
        const Icon = item.icon;
        const isHero = Boolean(item.hero);
        const isCritical = Boolean(item.critical);

        return (
          <motion.article
            key={item.id}
            initial={reduced ? undefined : { opacity: 0, y: 14, scale: 0.985 }}
            animate={reduced ? undefined : { opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.06 + i * 0.05 }}
            whileHover={reduced ? undefined : { y: -4, scale: 1.015, transition: { duration: 0.28, ease: EASE_OUT } }}
            className={`group/kpi relative flex min-h-[7.875rem] flex-col p-4 sm:p-5 ${
              isHero ? 'cf-dash-kpi-hero cf-dash-bubble-float' : 'cf-dash-kpi-card'
            }`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  size={15}
                  strokeWidth={1.75}
                  className={
                    isHero
                      ? 'shrink-0 text-white/75'
                      : isCritical
                        ? 'shrink-0 text-accent-critical'
                        : 'shrink-0 text-text-secondary'
                  }
                />
                <span
                  className={`cf-dash-allo-sub truncate text-[0.6875rem] font-semibold uppercase tracking-[0.07em] ${
                    isHero ? 'text-white/75' : 'text-text-secondary'
                  }`}
                >
                  {item.label}
                </span>
              </div>

              {onNavigateToInvoices && (
                <button
                  type="button"
                  onClick={onNavigateToInvoices}
                  aria-label={`Open invoices from ${item.label}`}
                  className={`grid h-8 w-8 flex-none place-items-center cursor-pointer ${
                    isHero ? 'cf-dash-kpi-arrow-hero' : 'cf-dash-kpi-arrow'
                  }`}
                >
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </button>
              )}
            </div>

            <div className="mt-auto pt-4 pb-2.5">
              <div
                className={`cf-dash-allo-num text-[2rem] sm:text-[2.35rem] leading-none ${
                  isHero
                    ? 'text-white'
                    : isCritical
                      ? 'text-accent-critical'
                      : 'text-text-primary'
                }`}
              >
                <Digits value={item.value} format={item.format} delay={160 + i * 70} />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span
                className={`cf-dash-allo-inside truncate text-xs font-normal ${
                  isHero ? 'text-white/75' : 'text-text-secondary'
                }`}
              >
                {item.note}
              </span>
              {item.badgeText && (
                <span
                  className={`cf-dash-allo-inside inline-flex shrink-0 items-center px-2.5 py-0.5 text-[0.6875rem] font-medium ${
                    isHero ? 'cf-dash-chip-hero' : 'cf-dash-chip'
                  }`}
                >
                  {item.badgeText}
                </span>
              )}
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}

export default DashboardKpiGrid;
