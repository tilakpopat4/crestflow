import React, { useState, useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SubscriptionState } from '../../hooks/useSubscription';
import { useAccess } from '../../hooks/useAccess';
import { useFirestore } from '../../hooks/useFirestore';
import { Invoice, WorkItem } from '../../types';
import { TrialProgressCard } from '../access/TrialProgressCard';

interface ProfileSubscriptionSectionProps {
  userId?: string;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
  onNavigateToPricing?: () => void;
}

/**
 * Membership and plan settings section aligned with server entitlements.
 */
export const ProfileSubscriptionSection: React.FC<ProfileSubscriptionSectionProps> = ({
  userId,
  onOpenSubscriptionModal,
  onNavigateToPricing,
}) => {
  const access = useAccess();
  const [cancelling, setCancelling] = useState(false);
  const [cancelMessage, setCancelMessage] = useState<string | null>(null);
  const trialUid = access.state === 'trialing' ? userId : undefined;
  const { data: invoices } = useFirestore<Invoice>('invoices', trialUid);
  const { data: workItems } = useFirestore<WorkItem>('workItems', trialUid);
  const trialInvoicedTotal = useMemo(
    () => invoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0),
    [invoices],
  );

  const handleCancel = async () => {
    if (cancelling) return;
    const formattedDate = access.validUntil
      ? new Date(access.validUntil).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'the end of your billing cycle';

    if (
      !window.confirm(
        `Cancel auto-renewal?\n\nYou will keep full Pro access until ${formattedDate}, then your data remains readable and exportable.`,
      )
    ) {
      return;
    }

    setCancelling(true);
    setCancelMessage(null);
    try {
      await access.cancelSubscription();
      setCancelMessage(`Auto-renewal cancelled. Pro access continues until ${formattedDate}.`);
    } catch (err: any) {
      setCancelMessage(`Error cancelling subscription: ${err?.message || err}`);
    } finally {
      setCancelling(false);
    }
  };

  const isTrial = access.state === 'trialing';
  const isPaidActive = access.state === 'active' || access.state === 'grace';
  const cycleLabel =
    access.billingCycle === 'yearly'
      ? 'Yearly'
      : access.billingCycle === 'quarterly'
      ? 'Quarterly'
      : 'Monthly';

  const statusText = isTrial
    ? 'Trial active'
    : access.state === 'grace'
    ? 'Grace period'
    : access.isLifetime
    ? 'Lifetime'
    : isPaidActive
    ? access.cancelAtPeriodEnd
      ? 'Cancels at period end'
      : 'Active'
    : access.state === 'none'
    ? 'Exploring sample data'
    : 'Expired';

  const formattedValidUntil = access.validUntil
    ? new Date(access.validUntil).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <section id="section-billing" className="grid grid-cols-1 gap-x-8 gap-y-4 pt-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-text-primary">
          Membership &amp; plan
        </h2>
        <p className="mt-1 text-xs text-text-secondary leading-relaxed">
          Plan status and billing cycle.
        </p>
      </div>

      <div className="rounded-xl bg-bg-surface border border-border-default overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-text-primary">
                  {isTrial
                    ? 'CrestFlow Pro (7-Day Free Trial)'
                    : access.isLifetime
                    ? 'CrestFlow Pro (Lifetime)'
                    : isPaidActive
                    ? `CrestFlow Pro (${cycleLabel})`
                    : access.state === 'none'
                    ? 'CrestFlow Explorer'
                    : 'Plan Expired'}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    access.isExpired
                      ? 'text-accent-critical-critical'
                      : isTrial
                      ? 'text-text-primary'
                      : isPaidActive
                      ? 'text-text-primary'
                      : 'text-text-secondary'
                  }`}
                >
                  &bull; {statusText}
                </span>
              </div>

              <p className="text-xs text-text-secondary mt-1">
                {isTrial && formattedValidUntil
                  ? `Trial Day ${access.trialDay} of 7 · Ends ${formattedValidUntil}. No card stored, no automatic charge.`
                  : access.isLifetime
                  ? 'Lifetime Pro account granted.'
                  : isPaidActive && formattedValidUntil
                  ? access.checkoutMode === 'order' || access.cancelAtPeriodEnd
                    ? `Access active until ${formattedValidUntil} (no auto-renewal).`
                    : `Renews automatically on ${formattedValidUntil}.`
                  : access.state === 'none'
                  ? '7-day free trial, no card needed, no automatic charge.'
                  : 'Your data stays safe and exportable. Reactivate anytime to resume editing.'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isPaidActive && !access.isLifetime ? (
                !access.cancelAtPeriodEnd && access.checkoutMode !== 'order' && (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={handleCancel}
                    className="h-9 px-3.5 rounded-lg text-xs font-semibold text-accent-critical-critical bg-bg-surface-raised hover:bg-bg-surface-raised border border-border-default cursor-pointer"
                  >
                    {cancelling ? 'Cancelling...' : 'Cancel auto-renewal'}
                  </button>
                )
              ) : !access.isLifetime ? (
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToPricing
                      ? onNavigateToPricing()
                      : onOpenSubscriptionModal
                      ? onOpenSubscriptionModal()
                      : access.openUpgradeSheet({ action: 'upgrade' })
                  }
                  className="h-9 px-4 rounded-lg text-xs font-semibold bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>{access.isExpired ? 'Reactivate' : 'View plans'}</span>
                  <ArrowUpRight size={13} />
                </button>
              ) : null}
            </div>
          </div>

          {isTrial && (
            <TrialProgressCard
              embedded
              invoicedAmount={trialInvoicedTotal}
              deliverablesCount={workItems.length}
              onUpgradeClick={onNavigateToPricing || onOpenSubscriptionModal}
            />
          )}

          {cancelMessage && (
            <div className="p-3 text-xs rounded-lg bg-bg-surface-raised border border-border-default text-text-primary">
              {cancelMessage}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ProfileSubscriptionSection;
