import React, { useEffect, useRef, useState } from 'react';
import { X, Check, RefreshCw, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useAccess } from '../../hooks/useAccess';
import { useToast } from '../../context/ToastContext';
import {
  PRO_PLANS,
  PaidPlanKey,
  TRIAL_PROMISE_COPY,
  getPlanDisclosureText,
} from '../../shared/pricing';
import { computeBestPlanDiscount, type ComputedPlanDiscount } from '../../shared/discounts';
import { usePublicDiscounts } from '../../lib/discountsApi';
import { launchPlanCheckout } from '../../lib/razorpay';
import { PlanPriceLockup } from '../subscription/PlanPriceLockup';
import { CouponCodeInput } from '../subscription/CouponCodeInput';

/**
 * Dismissible slide-over upgrade & trial activation sheet opened only on explicit gated action.
 */
export function UpgradeSheet() {
  const access = useAccess();
  const { showToast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanKey>('yearly');
  const [appliedCoupon, setAppliedCoupon] = useState<ComputedPlanDiscount | null>(null);
  const { campaigns } = usePublicDiscounts();
  const [startingTrial, setStartingTrial] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [activatingTimedOut, setActivatingTimedOut] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const isPaidOnlyFeature = access.upgradeContext?.action === 'portfolio_premium';
  const canStartTrial = access.state === 'none' && !access.trialUsed && !isPaidOnlyFeature;
  const activePlanObj = PRO_PLANS.find((p) => p.id === selectedPlan) || PRO_PLANS[2];
  const campaignPricing = computeBestPlanDiscount({ planKey: selectedPlan, campaigns });
  const effectivePricing =
    appliedCoupon && appliedCoupon.planKey === selectedPlan && appliedCoupon.discountPaise >= campaignPricing.discountPaise
      ? appliedCoupon
      : campaignPricing;
  const effectivePriceInr = Math.round(effectivePricing.finalAmountPaise / 100);
  const checkoutModePreview =
    effectivePricing.finalAmountPaise < activePlanObj.pricePaise || !access.recurringPlansConfigured
      ? 'order'
      : 'subscription';
  const disclosureCopy = getPlanDisclosureText(activePlanObj, checkoutModePreview);

  useEffect(() => {
    if (!access.upgradeSheetOpen) {
      setErrorMessage(null);
      setActivatingTimedOut(false);
      setSubmittingPayment(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !access.activatingPlan && !submittingPayment) {
        access.closeUpgradeSheet();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [access.upgradeSheetOpen, access.activatingPlan, submittingPayment, access.closeUpgradeSheet]);

  useEffect(() => {
    if (access.upgradeSheetOpen && access.activatingPlan && access.canWrite) {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      setSubmittingPayment(false);
      access.setActivatingPlan(false);
      setActivatingTimedOut(false);
      access.closeUpgradeSheet();
      showToast('CrestFlow Pro activated.', 'success');
    }
  }, [access.upgradeSheetOpen, access.activatingPlan, access.canWrite, access.setActivatingPlan, access.closeUpgradeSheet, showToast]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!access.upgradeSheetOpen) return null;

  const handleStartTrial = async () => {
    if (startingTrial || submittingPayment) return;
    setErrorMessage(null);
    setStartingTrial(true);
    try {
      const res = await access.activateTrial();
      if (!res.success) {
        setErrorMessage(res.error || 'Could not start free trial.');
        return;
      }
      showToast('7-day free trial activated. Let us set up your first invoice.', 'success');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not start free trial.');
    } finally {
      setStartingTrial(false);
    }
  };

  const handleCheckout = async () => {
    if (!access.user) {
      setErrorMessage('Please sign in first.');
      return;
    }
    if (access.state === 'active' || access.state === 'grace') {
      setErrorMessage('Your plan is already active.');
      return;
    }

    setErrorMessage(null);
    setSubmittingPayment(true);
    setActivatingTimedOut(false);

    try {
      await launchPlanCheckout({
        planKey: selectedPlan,
        couponCode: effectivePricing.couponCode || undefined,
        name: access.user.displayName || 'CrestFlow Creator',
        email: access.user.email || '',
        uid: access.user.uid,
        onActivating: () => {
          access.setActivatingPlan(true);
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          timeoutRef.current = window.setTimeout(() => {
            setActivatingTimedOut(true);
          }, 10000);
        },
        onDismiss: () => {
          setSubmittingPayment(false);
          access.setActivatingPlan(false);
        },
        onFailure: (msg) => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          setSubmittingPayment(false);
          access.setActivatingPlan(false);
          setActivatingTimedOut(false);
          setErrorMessage(msg);
        },
        onSuccess: async () => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          await access.refreshAccess();
          setSubmittingPayment(false);
          access.setActivatingPlan(false);
          setActivatingTimedOut(false);
          access.closeUpgradeSheet();
          showToast('CrestFlow Pro activated.', 'success');
        },
      });
    } catch (err) {
      setSubmittingPayment(false);
      access.setActivatingPlan(false);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to start checkout.');
    }
  };

  const handleRefreshStatus = async () => {
    if (isRefreshingStatus) return;
    setIsRefreshingStatus(true);
    setErrorMessage(null);
    try {
      await access.refreshAccess();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to refresh plan status.');
    } finally {
      setIsRefreshingStatus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex justify-end bg-bg-app"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-sheet-title"
      onClick={() => {
        if (!access.activatingPlan && !submittingPayment) access.closeUpgradeSheet();
      }}
    >
      <div
        className="w-full max-w-md h-full bg-bg-surface border-l border-border-default text-text-primary flex flex-col overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-border-default">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-primary">
              CrestFlow Pro
            </span>
            <h2 id="upgrade-sheet-title" className="text-lg font-semibold text-text-primary">
              {access.activatingPlan ? 'Activating your plan...' : 'Activate workspace access'}
            </h2>
            {access.upgradeContext?.benefit && !access.activatingPlan && (
              <p className="text-xs text-text-secondary leading-relaxed">{access.upgradeContext.benefit}</p>
            )}
          </div>
          {!access.activatingPlan && (
            <button type="button" onClick={access.closeUpgradeSheet} aria-label="Close upgrade sheet" className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised bg-transparent border-0 cursor-pointer">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 flex-1">
          {access.activatingPlan ? (
            <div className="rounded-xl bg-bg-surface-raised border border-border-default p-5 space-y-4 text-center">
              <Loader2 size={28} className="animate-spin text-text-primary mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-text-primary">Activating your plan...</p>
                <p className="text-xs text-text-secondary">
                  Verifying Razorpay signature and updating your entitlement.
                </p>
              </div>
              {activatingTimedOut && (
                <div className="rounded-lg bg-bg-surface border border-border-default p-3 text-left space-y-2">
                  <p className="text-xs text-text-secondary">
                    Verification is taking slightly longer than usual. Your webhook confirmation will apply automatically, or refresh status now.
                  </p>
                  <button
                    type="button"
                    disabled={isRefreshingStatus}
                    onClick={handleRefreshStatus}
                    className="w-full py-[9px] px-[13px] rounded-lg bg-bg-surface hover:bg-btn-secondary-hover border-0 text-xs font-semibold text-text-primary inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={isRefreshingStatus ? 'animate-spin' : ''} />
                    <span>{isRefreshingStatus ? 'Refreshing...' : 'Refresh status'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {canStartTrial && (
                <div className="rounded-xl bg-bg-surface-raised border border-border-default p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-primary">Start Free Trial</span>
                    <span className="text-xs font-semibold text-text-primary tabular-figures">₹0</span>
                  </div>
                  <p className="text-xs text-text-secondary">{TRIAL_PROMISE_COPY}</p>
                  <button
                    type="button"
                    disabled={startingTrial}
                    onClick={handleStartTrial}
                    className="w-full py-2.5 px-4 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-xs font-semibold cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
                  >
                    {startingTrial ? 'Starting trial...' : 'Start 7-day free trial'}
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Choose a plan
                </div>
                {PRO_PLANS.map((plan) => {
                  const id = plan.id as PaidPlanKey;
                  const selected = selectedPlan === id;
                  const isBestValue = Boolean(plan.isBestValue);
                  const planCampaign = computeBestPlanDiscount({ planKey: id, campaigns });
                  const planCoupon = appliedCoupon && appliedCoupon.planKey === id ? appliedCoupon : null;
                  const bestForCard =
                    planCoupon && planCoupon.discountPaise >= planCampaign.discountPaise ? planCoupon : planCampaign;
                  const displayPriceInr = Math.round(bestForCard.finalAmountPaise / 100);
                  const displayOrigInr = bestForCard.discountPaise > 0 ? plan.price : plan.originalPrice;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlan(id);
                        if (appliedCoupon && appliedCoupon.planKey !== id) setAppliedCoupon(null);
                      }}
                      className={`w-full text-left rounded-xl p-3.5 border transition-colors cursor-pointer ${
                        selected
                          ? isBestValue
                            ? 'bg-bg-surface-raised best-value-glow'
                            : 'bg-bg-surface-raised border-input-border-error'
                          : 'bg-bg-surface border-border-default hover:bg-bg-surface-raised'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-text-primary">{plan.name}</span>
                          {isBestValue && <span className="px-2 py-0.5 rounded bg-bg-surface-raised text-[10px] font-semibold text-text-primary">Best value</span>}
                          {plan.savingsBadge && <span className="text-[11px] font-semibold text-text-primary">{plan.savingsBadge}</span>}
                        </div>
                        <div className="text-right">
                          <div className="flex items-baseline justify-end gap-1">
                            <PlanPriceLockup
                              price={displayPriceInr}
                              originalPrice={displayOrigInr}
                              discountQualifier={bestForCard.discountName || plan.discountQualifier}
                              highlight={isBestValue}
                              size="compact"
                            />
                            <span className="text-xs font-normal text-text-secondary">{plan.interval}</span>
                          </div>
                          <div className="text-[11px] text-text-secondary tabular-figures">~₹{plan.monthlyEquivalent}/mo</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <CouponCodeInput
                planKey={selectedPlan}
                appliedPricing={appliedCoupon}
                onApply={setAppliedCoupon}
                onClear={() => setAppliedCoupon(null)}
                dark={true}
              />

              <div className="rounded-xl bg-bg-surface-raised border border-border-default p-3.5 space-y-2">
                {activePlanObj.features.slice(0, 4).map((feat) => (
                  <div key={feat} className="flex items-start gap-2 text-xs text-text-secondary">
                    <Check size={13} className="text-text-primary shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed flex items-start gap-2">
                <ShieldCheck size={14} className="shrink-0 text-text-secondary mt-0.5" /><span>{disclosureCopy}</span>
              </p>
              {errorMessage && (
                <div className="rounded-lg bg-bg-surface-raised border border-input-border-error p-3 flex items-start gap-2 text-xs text-accent-critical-critical">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" /><span>{errorMessage}</span>
                </div>
              )}
            </>
          )}
        </div>
        {!access.activatingPlan && (
          <div className="p-5 border-t border-border-default">
            <button type="button" disabled={submittingPayment || startingTrial} onClick={handleCheckout} className="w-full py-2.5 px-4 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-xs font-semibold cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg">
              {submittingPayment ? 'Opening Razorpay checkout...' : `Pay ₹${effectivePriceInr.toLocaleString('en-IN')} for ${activePlanObj.name}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default UpgradeSheet;
