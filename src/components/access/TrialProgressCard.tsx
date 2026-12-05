import React, { useState } from 'react';
import { X, ArrowUpRight } from 'lucide-react';
import { useAccess } from '../../hooks/useAccess';
import { formatCurrencyAmount } from '../../lib/currencyUtils';

interface TrialProgressCardProps {
  invoicedAmount: number;
  deliverablesCount: number;
  onUpgradeClick?: () => void;
}

/**
 * Value-first trial progress summary with gold bar and optional once-per-day Day 5-7 reminder.
 */
export function TrialProgressCard({
  invoicedAmount,
  deliverablesCount,
  onUpgradeClick,
}: TrialProgressCardProps) {
  const access = useAccess();
  const [dismissedTick, setDismissedTick] = useState(0);

  if (access.state !== 'trialing') return null;

  const day = Math.max(1, Math.min(7, access.trialDay || 1));
  const progressPct = Math.round((day / 7) * 100);
  const formattedTotal = formatCurrencyAmount(invoicedAmount, 'INR');

  const uid = access.user?.uid || 'anon';
  const todayStr = new Date().toISOString().slice(0, 10);
  const reminderKey = `crestflow_trial_day_banner_${uid}_d${day}_${todayStr}`;
  const showLateReminder = day >= 5 && (typeof window === 'undefined' || !window.localStorage.getItem(reminderKey));

  const dismissReminder = () => {
    try {
      window.localStorage.setItem(reminderKey, 'dismissed');
    } catch {}
    setDismissedTick((v) => v + 1);
  };

  void dismissedTick;

  return (
    <div className="space-y-3">
      {showLateReminder && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-bg-surface-raised border border-border-default px-4 py-3 text-xs text-text-primary"
        >
          <div className="space-y-0.5">
            <span className="font-semibold text-text-primary">
              Trial Day {day} of 7
            </span>
            <span className="text-text-secondary ml-2">
              {access.daysLeft <= 1
                ? 'Last day of your free trial. Pick a plan anytime to keep creating without interruption.'
                : `${access.daysLeft} days remaining. Your data stays safe even if you decide later.`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpgradeClick
                  ? onUpgradeClick()
                  : access.openUpgradeSheet({
                      action: 'upgrade',
                      benefit: 'Choose a monthly, quarterly, or yearly plan to keep working smoothly.',
                    })
              }
              className="px-3 py-1.5 rounded-[8px] bg-btn-critical-bg text-btn-critical-fg text-xs font-medium border-0 cursor-pointer inline-flex items-center gap-1 hover:opacity-90"
            >
              <span>Choose plan</span>
              <ArrowUpRight size={13} />
            </button>
            <button
              type="button"
              onClick={dismissReminder}
              aria-label="Dismiss trial reminder for today"
              className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="rounded-[12px] bg-bg-surface border border-border-default p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="cf-editorial-label text-text-primary">
              Trial Progress · Day {day} of 7
            </span>
            <span className="text-text-secondary tabular-figures">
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
              className="h-full rounded-full bg-text-primary"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpgradeClick
              ? onUpgradeClick()
              : access.openUpgradeSheet({
                  action: 'upgrade',
                  benefit: 'Lock in CrestFlow Pro from ₹58/month with Yearly billing.',
                })
          }
          className="px-4 py-2 rounded-[8px] bg-bg-app hover:bg-bg-surface border border-border-default text-xs font-medium text-text-primary shrink-0 cursor-pointer transition-colors"
        >
          View plans
        </button>
      </div>
    </div>
  );
}

export default TrialProgressCard;
