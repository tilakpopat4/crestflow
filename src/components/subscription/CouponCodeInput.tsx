import React, { useState } from 'react';
import { Tag, Check, X, Loader2 } from 'lucide-react';
import type { PaidPlanKey } from '../../shared/pricing';
import type { ComputedPlanDiscount } from '../../shared/discounts';
import { validateCouponOnServer } from '../../lib/discountsApi';

interface CouponCodeInputProps {
  planKey: PaidPlanKey;
  appliedPricing: ComputedPlanDiscount | null;
  onApply: (pricing: ComputedPlanDiscount) => void;
  onClear: () => void;
  dark?: boolean;
}

/**
 * Reusable coupon code field that validates codes against /api/validate-coupon.
 */
export function CouponCodeInput({
  planKey,
  appliedPricing,
  onApply,
  onClear,
  dark = true,
}: CouponCodeInputProps) {
  const [code, setCode] = useState(appliedPricing?.couponCode || '');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      const res = await validateCouponOnServer(trimmed, planKey);
      if (res.valid === false || !('pricing' in res)) {
        setError('error' in res ? res.error : 'Invalid coupon code.');
        return;
      }
      setCode(res.pricing.couponCode || trimmed);
      onApply(res.pricing);
    } catch {
      setError('Could not verify coupon right now.');
    } finally {
      setChecking(false);
    }
  };

  if (appliedPricing?.appliedSource === 'coupon' && appliedPricing.couponCode) {
    const savedInr = Math.round(appliedPricing.discountPaise / 100);
    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
          dark
            ? 'bg-bg-surface-raised border-[#2DD4A0]/40 text-text-primary'
            : 'bg-[#F4FBF8] border-[#2DD4A0]/50 text-[#111111]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Check className="w-3.5 h-3.5 text-[#2DD4A0] shrink-0" />
          <span className="font-mono font-semibold uppercase truncate">{appliedPricing.couponCode}</span>
          <span className="text-[11px] opacity-80 truncate">
            {appliedPricing.discountName ? `(${appliedPricing.discountName}) ` : ''}-₹{savedInr.toLocaleString('en-IN')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setCode('');
            setError(null);
            onClear();
          }}
          className="p-1 rounded hover:opacity-80 bg-transparent border-0 cursor-pointer text-current shrink-0"
          aria-label="Remove coupon code"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <form onSubmit={handleApply} className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Tag className="w-3.5 h-3.5 text-text-secondary absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
            className={`w-full pl-8 pr-2.5 py-2 rounded-lg border text-xs font-mono uppercase outline-none transition-colors ${
              dark
                ? 'bg-bg-surface-raised border-border-default text-text-primary placeholder:text-text-secondary focus:border-border-strong'
                : 'bg-[#FFFFFF] border-[#E4E4E7] text-[#111111] placeholder:text-[#71717A] focus:border-[#111111]'
            }`}
          />
        </div>
        <button
          type="submit"
          disabled={checking || !code.trim()}
          className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 shrink-0 ${
            dark
              ? 'bg-bg-surface-raised border-border-default text-text-primary hover:bg-btn-secondary-hover'
              : 'bg-[#111111] border-[#111111] text-[#FFFFFF]'
          }`}
        >
          {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Apply'}
        </button>
      </form>
      {error && <p className="text-[11px] text-[#F0607A]">{error}</p>}
    </div>
  );
}
