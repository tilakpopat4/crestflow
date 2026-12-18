import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import type { PaidPlanKey } from '../shared/pricing';
import type {
  ComputedPlanDiscount,
  DiscountRule,
  DiscountsConfig,
  PublicDiscountOffer,
} from '../shared/discounts';

export async function fetchPublicDiscounts(): Promise<PublicDiscountOffer[]> {
  try {
    const res = await fetch('/api/discounts/public', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as { campaigns?: PublicDiscountOffer[] };
    return Array.isArray(data.campaigns) ? data.campaigns : [];
  } catch {
    return [];
  }
}

export function usePublicDiscounts() {
  const [campaigns, setCampaigns] = useState<PublicDiscountOffer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchPublicDiscounts().then((list) => {
      if (!active) return;
      setCampaigns(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return { campaigns, loading };
}

export async function validateCouponOnServer(
  code: string,
  planKey: PaidPlanKey,
): Promise<{ valid: true; pricing: ComputedPlanDiscount } | { valid: false; error: string }> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    return { valid: false, error: 'Please sign in first to apply a coupon code.' };
  }

  const res = await fetch('/api/validate-coupon', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ code: code.trim().toUpperCase(), planKey }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ComputedPlanDiscount> & {
    valid?: boolean;
    error?: string;
  };

  if (!res.ok || !data.valid) {
    return { valid: false, error: data.error || 'Invalid or expired coupon code.' };
  }
  return { valid: true, pricing: data as ComputedPlanDiscount };
}

export interface ValidatedCouponBundle {
  code: string;
  name: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  applicablePlans: PaidPlanKey[];
  endsAt: number;
  plans: Partial<Record<PaidPlanKey, ComputedPlanDiscount>>;
}

export async function validateCouponAcrossPlans(
  code: string,
): Promise<{ valid: true; bundle: ValidatedCouponBundle } | { valid: false; error: string }> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    return { valid: false, error: 'Please sign in first to apply a coupon code.' };
  }

  const res = await fetch('/api/validate-coupon', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ code: code.trim().toUpperCase() }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ValidatedCouponBundle> & {
    valid?: boolean;
    error?: string;
  };

  if (!res.ok || !data.valid || !data.plans) {
    return { valid: false, error: data.error || 'Invalid or expired coupon code.' };
  }
  return { valid: true, bundle: data as ValidatedCouponBundle };
}

export async function fetchAdminDiscounts(): Promise<DiscountsConfig> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Admin authentication required.');
  const res = await fetch('/api/admin/discounts', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as { config?: DiscountsConfig; error?: string };
  if (!res.ok) throw new Error(data.error || 'Failed to load discounts.');
  return data.config || { items: [] };
}

export async function saveAdminDiscounts(items: DiscountRule[]): Promise<DiscountsConfig> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Admin authentication required.');
  const res = await fetch('/api/admin/discounts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ items }),
  });
  const data = (await res.json().catch(() => ({}))) as { config?: DiscountsConfig; error?: string };
  if (!res.ok || !data.config) throw new Error(data.error || 'Failed to save discounts.');
  return data.config;
}
