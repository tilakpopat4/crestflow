import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Clock, X } from 'lucide-react';

interface TrialEndingNotificationItemProps {
  badgeLabel: string;
  validUntil: string | null;
  reducedMotion?: boolean;
  onViewPlans: () => void;
  onDismiss: () => void;
}

/**
 * Minimal Linear/Stripe-style notification entry shown <= 24 hours
 * before a user's 7-day free trial ends, with smooth dismiss animation.
 */
export default function TrialEndingNotificationItem({
  badgeLabel,
  validUntil,
  reducedMotion = false,
  onViewPlans,
  onDismiss,
}: TrialEndingNotificationItemProps) {
  const formattedEndDate = validUntil
    ? new Date(validUntil).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'tomorrow';

  return (
    <motion.div
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, height: 'auto' }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
      transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden border-b border-border-default last:border-b-0"
    >
      <div className="px-4 py-3.5 transition-colors duration-150 hover:bg-bg-surface/75">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-default bg-bg-surface text-accent-critical"
          >
            <Clock size={13} strokeWidth={1.85} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="text-[13px] leading-snug font-semibold text-text-primary">
                  Free trial ending soon
                </span>
                <span aria-hidden="true" className="text-xs text-border-default">/</span>
                <span className="text-xs font-medium text-accent-critical tabular-figures">
                  {badgeLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-text-secondary/70 transition-colors duration-150 hover:bg-bg-surface hover:text-text-primary cursor-pointer"
                title="Dismiss notification"
                aria-label="Dismiss trial ending notification"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            </div>

            <p className="mt-1 text-xs leading-relaxed text-text-secondary">
              Ends <span className="font-medium text-text-primary">{formattedEndDate}</span> with no automatic charge. Choose a Pro plan to keep invoicing uninterrupted.
            </p>

            <div className="mt-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={onViewPlans}
                className="inline-flex h-7 items-center gap-1 rounded-lg border-0 bg-btn-primary-bg px-2.5 text-[11px] font-medium text-btn-primary-fg transition-colors duration-150 hover:bg-btn-primary-hover cursor-pointer whitespace-nowrap"
              >
                <span>View Pro Plans</span>
                <ArrowUpRight size={12} strokeWidth={1.85} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
