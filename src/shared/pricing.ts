/**
 * Canonical shared pricing, plan metadata, and trial promise copy.
 * Single source of truth consumed by both frontend (src/) and Worker (worker/).
 */

export type PlanIntervalKey = 'trial' | 'monthly' | 'quarterly' | 'yearly';
export type PaidPlanKey = 'monthly' | 'quarterly' | 'yearly';

export const TRIAL_DURATION_DAYS = 7;
export const GRACE_DURATION_DAYS = 3;
export const INACTIVE_REQUEST_PAUSE_DAYS = 30;
export const LIFETIME_VALID_UNTIL_ISO = '2099-12-31T23:59:59.000Z';

export const TRIAL_PROMISE_COPY = '7-day free trial, no card needed, no automatic charge.';

export interface PlanPricing {
  id: PlanIntervalKey;
  planCode: string;
  name: string;
  tabLabel?: string;
  price: number;
  originalPrice?: number;
  pricePaise: number;
  currency: string;
  interval: string;
  durationDays: number;
  periodLabel: string;
  monthlyEquivalent: number;
  dailyEquivalent: string;
  savingsBadge?: string;
  savingsAmount?: number;
  discountQualifier?: string;
  description: string;
  features: string[];
  disclosureText?: string;
  ctaLabel?: string;
  extraInfo?: string;
  isTrial?: boolean;
  isBestValue?: boolean;
}

export const TRIAL_PLAN: PlanPricing = {
  id: 'trial',
  planCode: 'pro_trial',
  name: '7-Day Free Trial',
  tabLabel: 'Trial',
  price: 0,
  pricePaise: 0,
  currency: 'INR',
  interval: '7 days',
  durationDays: TRIAL_DURATION_DAYS,
  periodLabel: 'for 7 days',
  monthlyEquivalent: 0,
  dailyEquivalent: '₹0.00/day',
  savingsBadge: 'No Card',
  description: TRIAL_PROMISE_COPY,
  isTrial: true,
  ctaLabel: 'Start 7-Day Free Trial',
  features: [
    'Unlimited clients, deliverables, and UPI QR invoices',
    'Token-scoped client invoice links and review portals',
    'Direct Gmail invoice delivery and due payment reminders',
  ],
};

export const PRO_PLANS: PlanPricing[] = [
  {
    id: 'monthly',
    planCode: 'pro_monthly',
    name: 'Pro Monthly',
    tabLabel: 'Monthly',
    price: 79,
    originalPrice: 109,
    pricePaise: 7900,
    currency: 'INR',
    interval: 'month',
    durationDays: 30,
    periodLabel: '/ month',
    monthlyEquivalent: 79,
    dailyEquivalent: '₹2.63/day',
    savingsBadge: '1st Month Intro',
    savingsAmount: 30,
    discountQualifier: '1st mo',
    description: '1st month ₹79 (₹109/mo regular). Save ₹30 once.',
    ctaLabel: 'Choose Monthly — ₹79',
    features: [
      'Save ₹30 on month 1 (28% off standard ₹109/mo)',
      'Branded UPI QR invoices and token-shared links',
      'Direct Gmail invoice delivery and due reminders',
    ],
  },
  {
    id: 'quarterly',
    planCode: 'pro_quarterly',
    name: 'Pro Quarterly',
    tabLabel: 'Quarterly',
    price: 299,
    originalPrice: 327,
    pricePaise: 29900,
    currency: 'INR',
    interval: '3 months',
    durationDays: 90,
    periodLabel: '/ 3 months',
    monthlyEquivalent: 100,
    dailyEquivalent: '₹3.32/day',
    savingsBadge: '3-Month Pack · Save ₹28',
    savingsAmount: 28,
    description: 'Billed every 3 months (~₹100/mo). Save ₹28.',
    ctaLabel: 'Choose Quarterly — ₹299',
    features: [
      'Save ₹28 vs standard ₹327 (3 × ₹109/mo)',
      'Client portals, Drive sync, and review links',
      'Full JSON & CSV workspace export anytime',
    ],
  },
  {
    id: 'yearly',
    planCode: 'pro_yearly',
    name: 'Pro Yearly',
    tabLabel: 'Yearly',
    price: 1109,
    originalPrice: 1308,
    pricePaise: 110900,
    currency: 'INR',
    interval: 'year',
    durationDays: 365,
    periodLabel: '/ year',
    monthlyEquivalent: 92,
    dailyEquivalent: '₹3.04/day',
    savingsBadge: 'Mega Value Pack',
    savingsAmount: 199,
    discountQualifier: 'Save ₹199',
    isBestValue: true,
    description: 'Biggest savings — Save ₹199 (~2 months free vs ₹109/mo).',
    ctaLabel: 'Get Yearly — ₹1,109',
    features: [
      'Biggest total discount: Save ₹199/year vs ₹1,308 (12 × ₹109)',
      '6.6× more savings than Monthly intro (15% off all 12 months)',
      'Unlimited invoices, deliverables, client portals & priority support',
    ],
  },
];

