/**
 * Canonical discount & coupon schema and deterministic server-safe price math.
 * Consumed by both Cloudflare Worker (worker/) and frontend UI (src/).
 */

import { PaidPlanKey, SERVER_PLAN_CATALOG } from './pricing';

export type DiscountKind = 'campaign' | 'coupon';
export type DiscountValueType = 'percent' | 'flat';

export interface DiscountRule {
  id: string;
  name: string;
  kind: DiscountKind;
  code?: string;
  discountType: DiscountValueType;
  /** Percentage (1..95) when discountType === 'percent', or INR amount when 'flat'. */
  discountValue: number;
  applicablePlans: PaidPlanKey[];
  /** Epoch ms start time (inclusive). */
  startsAt: number;
  /** Epoch ms end time (inclusive). */
  endsAt: number;
  /** Optional global redemption cap (null/undefined = unlimited). */
  maxRedemptions?: number | null;
  /** Per-user redemption cap (defaults to 1 for coupons). */
  perUserLimit?: number;
  redemptionCount: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DiscountsConfig {
  items: DiscountRule[];
  updatedAt?: number;
  updatedBy?: string;
}

export interface PublicDiscountOffer {
  id: string;
  name: string;
  discountType: DiscountValueType;
  discountValue: number;
  applicablePlans: PaidPlanKey[];
  startsAt: number;
  endsAt: number;
}

export interface ComputedPlanDiscount {
  planKey: PaidPlanKey;
  basePaise: number;
  discountPaise: number;
  finalAmountPaise: number;
  appliedSource: DiscountKind | null;
  discountId: string | null;
  discountName: string | null;
  couponCode: string | null;
  endsAt: number | null;
}

export const MIN_PAYABLE_PAISE = 100; // ₹1 Razorpay minimum
export const MAX_PERCENT_DISCOUNT = 95;
const CODE_REGEX = /^[A-Z0-9_-]{3,24}$/;

export function normalizeCouponCode(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
}

export function isValidCouponCodeFormat(code: string): boolean {
  return CODE_REGEX.test(code);
}

export function isDiscountActiveAt(rule: Pick<DiscountRule, 'active' | 'startsAt' | 'endsAt'>, nowMs: number): boolean {
  return Boolean(rule.active) && Number.isFinite(rule.startsAt) && Number.isFinite(rule.endsAt) && nowMs >= rule.startsAt && nowMs <= rule.endsAt;
}

export function computeDiscountPaiseForBase(
  basePaise: number,
  discountType: DiscountValueType,
  discountValue: number,
): number {
  if (!Number.isFinite(basePaise) || basePaise <= MIN_PAYABLE_PAISE) return 0;
  if (!Number.isFinite(discountValue) || discountValue <= 0) return 0;

  let rawDiscountPaise = 0;
  if (discountType === 'percent') {
    const pct = Math.min(MAX_PERCENT_DISCOUNT, Math.max(1, Math.floor(discountValue)));
    rawDiscountPaise = Math.floor((basePaise * pct) / 100);
  } else {
    rawDiscountPaise = Math.round(discountValue * 100);
  }

  const maxAllowedDiscount = Math.max(0, basePaise - MIN_PAYABLE_PAISE);
  return Math.min(maxAllowedDiscount, Math.max(0, rawDiscountPaise));
}

/**
 * Picks the single best active discount (non-stacking) among matching campaigns
 * and an optional pre-validated coupon rule.
 */
export function computeBestPlanDiscount(params: {
  planKey: PaidPlanKey;
  campaigns?: PublicDiscountOffer[] | DiscountRule[];
  validatedCoupon?: DiscountRule | null;
  nowMs?: number;
}): ComputedPlanDiscount {
  const { planKey, campaigns = [], validatedCoupon = null, nowMs = Date.now() } = params;
  const basePaise = SERVER_PLAN_CATALOG[planKey].amountPaise;

  let best: ComputedPlanDiscount = {
    planKey,
    basePaise,
    discountPaise: 0,
    finalAmountPaise: basePaise,
    appliedSource: null,
    discountId: null,
    discountName: null,
    couponCode: null,
    endsAt: null,
  };

  for (const camp of campaigns) {
    if (!camp.applicablePlans.includes(planKey)) continue;
    if ('active' in camp && !camp.active) continue;
    if (nowMs < camp.startsAt || nowMs > camp.endsAt) continue;

    const dPaise = computeDiscountPaiseForBase(basePaise, camp.discountType, camp.discountValue);
    if (dPaise > best.discountPaise) {
      best = {
        planKey,
        basePaise,
        discountPaise: dPaise,
        finalAmountPaise: basePaise - dPaise,
        appliedSource: 'campaign',
        discountId: camp.id,
        discountName: camp.name,
        couponCode: null,
        endsAt: camp.endsAt,
      };
    }
  }

  if (
    validatedCoupon &&
    validatedCoupon.kind === 'coupon' &&
    isDiscountActiveAt(validatedCoupon, nowMs) &&
    validatedCoupon.applicablePlans.includes(planKey)
  ) {
    const cPaise = computeDiscountPaiseForBase(basePaise, validatedCoupon.discountType, validatedCoupon.discountValue);
    if (cPaise >= best.discountPaise && cPaise > 0) {
      best = {
        planKey,
        basePaise,
        discountPaise: cPaise,
        finalAmountPaise: basePaise - cPaise,
        appliedSource: 'coupon',
        discountId: validatedCoupon.id,
        discountName: validatedCoupon.name,
        couponCode: validatedCoupon.code || null,
        endsAt: validatedCoupon.endsAt,
      };
    }
  }

  return best;
}
