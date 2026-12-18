import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Tag, Check, X, Loader2 } from 'lucide-react';
import type { PaidPlanKey } from '../../shared/pricing';
import type { ComputedPlanDiscount } from '../../shared/discounts';
import {
  validateCouponAcrossPlans,
  validateCouponOnServer,
  type ValidatedCouponBundle,
} from '../../lib/discountsApi';
import { CouponCelebrationBurst } from './CouponCelebrationBurst';

interface CouponCodeInputProps {
  planKey?: PaidPlanKey;
  appliedPricing?: ComputedPlanDiscount | null;
  appliedBundle?: ValidatedCouponBundle | null;
  onApply?: (pricing: ComputedPlanDiscount) => void;
  onApplyBundle?: (bundle: ValidatedCouponBundle) => void;
  onClear: () => void;
  dark?: boolean;
}

/**
 * Reusable coupon code field that validates codes against /api/validate-coupon
 * and plays a minimal party-popper + firecracker burst when applied.
 */
export function CouponCodeInput({
  planKey,
  appliedPricing,
  appliedBundle,
  onApply,
  onApplyBundle,
  onClear,
  dark = true,
}: CouponCodeInputProps) {
  const [code, setCode] = useState(appliedBundle?.code || appliedPricing?.couponCode || '');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const reduced = useReducedMotion();

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError('Enter a coupon code.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      if (planKey && onApply) {
        const res = await validateCouponOnServer(trimmed, planKey);
        if (res.valid === false || !('pricing' in res)) {
          setError('error' in res ? res.error : 'Invalid coupon code.');
          return;
        }
        setCode(res.pricing.couponCode || trimmed);
        setBurstKey((k) => k + 1);
        onApply(res.pricing);
      } else if (onApplyBundle) {
        const res = await validateCouponAcrossPlans(trimmed);
        if (res.valid === false || !('bundle' in res)) {
          setError('error' in res ? res.error : 'Invalid coupon code.');
          return;
        }
        setCode(res.bundle.code);
        setBurstKey((k) => k + 1);
        onApplyBundle(res.bundle);
      }
    } catch {
      setError('Could not verify coupon right now.');
    } finally {
      setChecking(false);
    }
  };

  const activeCode =
    appliedBundle?.code ||
    (appliedPricing?.appliedSource === 'coupon' ? appliedPricing.couponCode : null);

  const discountLabel = appliedBundle
    ? `${appliedBundle.name}${appliedBundle.discountType === 'percent' ? ` · ${appliedBundle.discountValue}% OFF` : ` · ₹${appliedBundle.discountValue} OFF`}`
    : `${appliedPricing?.discountName ? `${appliedPricing.discountName} · ` : ''}-₹${Math.round((appliedPricing?.discountPaise || 0) / 100).toLocaleString('en-IN')}`;

  return (
    <div className="relative">
      <CouponCelebrationBurst burstKey={burstKey} />
      <AnimatePresence mode="wait" initial={false}>
        {activeCode ? (
          <motion.div
            key="applied"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-full border text-xs shadow-sm ${
              dark
                ? 'bg-[#1B1B22] border-[#2A2A33] text-[#F7F7F8]'
                : 'bg-[#111111] border-[#111111] text-[#F7F7F8]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#2DD4A0]/20 text-[#2DD4A0] shrink-0">
                <Check className="w-2.5 h-2.5 stroke-[2.75]" />
              </span>
              <span className="font-mono font-semibold tracking-wide uppercase truncate">{activeCode}</span>
              <span className="h-3 w-px bg-[#FFFFFF]/20 shrink-0" aria-hidden="true" />
              <span className="text-[11px] text-[#A1A1AA] truncate">{discountLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCode('');
                setError(null);
                onClear();
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-[#A1A1AA] hover:text-[#FFFFFF] hover:bg-[#FFFFFF]/10 bg-transparent border-0 cursor-pointer transition-colors shrink-0"
              aria-label="Remove coupon code"
            >
              <span>Remove</span>
              <X className="w-3 h-3" />
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="input"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-1.5"
          >
            <form onSubmit={handleApply} className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (error) setError(null);
                  }}
                  placeholder="Have a coupon code?"
                  maxLength={24}
                  aria-label="Coupon code"
                  className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs font-mono uppercase outline-none transition-colors ${
                    dark
                      ? 'bg-bg-surface-raised border-border-default text-text-primary placeholder:text-text-secondary focus:border-border-strong'
                      : 'bg-[#FFFFFF] border-[#E4E4E7] text-[#111111] placeholder:text-[#71717A] focus:border-[#111111]'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={checking || !code.trim()}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 shrink-0 transition-colors ${
                  dark
                    ? 'bg-bg-surface-raised border-border-default text-text-primary hover:bg-btn-secondary-hover'
                    : 'bg-[#111111] border-[#111111] text-[#FFFFFF]'
                }`}
              >
                {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Apply'}
              </button>
            </form>
            {error && <p className="text-[11px] text-[#F0607A]">{error}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
