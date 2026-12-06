import React from 'react';
import { ArrowUpRight, Clock, X } from 'lucide-react';

interface TrialEndingNotificationItemProps {
  badgeLabel: string;
  validUntil: string | null;
  onViewPlans: () => void;
  onDismiss: () => void;
}

/**
 * In-app Notification Bell entry shown 1 day (<= 24 hours) before a user's 7-day free trial ends.
 */
export default function TrialEndingNotificationItem({
  badgeLabel,
  validUntil,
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
    <div className="py-3 first:pt-3 last:pb-1 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 font-semibold text-xs text-text-primary">
              <Clock size={12} strokeWidth={1.75} className="shrink-0" />
              Free trial ending soon
            </span>
            <span className="px-2 py-0.5 rounded-full bg-badge-overdue-bg text-badge-overdue-fg text-[11px] font-semibold tabular-figures">
              {badgeLabel}
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1 leading-relaxed">
            Your 7-day free trial ends on{' '}
            <strong className="text-text-primary">{formattedEndDate}</strong>. No automatic charge — choose a Pro plan to keep creating invoices uninterrupted.
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="p-1 text-pill-inactive-fg hover:text-pill-hover-fg rounded-md transition-colors duration-150 cursor-pointer shrink-0 border-0 bg-transparent"
          title="Dismiss notification"
          aria-label="Dismiss trial ending notification"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>

      <div className="flex items-center gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={onViewPlans}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 rounded-lg text-xs font-semibold cursor-pointer transition-colors duration-150"
        >
          <span>View Pro Plans</span>
          <ArrowUpRight size={12} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