export const ALL_DISPLAY_PLANS: PlanPricing[] = [
  TRIAL_PLAN,
  ...PRO_PLANS,
];

export const SERVER_PLAN_CATALOG: Record<PaidPlanKey, {
  planCode: string;
  amountPaise: number;
  priceInr: number;
  durationDays: number;
  intervalLabel: string;
}> = {
  monthly: { planCode: 'pro_monthly', amountPaise: 7900, priceInr: 79, durationDays: 30, intervalLabel: 'month' },
  quarterly: { planCode: 'pro_quarterly', amountPaise: 29900, priceInr: 299, durationDays: 90, intervalLabel: '3 months' },
  yearly: { planCode: 'pro_yearly', amountPaise: 110900, priceInr: 1109, durationDays: 365, intervalLabel: 'year' },
};

/**
 * Computes the rounded whole-number discount percentage against a plan's stroked reference price.
 */
export function getPlanDiscountPercent(price: number, originalPrice?: number): number | null {
  if (!originalPrice || !Number.isFinite(originalPrice) || originalPrice <= price || price < 0) {
    return null;
  }
  const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
  return pct > 0 ? pct : null;
}

/**
 * Resolves a paid plan key from arbitrary user/config input; returns null for unknown or 'trial'.
 */
export function resolvePaidPlanKey(planKey?: string | null): PaidPlanKey | null {
  const clean = (planKey || '').toLowerCase().trim();
  if (clean === 'monthly' || clean === 'pro_monthly') return 'monthly';
  if (clean === 'quarterly' || clean === 'pro_quarterly') return 'quarterly';
  if (clean === 'yearly' || clean === 'pro_yearly' || clean === 'annual') return 'yearly';
  return null;
}

/**
 * Formats an unambiguous disclosure matching actual payment behavior:
 * - Trial: no card, no automatic charge
 * - Recurring subscription: billed today & auto-renews
 * - Order fallback: pay once until date, no auto-renewal
 */
export function getPlanDisclosureText(
  plan: PlanPricing,
  mode: 'subscription' | 'order' = 'subscription',
  baseDate = new Date()
): string {
  if (plan.disclosureText && plan.disclosureText.trim()) {
    return plan.disclosureText.trim();
  }
  if (plan.isTrial || plan.id === 'trial') {
    return TRIAL_PROMISE_COPY;
  }
  if (mode === 'order') {
    const endDate = new Date(baseDate.getTime() + plan.durationDays * 86400 * 1000);
    const formatted = endDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return `Pay once, valid until ${formatted}, no auto-renewal.`;
  }
  return `Charged ₹${plan.price.toLocaleString('en-IN')} today; renews every ${plan.interval} until cancelled.`;
}

/**
 * Legacy helper name retained for tests; delegates to getPlanDisclosureText.
 */
export function getTrialDisclosureText(
  plan: PlanPricing,
  baseDate = new Date(),
  mode: 'subscription' | 'order' = 'subscription'
): string {
  return getPlanDisclosureText(plan, mode, baseDate);
}
