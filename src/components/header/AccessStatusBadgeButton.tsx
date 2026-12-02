import React from 'react';
import { useAccess } from '../../hooks/useAccess';

interface AccessStatusBadgeButtonProps {
  onOpenSubscriptionModal?: () => void;
}

/**
 * Compact header status indicator reflecting live server-backed access state without flicker.
 */
export default function AccessStatusBadgeButton({ onOpenSubscriptionModal }: AccessStatusBadgeButtonProps) {
  const access = useAccess();

  if (access.state === 'loading') {
    return <div className="h-7 w-24 rounded-lg cf-skeleton shrink-0" aria-hidden="true" />;
  }

  const label =
    access.state === 'none'
      ? 'Exploring'
      : access.state === 'trialing'
      ? `Trial: ${access.daysLeft} ${access.daysLeft === 1 ? 'day' : 'days'} left`
      : access.state === 'active'
      ? access.isLifetime
        ? 'Pro · Lifetime'
        : `Pro: ${access.daysLeft} ${access.daysLeft === 1 ? 'day' : 'days'} left`
      : access.state === 'grace'
      ? `Grace: ${access.daysLeft} ${access.daysLeft === 1 ? 'day' : 'days'} left`
      : 'Expired';

  const title =
    access.state === 'none'
      ? 'Explorer Mode using sample data. Click to start free trial.'
      : access.state === 'trialing' || access.state === 'active'
      ? access.isLifetime
        ? 'CrestFlow Pro Lifetime Access'
        : label
      : access.state === 'grace'
      ? `Payment grace period: ${access.daysLeft} ${access.daysLeft === 1 ? 'day' : 'days'} left`
      : 'Plan expired. Reactivate to resume editing.';

  const isCritical = access.state === 'expired' || access.state === 'suspended';

  return (
    <button
      type="button"
      onClick={() => {
        if (onOpenSubscriptionModal) {
          onOpenSubscriptionModal();
        } else {
          access.openUpgradeSheet({
            action: 'upgrade',
            benefit: 'Manage your CrestFlow Pro trial or subscription plan.',
          });
        }
      }}
      className={
        isCritical
          ? 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[15px] font-bold bg-badge-overdue-bg text-badge-overdue-fg cursor-pointer border-0 shrink-0'
          : 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors duration-150 bg-bg-surface-raised hover:bg-btn-secondary-hover text-text-primary cursor-pointer border border-border-default shrink-0'
      }
      title={title}
    >
      <span className="whitespace-nowrap tabular-figures">{label}</span>
    </button>
  );
}
