/**
 * CrestFlow Client Lead Request Notification Route
 * Alerts the freelancer when a prospective client submits an onboarding intake form.
 */

import { Env } from '../types';
import { parseServiceAccount, getGoogleAccessToken } from '../firestore';
import { getEntitlementFromFirestore, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';
import { enqueueEmailJob } from '../emailQueue';
import { dispatchEmailJob } from '../emailDispatcher';
import { SupportedEventType } from '../emailTemplates';
import { jsonResponse } from './subscription';
import { EMAIL_REGEX } from './emailSchedule';
import { checkRateLimit, verifyContactTurnstile } from './notifications';

const FREELANCER_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * POST /api/notify/new-client-request
 * Public onboarding intake notification with Turnstile verification, KV rate limits, and strict validation.
 */
export async function handleNotifyNewClientRequest(request: Request, env: Env): Promise<Response> {
  const clientIp = request.headers.get('cf-connecting-ip') || 'unknown_ip';
  const ipRate = await checkRateLimit(`client_req_ip_${clientIp}`, 5, 60000, env);
  if (ipRate === 'unavailable') return jsonResponse({ error: 'Service temporarily unavailable.' }, 503);
  if (ipRate === 'limited') return jsonResponse({ error: 'Too many requests. Please try again shortly.' }, 429);

  const contentLen = Number(request.headers.get('content-length') || 0);
  if (contentLen > 16384) return jsonResponse({ error: 'Payload too large' }, 413);

  let body: any;
  try {
    const rawText = await request.text();
    if (rawText.length > 16384) return jsonResponse({ error: 'Payload too large' }, 413);
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const turnstileStatus = await verifyContactTurnstile(
    env.TURNSTILE_SECRET_KEY,
    typeof body?.turnstileToken === 'string' ? body.turnstileToken.trim() : '',
    clientIp
  );
  if (turnstileStatus === 'missing') return jsonResponse({ error: 'Verification token is required.' }, 400);
  if (turnstileStatus === 'invalid') return jsonResponse({ error: 'Human verification failed.' }, 403);

  const { freelancerId, clientName, contactName, contactEmail, contactPhone, instagram, proposedRate, projectDetails, requestId } = body || {};

  if (!freelancerId || typeof freelancerId !== 'string' || !FREELANCER_ID_REGEX.test(freelancerId.trim())) {
    return jsonResponse({ error: 'Invalid freelancerId' }, 400);
  }
  const safeFreelancerId = freelancerId.trim();

  const targetRate = await checkRateLimit(`client_req_target_${safeFreelancerId}`, 20, 3600000, env);
  if (targetRate === 'unavailable') return jsonResponse({ error: 'Service temporarily unavailable.' }, 503);
  if (targetRate === 'limited') return jsonResponse({ error: 'Too many requests for this freelancer.' }, 429);

  if (!clientName || typeof clientName !== 'string' || clientName.trim().length === 0 || clientName.trim().length > 100) {
    return jsonResponse({ error: 'Client name is required (max 100 chars)' }, 400);
  }
  if (!contactName || typeof contactName !== 'string' || contactName.trim().length > 100) {
    return jsonResponse({ error: 'Valid contact name is required (max 100 chars)' }, 400);
  }
  if (!contactEmail || typeof contactEmail !== 'string' || contactEmail.trim().length > 254 || !EMAIL_REGEX.test(contactEmail.trim())) {
    return jsonResponse({ error: 'Valid contact email is required' }, 400);
  }
  if (!contactPhone || typeof contactPhone !== 'string' || contactPhone.trim().length > 30) {
    return jsonResponse({ error: 'Contact phone is required (max 30 chars)' }, 400);
  }
  if (instagram !== undefined && (typeof instagram !== 'string' || instagram.length > 500)) {
    return jsonResponse({ error: 'Invalid instagram field' }, 400);
  }
  if (projectDetails !== undefined && (typeof projectDetails !== 'string' || projectDetails.length > 2000)) {
    return jsonResponse({ error: 'Project details exceed 2000 characters' }, 400);
  }

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const ent = await getEntitlementFromFirestore(creds, safeFreelancerId).catch(() => null);
  const effective = resolveEffectiveStatus(ent);
  if (effective === 'suspended') {
    return jsonResponse(
      { error: 'This creator is not accepting new requests right now.', code: 'REQUESTS_PAUSED' },
      403,
      request,
      env
    );
  }
  if (effective === 'expired' && ent?.validUntil) {
    const expiredMs = Date.now() - new Date(ent.validUntil).getTime();
    if (expiredMs > INACTIVE_REQUEST_PAUSE_DAYS * 86400 * 1000) {
      return jsonResponse(
        { error: 'This creator is not accepting new requests right now.', code: 'REQUESTS_PAUSED' },
        403,
        request,
        env
      );
    }
  }

  const token = await getGoogleAccessToken(creds);

  const profUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(creds.project_id)}/databases/(default)/documents/profiles/${encodeURIComponent(safeFreelancerId)}`;
  const profRes = await fetch(profUrl, { headers: { Authorization: `Bearer ${token}` } });

  if (!profRes.ok) {
    return jsonResponse({ error: 'Freelancer profile not found' }, 404);
  }

  const profDoc = (await profRes.json()) as { fields?: Record<string, any> };
  const freelancerEmail = profDoc.fields?.email?.stringValue;
  const freelancerName = profDoc.fields?.name?.stringValue;

  if (!freelancerEmail || !EMAIL_REGEX.test(freelancerEmail)) {
    return jsonResponse({ error: 'Freelancer does not have a verified email configured' }, 400);
  }

  const idempotencyKey = `client_req_${freelancerId}_${requestId || Date.now()}`;
  const templateData = {
    freelancerName,
    clientName: clientName.trim(),
    contactName: (contactName || '').trim(),
    contactEmail: contactEmail.trim(),
    contactPhone: contactPhone.trim(),
    instagram: (instagram || '').trim() || undefined,
    proposedRate: typeof proposedRate === 'number' ? proposedRate : undefined,
    projectDetails: (projectDetails || '').trim(),
    reviewUrl: `${env.BASE_URL || 'https://crestflow.app'}/clients`,
  };

  const { jobId, duplicate } = await enqueueEmailJob(creds, {
    eventType: 'new_client_request',
    recipient: freelancerEmail,
    templateData,
    idempotencyKey,
  });

  const job = {
    jobId,
    eventType: 'new_client_request' as SupportedEventType,
    recipient: freelancerEmail,
    templateId: 'new_client_request',
    templateData,
    status: 'queued' as const,
    scheduledAt: Date.now(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    attemptCount: 0,
    maxAttempts: 3,
    nextAttemptAt: Date.now(),
    idempotencyKey,
  };

  const dispatchResult = await dispatchEmailJob(env, creds, job);
  return jsonResponse({ success: true, jobId, duplicate, dispatched: dispatchResult.success });
}

