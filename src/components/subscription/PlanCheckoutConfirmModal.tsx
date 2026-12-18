import React, { useEffect, useState } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import type { PaidPlanKey, PlanPricing } from '../../shared/pricing';
import { computeBestPlanDiscount, type ComputedPlanDiscount } from '../../shared/discounts';
import { usePublicDiscounts } from '../../lib/discountsApi';
import { CouponCodeInput } from './CouponCodeInput';

interface PlanCheckoutConfirmModalProps {
  plan: PlanPricing | null;
  dark?: boolean;
  isSubmitting: boolean;
  onConfirm: (plan: PlanPricing, couponCode?: string) => void;
  onClose: () => void;
}

/**
 * Compact checkout confirmation modal shown after selecting a paid plan,
 * allowing optional coupon code entry before launching Razorpay.
 */
export function PlanCheckoutConfirmModal({
  plan,
  dark = false,
  isSubmitting,
  onConfirm,
  onClose,
}: PlanCheckoutConfirmModalProps) {
  const [appliedCoupon, setAppliedCoupon] = useState<ComputedPlanDiscount | null>(null);
  const { campaigns } = usePublicDiscounts();

  useEffect(() => {
    setAppliedCoupon(null);
  }, [plan?.id]);

  useEffect(() => {
    if (!plan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [plan, isSubmitting, onClose]);

  if (!plan || plan.isTrial || plan.id === 'trial') return null;

  const planKey = plan.id as PaidPlanKey;
  const campaignPricing = computeBestPlanDiscount({ planKey, campaigns });
  const effectivePricing =
    appliedCoupon && appliedCoupon.planKey === planKey && appliedCoupon.discountPaise >= campaignPricing.discountPaise
      ? appliedCoupon
      : campaignPricing;

  const baseInr = Math.round(effectivePricing.basePaise / 100);
  const discountInr = Math.round(effectivePricing.discountPaise / 100);
  const finalInr = Math.round(effectivePricing.finalAmountPaise / 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-checkout-confirm-title"
      onClick={() => { if (!isSubmitting) onClose(); }}
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-2xl ${
          dark
            ? 'bg-bg-surface border-border-default text-text-primary'
            : 'bg-[#FFFFFF] border-[#E4E4E7] text-[#111111]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${dark ? 'text-text-secondary' : 'text-[#71717A]'}`}>
              Confirm Plan
            </p>
            <h3 id="plan-checkout-confirm-title" className="text-lg font-semibold mt-0.5">
              {plan.name} <span className={`text-sm font-normal ${dark ? 'text-text-secondary' : 'text-[#71717A]'}`}>{plan.periodLabel}</span>
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-transparent border-0 cursor-pointer opacity-70 hover:opacity-100 text-current"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <CouponCodeInput
          planKey={planKey}
          appliedPricing={appliedCoupon}
          onApply={setAppliedCoupon}
          onClear={() => setAppliedCoupon(null)}
          dark={dark}
        />

        <div className={`rounded-xl border p-3.5 space-y-2 text-xs ${dark ? 'bg-bg-surface-raised border-border-default' : 'bg-[#FAFAFA] border-[#E4E4E7]'}`}>
          <div className="flex items-center justify-between">
            <span className={dark ? 'text-text-secondary' : 'text-[#71717A]'}>Plan price</span>
            <span className="font-mono tabular-nums">₹{baseInr.toLocaleString('en-IN')}</span>
          </div>
          {discountInr > 0 && (
            <div className="flex items-center justify-between text-[#2DD4A0]">
              <span>{effectivePricing.discountName || 'Discount'}</span>
              <span className="font-mono tabular-nums">-₹{discountInr.toLocaleString('en-IN')}</span>
            </div>
          )}
          <div className={`flex items-center justify-between pt-2 border-t font-semibold text-sm ${dark ? 'border-border-default' : 'border-[#E4E4E7]'}`}>
            <span>Total payable</span>
            <span className="font-mono tabular-nums">₹{finalInr.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <p className={`text-[11px] flex items-center gap-1.5 ${dark ? 'text-text-secondary' : 'text-[#71717A]'}`}>
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Secured by Razorpay. Final price is verified on the server.</span>
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
              dark ? 'bg-bg-surface-raised border-border-default text-text-primary' : 'bg-[#FFFFFF] border-[#E4E4E7] text-[#111111]'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onConfirm(plan, effectivePricing.couponCode || undefined)}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Opening Razorpay...' : `Proceed to Pay ₹${finalInr.toLocaleString('en-IN')}`}
          </button>
        </div>
      </div>
    </div>
  );
}
