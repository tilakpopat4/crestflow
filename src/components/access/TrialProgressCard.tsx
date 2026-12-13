import React from 'react';
import { useAccess } from '../../hooks/useAccess';
import { formatCurrencyAmount } from '../../lib/currencyUtils';

interface TrialProgressCardProps {
  invoicedAmount: number;
  deliverablesCount: number;
  onUpgradeClick?: () => void;
  embedded?: boolean;
}

/**
 * Trial countdown and progress indicator displayed inside Profile Settings (Membership & plan).
 */
export function TrialProgressCard({
  invoicedAmount,
  deliverablesCount,
  onUpgradeClick,
  embedded = false,
}: TrialProgressCardProps) {
  const access = useAccess();

  if (access.state !== 'trialing') return null;

  const day = Math.max(1, Math.min(7, access.trialDay || 1));
  const progressPct = Math.round((day / 7) * 100);
  const formattedTotal = formatCurrencyAmount(invoicedAmount, 'INR');

  const content = (
    <div className="space-y-2 flex-1 min-w-0">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="cf-editorial-label text-text-primary">
          Trial Progress · Day {day} of 7
        </span>
        <span className="font-medium text-text-primary tabular-figures">
          {access.daysLeft} {access.daysLeft === 1 ? 'day' : 'days'} left
        </span>
      </div>
      <p className="text-xs text-text-secondary">
        You have invoiced{' '}
        <span className="font-semibold text-text-primary tabular-figures">{formattedTotal}</span>{' '}
        and tracked{' '}
        <span className="font-semibold text-text-primary tabular-figures">{deliverablesCount}</span>{' '}
        {deliverablesCount === 1 ? 'deliverable' : 'deliverables'}.
      </p>
      <div className="h-1.5 w-full rounded-full bg-border-default overflow-hidden">
        <div
          className="h-full rounded-full bg-text-primary transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="pt-4 border-t border-border-default">
        {content}
      </div>
    );
  }

  return (
    <div className="rounded-[12px] bg-bg-surface border border-border-default p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      {content}
      <button
        type="button"
        onClick={() =>
          onUpgradeClick
            ? onUpgradeClick()
            : access.openUpgradeSheet({
                action: 'upgrade',
                benefit: 'Lock in CrestFlow Pro from ₹79/month with zero client payout commission.',
              })
        }
        className="px-4 py-2 rounded-[8px] bg-bg-app hover:bg-bg-surface border border-border-default text-xs font-medium text-text-primary shrink-0 cursor-pointer transition-colors"
      >
        View plans
      </button>
    </div>
  );
}

export default TrialProgressCard;
