import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_PAYABLE_PAISE,
  computeBestPlanDiscount,
  computeDiscountPaiseForBase,
  isDiscountActiveAt,
  isValidCouponCodeFormat,
  normalizeCouponCode,
  type DiscountRule,
} from '../src/shared/discounts';
import { SERVER_PLAN_CATALOG } from '../src/shared/pricing';

test('coupon code normalization and format validation', () => {
  assert.equal(normalizeCouponCode('  crest-20  '), 'CREST-20');
  assert.equal(isValidCouponCodeFormat('CREST-20'), true);
  assert.equal(isValidCouponCodeFormat('AB'), false);
  assert.equal(isValidCouponCodeFormat('BAD CODE!'), false);
});

test('percentage and flat discounts respect ₹1 minimum payable floor', () => {
  const base = SERVER_PLAN_CATALOG.monthly.amountPaise; // 7900
  const maxPctDiscount = computeDiscountPaiseForBase(base, 'percent', 99);
  assert.equal(maxPctDiscount, Math.floor((base * 95) / 100));
  assert.ok(base - maxPctDiscount >= MIN_PAYABLE_PAISE);

  const hugeFlatDiscount = computeDiscountPaiseForBase(base, 'flat', 500);
  assert.equal(hugeFlatDiscount, base - MIN_PAYABLE_PAISE);
  assert.equal(base - hugeFlatDiscount, MIN_PAYABLE_PAISE);
});

test('duration window enforces startsAt and endsAt boundaries', () => {
  const rule: DiscountRule = {
    id: 'd1',
    name: 'Flash Sale',
    kind: 'campaign',
    discountType: 'percent',
    discountValue: 20,
    applicablePlans: ['monthly', 'yearly'],
    startsAt: 1000,
    endsAt: 2000,
    redemptionCount: 0,
    active: true,
    createdAt: 500,
    updatedAt: 500,
  };
  assert.equal(isDiscountActiveAt(rule, 999), false);
  assert.equal(isDiscountActiveAt(rule, 1000), true);
  assert.equal(isDiscountActiveAt(rule, 2000), true);
  assert.equal(isDiscountActiveAt(rule, 2001), false);
});

test('computeBestPlanDiscount picks best non-stacking discount and respects plan scope', () => {
  const now = 1500;
  const campaign: DiscountRule = {
    id: 'camp1',
    name: 'Launch 10%',
    kind: 'campaign',
    discountType: 'percent',
    discountValue: 10,
    applicablePlans: ['monthly', 'yearly'],
    startsAt: 1000,
    endsAt: 2000,
    redemptionCount: 0,
    active: true,
    createdAt: 1000,
    updatedAt: 1000,
  };
  const coupon: DiscountRule = {
    id: 'coup1',
    name: 'VIP 25%',
    kind: 'coupon',
    code: 'VIP25',
    discountType: 'percent',
    discountValue: 25,
    applicablePlans: ['yearly'],
    startsAt: 1000,
    endsAt: 2000,
    redemptionCount: 0,
    perUserLimit: 1,
    active: true,
    createdAt: 1000,
    updatedAt: 1000,
  };

  // On yearly, VIP25 (25%) beats Launch 10% without stacking
  const yearlyRes = computeBestPlanDiscount({
    planKey: 'yearly',
    campaigns: [campaign],
    validatedCoupon: coupon,
    nowMs: now,
  });
  assert.equal(yearlyRes.appliedSource, 'coupon');
  assert.equal(yearlyRes.couponCode, 'VIP25');
  assert.equal(yearlyRes.discountPaise, Math.floor((SERVER_PLAN_CATALOG.yearly.amountPaise * 25) / 100));

  // On monthly, VIP25 doesn't apply so Launch 10% applies
  const monthlyRes = computeBestPlanDiscount({
    planKey: 'monthly',
    campaigns: [campaign],
    validatedCoupon: coupon,
    nowMs: now,
  });
  assert.equal(monthlyRes.appliedSource, 'campaign');
  assert.equal(monthlyRes.discountName, 'Launch 10%');

  // On quarterly, neither applies
  const quarterlyRes = computeBestPlanDiscount({
    planKey: 'quarterly',
    campaigns: [campaign],
    validatedCoupon: coupon,
    nowMs: now,
  });
  assert.equal(quarterlyRes.appliedSource, null);
  assert.equal(quarterlyRes.finalAmountPaise, SERVER_PLAN_CATALOG.quarterly.amountPaise);
});
