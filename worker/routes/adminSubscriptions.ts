import { Env } from '../types';
import { verifyFirebaseIdToken } from '../auth';
import { parseServiceAccount, getGoogleAccessToken, toFirestoreValue } from '../firestore';
import {
  buildLifetimeEntitlement,
  getEntitlementFromFirestore,
  writeEntitlement,
} from '../entitlements';
import { jsonResponse, getBearerToken } from './subscription';

const SUPER_ADMIN_EMAIL = 'tilakpopat2007@gmail.com';

export async function verifyAdminCaller(request: Request, env: Env) {
  const idToken = getBearerToken(request);
  if (!idToken) throw new Error('Missing Authorization header');
  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const projectId = env.FIREBASE_PROJECT_ID || creds.project_id;
  const verifiedUser = await verifyFirebaseIdToken(idToken, projectId, env);
  const callerEmail = (verifiedUser.email || '').trim().toLowerCase();

  let isAuthorized = verifiedUser.admin === true;
  if (!isAuthorized && verifiedUser.email_verified === true && callerEmail) {
    isAuthorized = callerEmail === SUPER_ADMIN_EMAIL;
    if (!isAuthorized) {
      try {
        const token = await getGoogleAccessToken(creds);
        const url = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/admin_users/${encodeURIComponent(callerEmail)}`;
        const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        isAuthorized = res.status === 200;
      } catch {
        isAuthorized = false;
      }
    }
  }

  if (!isAuthorized) {
    throw new Error('Unauthorized: Admin access required');
  }
  return { verifiedUser, creds };
}

async function updateProfileMirror(creds: any, userId: string, fields: Record<string, any>) {
  try {
    const token = await getGoogleAccessToken(creds);
    const fieldPaths = Object.keys(fields);
    const firestoreFields: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      firestoreFields[k] = toFirestoreValue(v);
    }
    const updateMask = fieldPaths.map((fp) => `updateMask.fieldPaths=${encodeURIComponent(fp)}`).join('&');
    const url = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/profiles/${userId}?${updateMask}`;
    await fetch(url, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: firestoreFields }),
    });
  } catch (err) {
    console.warn('[adminSubscriptions] Profile mirror warning:', err);
  }
}

export async function handleAdminGrantSubscription(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const body = (await request.json().catch(() => ({}))) as any;
    const { userId, days = 30, lifetime = false, plan } = body;
    if (!userId) return jsonResponse({ error: 'Missing userId parameter' }, 400, request, env);

    const now = Date.now();
    const existing = await getEntitlementFromFirestore(creds, userId).catch(() => null);
    const isLifetimeRequest = lifetime === true || String(plan || '').trim().toLowerCase() === 'lifetime';

    if (isLifetimeRequest) {
      const rec = buildLifetimeEntitlement(userId, existing?.userEmail, existing?.userName);
      await writeEntitlement(creds, userId, rec);
      await updateProfileMirror(creds, userId, {
        subscriptionStatus: 'active',
        subscriptionPlan: 'lifetime',
        updatedAt: now,
      });
      return jsonResponse({ success: true, userId, status: 'active', plan: 'lifetime', validUntil: rec.validUntil }, 200, request, env);
    }

    const currentEnd = existing?.validUntil ? new Date(existing.validUntil).getTime() : 0;
    const base = currentEnd > now ? currentEnd : now;
    const isTrialRequest = String(plan || '').trim().toLowerCase() === 'trial';
    const grantDays = isTrialRequest ? Number(days) || 7 : Number(days);
    const newEndMs = base + grantDays * 86400 * 1000;
    const validUntil = new Date(newEndMs).toISOString();

    const nextStatus = isTrialRequest ? 'trialing' : 'active';
    const nextPlan = isTrialRequest ? 'pro_trial' : 'pro_monthly';
    const nextCycle = isTrialRequest ? 'trial' : 'monthly';

    await writeEntitlement(creds, userId, {
      userId,
      status: nextStatus,
      plan: nextPlan,
      billingCycle: nextCycle,
      validUntil,
      ...(isTrialRequest ? { trialStartedAt: new Date(now).toISOString() } : {}),
      graceUntil: null,
      cancelAtPeriodEnd: false,
      duePayment: false,
      trialUsed: isTrialRequest ? true : Boolean(existing?.trialUsed),
      updatedAt: new Date(now).toISOString(),
    });

    await updateProfileMirror(creds, userId, {
      subscriptionStatus: nextStatus,
      subscriptionPlan: nextPlan,
      currentPeriodEnd: newEndMs,
      updatedAt: now,
    });

    return jsonResponse({ success: true, userId, status: nextStatus, plan: nextPlan, validUntil }, 200, request, env);
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Failed to grant entitlement' }, 403, request, env);
  }
}

export async function handleAdminRevokeSubscription(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const body = (await request.json().catch(() => ({}))) as any;
    const { userId, suspend = false } = body;
    if (!userId) return jsonResponse({ error: 'Missing userId parameter' }, 400, request, env);

    const now = Date.now();
    const validUntil = new Date(now - 1000).toISOString();
    const nextStatus = suspend ? 'suspended' : 'expired';

    await writeEntitlement(creds, userId, {
      userId,
      status: nextStatus,
      plan: 'none',
      validUntil,
      graceUntil: null,
      cancelAtPeriodEnd: false,
      duePayment: false,
      updatedAt: new Date(now).toISOString(),
    });

    await updateProfileMirror(creds, userId, {
      subscriptionStatus: nextStatus,
      subscriptionPlan: 'none',
      currentPeriodEnd: now,
      updatedAt: now,
    });

    return jsonResponse({ success: true, userId, status: nextStatus }, 200, request, env);
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Failed to revoke entitlement' }, 403, request, env);
  }
}

export async function handleAdminSetFreshUser(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const body = (await request.json().catch(() => ({}))) as any;
    const { userId, enabled = true } = body;
    if (!userId) return jsonResponse({ error: 'Missing userId parameter' }, 400, request, env);

    const now = Date.now();
    const isEnabled = Boolean(enabled);

    if (isEnabled) {
      await writeEntitlement(creds, userId, {
        userId,
        status: 'none',
        plan: 'none',
        billingCycle: null,
        validUntil: null,
        trialStartedAt: null,
        graceUntil: null,
        cancelAtPeriodEnd: false,
        duePayment: false,
        trialUsed: false,
        updatedAt: new Date(now).toISOString(),
      });
    }

    await updateProfileMirror(creds, userId, {
      alwaysFreshUser: isEnabled,
      ...(isEnabled ? { subscriptionStatus: 'none', subscriptionPlan: 'none' } : {}),
      updatedAt: now,
    });

    return jsonResponse({ success: true, userId, alwaysFreshUser: isEnabled }, 200, request, env);
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Failed to update fresh user mode' }, 403, request, env);
  }
}
