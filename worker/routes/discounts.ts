import { Env, EntitlementRecord, PaidPlanKey } from '../types';
import { ServiceAccountCredentials, getFirestoreDoc, setFirestoreDoc } from '../firestore';
import { verifyFirebaseIdToken } from '../auth';
import { verifyAdminCaller } from './adminSubscriptions';
import { jsonResponse, getBearerToken } from './subscription';
import { resolvePaidPlanKey, SERVER_PLAN_CATALOG } from '../../src/shared/pricing';
import {
  ComputedPlanDiscount,
  DiscountRule,
  DiscountsConfig,
  MAX_PERCENT_DISCOUNT,
  MIN_PAYABLE_PAISE,
  PublicDiscountOffer,
  computeBestPlanDiscount,
  isDiscountActiveAt,
  isValidCouponCodeFormat,
  normalizeCouponCode,
} from '../../src/shared/discounts';

const DISCOUNTS_DOC_PATH = 'system_settings/discounts_config';
const VALID_PLANS = new Set<PaidPlanKey>(['monthly', 'quarterly', 'yearly']);

function safeInt(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

export async function loadDiscountsConfig(creds: ServiceAccountCredentials): Promise<DiscountsConfig> {
  const raw = await getFirestoreDoc(creds, DISCOUNTS_DOC_PATH).catch(() => null);
  const items = Array.isArray(raw?.items) ? (raw.items as DiscountRule[]) : [];
  return {
    items,
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : undefined,
    updatedBy: typeof raw?.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

function sanitizeIncomingRule(
  raw: any,
  existingById: Map<string, DiscountRule>,
  seenCodes: Set<string>,
  nowMs: number,
): { ok: true; rule: DiscountRule } | { ok: false; error: string } {
  const id = typeof raw?.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `disc_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
  const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 80) : '';
  if (!name) return { ok: false, error: 'Every discount must have a name.' };

  const kind = raw?.kind === 'coupon' ? 'coupon' : 'campaign';
  let code: string | undefined;
  if (kind === 'coupon') {
    code = normalizeCouponCode(raw?.code);
    if (!isValidCouponCodeFormat(code)) {
      return { ok: false, error: `Invalid coupon code "${raw?.code || ''}". Use 3-24 characters (A-Z, 0-9, _, -).` };
    }
    if (seenCodes.has(code)) {
      return { ok: false, error: `Duplicate coupon code "${code}".` };
    }
    seenCodes.add(code);
  }

  const discountType = raw?.discountType === 'flat' ? 'flat' : 'percent';
  const discountValue = safeInt(raw?.discountValue, 0);
  if (discountType === 'percent' && (discountValue < 1 || discountValue > MAX_PERCENT_DISCOUNT)) {
    return { ok: false, error: `Percentage discount for "${name}" must be between 1% and ${MAX_PERCENT_DISCOUNT}%.` };
  }
  if (discountType === 'flat' && discountValue < 1) {
    return { ok: false, error: `Flat discount for "${name}" must be at least ₹1.` };
  }

  const applicablePlans: PaidPlanKey[] = Array.isArray(raw?.applicablePlans)
    ? Array.from(
        new Set<PaidPlanKey>(
          (raw.applicablePlans as unknown[]).filter((p): p is PaidPlanKey => VALID_PLANS.has(p as PaidPlanKey)),
        ),
      )
    : [];
  if (applicablePlans.length === 0) {
    return { ok: false, error: `Select at least one plan for "${name}".` };
  }

  if (discountType === 'flat') {
    for (const pk of applicablePlans) {
      const maxFlatInr = Math.floor((SERVER_PLAN_CATALOG[pk].amountPaise - MIN_PAYABLE_PAISE) / 100);
      if (discountValue > maxFlatInr) {
        return { ok: false, error: `Flat discount ₹${discountValue} for "${name}" exceeds the ${pk} plan cap (max ₹${maxFlatInr}).` };
      }
    }
  }

  const startsAt = Number(raw?.startsAt);
  const endsAt = Number(raw?.endsAt);
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) {
    return { ok: false, error: `Discount "${name}" must have an end time after its start time.` };
  }

  const maxRedemptions =
    raw?.maxRedemptions === null || raw?.maxRedemptions === undefined || raw?.maxRedemptions === ''
      ? null
      : Math.max(1, safeInt(raw.maxRedemptions, 1));
  const perUserLimit = kind === 'coupon' ? Math.max(1, safeInt(raw?.perUserLimit, 1)) : 1;

  const prev = existingById.get(id);
  const rule: DiscountRule = {
    id,
    name,
    kind,
    ...(code ? { code } : {}),
    discountType,
    discountValue,
    applicablePlans,
    startsAt,
    endsAt,
    maxRedemptions,
    perUserLimit,
    redemptionCount: prev ? Math.max(0, prev.redemptionCount || 0) : 0,
    active: Boolean(raw?.active),
    createdAt: prev?.createdAt || nowMs,
    updatedAt: nowMs,
  };
  return { ok: true, rule };
}

/**
 * Public read endpoint: returns ONLY active automatic campaign offers (never coupon codes).
 */
export async function handleGetPublicDiscounts(request: Request, env: Env): Promise<Response> {
  try {
    const creds = parseSafeServiceAccount(env);
    const config = await loadDiscountsConfig(creds);
    const nowMs = Date.now();
    const campaigns: PublicDiscountOffer[] = config.items
      .filter((r) => r.kind === 'campaign' && isDiscountActiveAt(r, nowMs))
      .map((r) => ({
        id: r.id,
        name: r.name,
        discountType: r.discountType,
        discountValue: r.discountValue,
        applicablePlans: r.applicablePlans,
        startsAt: r.startsAt,
        endsAt: r.endsAt,
      }));
    return jsonResponse({ campaigns, serverNow: nowMs }, 200, request, env, { 'Cache-Control': 'no-store' });
  } catch {
    return jsonResponse({ campaigns: [], serverNow: Date.now() }, 200, request, env, { 'Cache-Control': 'no-store' });
  }
}

function parseSafeServiceAccount(env: Env): ServiceAccountCredentials {
  if (!env.FIREBASE_SERVICE_ACCOUNT) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT');
  return JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) as ServiceAccountCredentials;
}

/**
 * Admin GET /api/admin/discounts
 */
export async function handleGetAdminDiscounts(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const config = await loadDiscountsConfig(creds);
    return jsonResponse({ config }, 200, request, env, { 'Cache-Control': 'no-store' });
  } catch (err: any) {
    const msg = err?.message || 'Forbidden: Admin access required';
    const status = msg.includes('Missing') || msg.includes('JWT') || msg.includes('token') ? 401 : 403;
    return jsonResponse({ error: msg }, status, request, env);
  }
}

/**
 * Admin POST /api/admin/discounts
 */
export async function handleSaveAdminDiscounts(request: Request, env: Env): Promise<Response> {
  let adminEmail = '';
  let creds: ServiceAccountCredentials;
  try {
    const adminCtx = await verifyAdminCaller(request, env);
    adminEmail = adminCtx.verifiedUser.email || adminCtx.verifiedUser.uid;
    creds = adminCtx.creds;
  } catch (err: any) {
    const msg = err?.message || 'Forbidden: Admin access required';
    const status = msg.includes('Missing') || msg.includes('JWT') || msg.includes('token') ? 401 : 403;
    return jsonResponse({ error: msg }, status, request, env);
  }

  const body = (await request.json().catch(() => null)) as { items?: unknown[] } | null;
  if (!body || !Array.isArray(body.items)) {
    return jsonResponse({ error: 'Invalid payload: items array is required.' }, 400, request, env);
  }

  const existing = await loadDiscountsConfig(creds);
  const existingById = new Map(existing.items.map((r) => [r.id, r]));
  const seenCodes = new Set<string>();
  const nowMs = Date.now();
  const sanitized: DiscountRule[] = [];

  for (const raw of body.items.slice(0, 100)) {
    const res = sanitizeIncomingRule(raw, existingById, seenCodes, nowMs);
    if (!('rule' in res)) {
      return jsonResponse({ error: (res as { error: string }).error }, 400, request, env);
    }
    sanitized.push(res.rule);
  }

  const nextConfig: DiscountsConfig = {
    items: sanitized,
    updatedAt: nowMs,
    updatedBy: adminEmail,
  };
  await setFirestoreDoc(creds, DISCOUNTS_DOC_PATH, nextConfig);
  return jsonResponse({ success: true, config: nextConfig }, 200, request, env);
}

async function getUserCouponRedemptionDoc(
  creds: ServiceAccountCredentials,
  couponId: string,
  uid: string,
): Promise<{ count: number; paymentIds: string[] }> {
  const doc = await getFirestoreDoc(creds, `coupon_redemptions/${couponId}_${uid}`).catch(() => null);
  return {
    count: typeof doc?.count === 'number' ? doc.count : 0,
    paymentIds: Array.isArray(doc?.paymentIds) ? (doc.paymentIds as string[]) : [],
  };
}

/**
 * Authoritative server-side pricing & coupon validation used by /api/validate-coupon,
 * /api/create-subscription, and /api/create-order.
 */
export async function resolveServerPlanPricing(params: {
  creds: ServiceAccountCredentials;
  uid: string;
  planKey: PaidPlanKey;
  couponCode?: string | null;
  nowMs?: number;
}): Promise<{ ok: true; pricing: ComputedPlanDiscount } | { ok: false; error: string }> {
  const { creds, uid, planKey, couponCode, nowMs = Date.now() } = params;
  const config = await loadDiscountsConfig(creds);
  const campaigns = config.items.filter((r) => r.kind === 'campaign' && isDiscountActiveAt(r, nowMs));

  const normalizedCode = normalizeCouponCode(couponCode);
  let validatedCoupon: DiscountRule | null = null;

  if (normalizedCode) {
    if (!isValidCouponCodeFormat(normalizedCode)) {
      return { ok: false, error: 'Invalid coupon code format.' };
    }
    const found = config.items.find((r) => r.kind === 'coupon' && normalizeCouponCode(r.code) === normalizedCode);
    if (!found || !found.active) {
      return { ok: false, error: 'This coupon code is invalid or inactive.' };
    }
    if (nowMs < found.startsAt) {
      return { ok: false, error: 'This coupon code is not valid yet. It will become active when its scheduled duration starts.' };
    }
    if (nowMs > found.endsAt) {
      return { ok: false, error: 'This coupon code has expired.' };
    }
    if (!found.applicablePlans.includes(planKey)) {
      return { ok: false, error: `Coupon "${normalizedCode}" does not apply to the ${planKey} plan.` };
    }
    if (typeof found.maxRedemptions === 'number' && (found.redemptionCount || 0) >= found.maxRedemptions) {
      return { ok: false, error: 'This coupon code has reached its redemption limit.' };
    }
    const userUsage = await getUserCouponRedemptionDoc(creds, found.id, uid);
    const limit = Math.max(1, found.perUserLimit || 1);
    if (userUsage.count >= limit) {
      return { ok: false, error: 'You have already used this coupon code.' };
    }
    validatedCoupon = found;
  }

  const pricing = computeBestPlanDiscount({
    planKey,
    campaigns,
    validatedCoupon,
    nowMs,
  });
  return { ok: true, pricing };
}

/**
 * Authenticated POST /api/validate-coupon
 */
export async function handleValidateCoupon(request: Request, env: Env): Promise<Response> {
  const idToken = getBearerToken(request);
  if (!idToken) return jsonResponse({ error: 'Missing Authorization header' }, 401, request, env);

  let creds: ServiceAccountCredentials;
  let verifiedUser: { uid: string };
  try {
    creds = parseSafeServiceAccount(env);
    const projectId = env.FIREBASE_PROJECT_ID || creds.project_id;
    verifiedUser = await verifyFirebaseIdToken(idToken, projectId);
  } catch {
    return jsonResponse({ error: 'Authentication failed' }, 401, request, env);
  }

  const body = (await request.json().catch(() => ({}))) as { code?: string; planKey?: string; plan?: string };
  const code = normalizeCouponCode(body.code);
  if (!code) {
    return jsonResponse({ error: 'Please enter a coupon code.' }, 400, request, env);
  }

  const rawPlanInput = body.planKey || body.plan;
  if (rawPlanInput) {
    const paidPlanKey = resolvePaidPlanKey(rawPlanInput);
    if (!paidPlanKey) {
      return jsonResponse({ error: 'Please select a valid paid plan first.' }, 400, request, env);
    }
    const result = await resolveServerPlanPricing({
      creds,
      uid: verifiedUser.uid,
      planKey: paidPlanKey,
      couponCode: code,
    });
    if (!('pricing' in result)) {
      return jsonResponse({ valid: false, error: (result as { error: string }).error }, 400, request, env);
    }
    return jsonResponse({ valid: true, ...result.pricing }, 200, request, env);
  }

  // Validate across all paid plans so the pricing grid can update every applicable card
  const allKeys: PaidPlanKey[] = ['monthly', 'quarterly', 'yearly'];
  const plans: Partial<Record<PaidPlanKey, ComputedPlanDiscount>> = {};
  let firstError = 'This coupon code is invalid or inactive.';
  let matchedRule: DiscountRule | null = null;
  const nowMs = Date.now();
  const config = await loadDiscountsConfig(creds);
  const found = config.items.find((r) => r.kind === 'coupon' && normalizeCouponCode(r.code) === code);

  if (!found || !found.active) {
    return jsonResponse({ valid: false, error: 'This coupon code is invalid or inactive.' }, 400, request, env);
  }
  if (nowMs < found.startsAt) {
    return jsonResponse({ valid: false, error: 'This coupon code is not valid yet. It will become active when its scheduled duration starts.' }, 400, request, env);
  }
  if (nowMs > found.endsAt) {
    return jsonResponse({ valid: false, error: 'This coupon code has expired.' }, 400, request, env);
  }
  matchedRule = found;

  for (const pk of allKeys) {
    if (!matchedRule.applicablePlans.includes(pk)) continue;
    const res = await resolveServerPlanPricing({
      creds,
      uid: verifiedUser.uid,
      planKey: pk,
      couponCode: code,
      nowMs,
    });
    if ('pricing' in res) {
      plans[pk] = res.pricing;
    } else {
      firstError = (res as { error: string }).error;
    }
  }

  if (Object.keys(plans).length === 0) {
    return jsonResponse({ valid: false, error: firstError }, 400, request, env);
  }

  return jsonResponse({
    valid: true,
    code: matchedRule.code || code,
    name: matchedRule.name,
    discountType: matchedRule.discountType,
    discountValue: matchedRule.discountValue,
    applicablePlans: matchedRule.applicablePlans,
    endsAt: matchedRule.endsAt,
    plans,
  }, 200, request, env);
}

/**
 * Verifies the authoritative minimum payable amount for a payment/order.
 * Never trusts client-supplied or Razorpay-note discount amounts; only honors a
 * server-created pendingOrderId stored on `entitlements/{uid}` for the same plan.
 */
export async function resolveExpectedOrderAmountPaise(params: {
  creds: ServiceAccountCredentials;
  uid: string;
  existing: EntitlementRecord | null;
  resolvedKey: PaidPlanKey;
  orderId?: string | null;
  paymentId: string;
}): Promise<{ ok: true; expectedAmountPaise: number; usedCouponId: string | null } | { ok: false; error: string }> {
  const { creds, uid, existing, resolvedKey, orderId, paymentId } = params;
  const fullAmountPaise = SERVER_PLAN_CATALOG[resolvedKey].amountPaise;

  if (
    orderId &&
    existing?.pendingOrderId === orderId &&
    existing?.pendingOrderPlanKey === resolvedKey &&
    typeof existing?.pendingOrderAmountPaise === 'number' &&
    existing.pendingOrderAmountPaise >= MIN_PAYABLE_PAISE &&
    existing.pendingOrderAmountPaise <= fullAmountPaise
  ) {
    const usedCouponId = existing.pendingCouponId || null;
    if (usedCouponId) {
      const config = await loadDiscountsConfig(creds);
      const coupon = config.items.find((r) => r.id === usedCouponId);
      const usage = await getUserCouponRedemptionDoc(creds, usedCouponId, uid);
      const alreadyCountedThisPayment = usage.paymentIds.includes(paymentId);
      const limit = Math.max(1, coupon?.perUserLimit || 1);
      if (!alreadyCountedThisPayment && usage.count >= limit) {
        return { ok: false, error: 'Coupon code has already been redeemed.' };
      }
    }
    return {
      ok: true,
      expectedAmountPaise: existing.pendingOrderAmountPaise,
      usedCouponId,
    };
  }

  return { ok: true, expectedAmountPaise: fullAmountPaise, usedCouponId: null };
}

/**
 * Idempotently records a coupon redemption for (couponId, uid, paymentId).
 */
export async function recordCouponRedemptionOnce(params: {
  creds: ServiceAccountCredentials;
  couponId: string;
  uid: string;
  paymentId: string;
}): Promise<void> {
  const { creds, couponId, uid, paymentId } = params;
  const usage = await getUserCouponRedemptionDoc(creds, couponId, uid);
  if (usage.paymentIds.includes(paymentId)) return;

  const nowMs = Date.now();
  await setFirestoreDoc(creds, `coupon_redemptions/${couponId}_${uid}`, {
    couponId,
    uid,
    count: usage.count + 1,
    paymentIds: [...usage.paymentIds.slice(-19), paymentId],
    lastRedeemedAt: nowMs,
  });

  const config = await loadDiscountsConfig(creds);
  const idx = config.items.findIndex((r) => r.id === couponId);
  if (idx >= 0) {
    const updatedItems = [...config.items];
    updatedItems[idx] = {
      ...updatedItems[idx],
      redemptionCount: (updatedItems[idx].redemptionCount || 0) + 1,
      updatedAt: nowMs,
    };
    await setFirestoreDoc(creds, DISCOUNTS_DOC_PATH, {
      ...config,
      items: updatedItems,
      updatedAt: nowMs,
    });
  }
}
