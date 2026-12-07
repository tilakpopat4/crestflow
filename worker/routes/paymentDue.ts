import { Env } from '../types';
import { verifyFirebaseIdToken } from '../auth';
import { parseServiceAccount } from '../firestore';
import {
  getEntitlementFromFirestore,
  isPaidSubscriberRecord,
  writeEntitlement,
} from '../entitlements';
import { jsonResponse, getBearerToken } from './subscription';

/**
 * Marks `duePayment: true` strictly on the authenticated caller's server-side
 * entitlement record (`entitlements/{verifiedUser.uid}`) when Razorpay checkout
 * is dismissed or fails, while preserving active paid accounts.
 */
export async function handleMarkPaymentDue(request: Request, env: Env): Promise<Response> {
  const idToken = getBearerToken(request);
  if (!idToken) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401, request, env);
  }

  let creds;
  let verifiedUser;
  try {
    creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const projectId = env.FIREBASE_PROJECT_ID || creds.project_id;
    verifiedUser = await verifyFirebaseIdToken(idToken, projectId);
  } catch {
    return jsonResponse({ error: 'Authentication failed' }, 401, request, env);
  }

  const nowMs = Date.now();
  const existing = await getEntitlementFromFirestore(creds, verifiedUser.uid);

  // Never lock out an already active paid subscriber.
  if (existing && isPaidSubscriberRecord(existing, nowMs)) {
    return jsonResponse(
      {
        success: true,
        duePayment: Boolean(existing.duePayment),
        preservedActive: true,
      },
      200,
      request,
      env
    );
  }

  await writeEntitlement(creds, verifiedUser.uid, {
    userId: verifiedUser.uid,
    duePayment: true,
    updatedAt: new Date(nowMs).toISOString(),
  });

  return jsonResponse(
    {
      success: true,
      duePayment: true,
    },
    200,
    request,
    env
  );
}
