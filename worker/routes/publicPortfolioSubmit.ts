import { Env } from '../types';
import { jsonResponse } from './subscription';
import { parseServiceAccount, getGoogleAccessToken, fromFirestoreValue, toFirestoreValue } from '../firestore';
import { getEntitlementFromFirestore, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';
import { sanitizePlainText } from '../../src/shared/portfolioValidation';
import { sanitizeExternalHttpsUrl } from '../../src/shared/portfolioEmbeds';
import { EMAIL_REGEX } from './emailSchedule';
import { enqueueEmailJob } from '../emailQueue';
import { dispatchEmailJob } from '../emailDispatcher';
import { SupportedEventType } from '../emailTemplates';
import { incrementPortfolioStat, resolveHandleByPortfolioId } from './publicPortfolio';

const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string, handle: string): boolean {
  const key = `${ip}:${handle}`;
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateMap.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 5) return false;
  entry.count += 1;
  return true;
}

async function verifyTurnstile(secret: string | undefined, token: string, ip: string): Promise<boolean> {
  if (!secret) return true; // Local dev without TURNSTILE_SECRET_KEY configured
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/**
 * POST /api/public/portfolio/:username/submit
 * Signed-out client intake endpoint protected by Turnstile, honeypot, rate limiting, and strict sanitization.
 */
export async function handlePublicPortfolioSubmit(request: Request, env: Env, rawPortfolioId: string): Promise<Response> {
  const portfolioId = rawPortfolioId.trim();
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(portfolioId)) {
    return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!checkRateLimit(ip, portfolioId)) {
    return jsonResponse({ error: 'Too many requests. Please wait a few minutes before trying again.' }, 429, request, env);
  }

  let body: Record<string, any>;
  try {
    body = (await request.json()) as Record<string, any>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400, request, env);
  }

  // Honeypot trap
  if (typeof body.websiteTrap === 'string' && body.websiteTrap.trim().length > 0) {
    return jsonResponse({ success: true, requestId: 'accepted' }, 200, request, env);
  }

  const turnstileOk = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, String(body.turnstileToken || ''), ip);
  if (!turnstileOk) {
    return jsonResponse({ error: 'Verification failed. Please complete the human check.' }, 400, request, env);
  }

  const contactName = sanitizePlainText(body.contactName, 120);
  const contactEmail = sanitizePlainText(body.contactEmail, 160);
  const contactPhone = sanitizePlainText(body.contactPhone, 40);
  const serviceType = sanitizePlainText(body.serviceType, 120);
  const budgetRange = sanitizePlainText(body.budgetRange, 80);
  const timeline = sanitizePlainText(body.timeline, 80);
  const projectDetails = sanitizePlainText(body.projectDetails, 2000);
  const referenceRaw = sanitizePlainText(body.referenceLinks, 1000);
  const referenceLinks = referenceRaw ? sanitizeExternalHttpsUrl(referenceRaw) || '' : '';

  if (!contactName) return jsonResponse({ error: 'Your name is required.' }, 400, request, env);
  if (!EMAIL_REGEX.test(contactEmail)) return jsonResponse({ error: 'Valid email is required.' }, 400, request, env);
  if (!projectDetails) return jsonResponse({ error: 'Project description is required.' }, 400, request, env);
  if (body.consentGiven !== true) return jsonResponse({ error: 'Consent checkbox is required.' }, 400, request, env);
  if (referenceRaw && !referenceLinks) return jsonResponse({ error: 'Reference link must be a valid https:// URL.' }, 400, request, env);

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const token = await getGoogleAccessToken(creds);
  const base = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents`;

  const handle = await resolveHandleByPortfolioId(base, token, portfolioId);
  if (!handle) return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);

  const pubRes = await fetch(`${base}/publicProfiles/${encodeURIComponent(handle)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!pubRes.ok) return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  const pubDoc = (await pubRes.json()) as { fields?: Record<string, any> };
  const pubRaw: Record<string, any> = {};
  for (const [k, v] of Object.entries(pubDoc.fields || {})) pubRaw[k] = fromFirestoreValue(v);
  if (pubRaw.isPublished !== true || !pubRaw.userId) {
    return jsonResponse({ error: 'Portfolio not available' }, 404, request, env);
  }

  const targetUid = String(pubRaw.userId);
  const ent = await getEntitlementFromFirestore(creds, targetUid).catch(() => null);
  const effective = resolveEffectiveStatus(ent);
  if (effective === 'trialing' || effective === 'none' || ent?.plan === 'pro_trial' || ent?.billingCycle === 'trial') {
    return jsonResponse({ error: 'Portfolio not available' }, 404, request, env);
  }
  let requestStatus: 'pending' | 'waiting' = 'pending';
  if (effective === 'suspended') {
    return jsonResponse({ error: 'Not accepting new requests right now.', code: 'REQUESTS_PAUSED' }, 403, request, env);
  }
  if (effective === 'expired' && ent?.validUntil) {
    const expiredMs = Date.now() - new Date(ent.validUntil).getTime();
    if (expiredMs > INACTIVE_REQUEST_PAUSE_DAYS * 86400 * 1000) {
      return jsonResponse({ error: 'Not accepting new requests right now.', code: 'REQUESTS_PAUSED' }, 403, request, env);
    }
    requestStatus = 'waiting';
  }

  const requestId = crypto.randomUUID();
  const docPayload: Record<string, any> = {
    id: requestId,
    userId: targetUid,
    clientName: contactName,
    contactName,
    contactPhone,
    contactEmail,
    serviceType,
    budgetRange,
    timeline,
    projectDetails,
    referenceLinks,
    consentGiven: true,
    status: requestStatus,
    createdAt: Date.now(),
  };

  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(docPayload)) fields[k] = toFirestoreValue(v);

  const createRes = await fetch(`${base}/serviceRequests/${encodeURIComponent(requestId)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!createRes.ok) return jsonResponse({ error: 'Failed to save request.' }, 500, request, env);

  void incrementPortfolioStat(creds, token, targetUid, 'submissions');

  // Non-blocking email notification using existing email service
  try {
    const profRes = await fetch(`${base}/profiles/${encodeURIComponent(targetUid)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (profRes.ok) {
      const profDoc = (await profRes.json()) as { fields?: Record<string, any> };
      const freelancerEmail = profDoc.fields?.email?.stringValue;
      const freelancerName = profDoc.fields?.name?.stringValue || pubRaw.name || 'Freelancer';
      if (freelancerEmail && EMAIL_REGEX.test(freelancerEmail)) {
        const { jobId } = await enqueueEmailJob(creds, {
          eventType: 'new_client_request',
          recipient: freelancerEmail,
          templateData: {
            freelancerName,
            clientName: contactName,
            contactName,
            contactEmail,
            contactPhone,
            projectDetails: `${serviceType ? `[${serviceType}] ` : ''}${projectDetails}`,
            reviewUrl: `${env.BASE_URL || 'https://crestflow.space'}/onboarding`,
          },
          idempotencyKey: `portfolio_req_${requestId}`,
        });
        await dispatchEmailJob(env, creds, {
          jobId,
          eventType: 'new_client_request' as SupportedEventType,
          recipient: freelancerEmail,
          templateId: 'new_client_request',
          templateData: { freelancerName, clientName: contactName, contactName, contactEmail, contactPhone, projectDetails },
          status: 'queued',
          scheduledAt: Date.now(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          attemptCount: 0,
          maxAttempts: 3,
          nextAttemptAt: Date.now(),
          idempotencyKey: `portfolio_req_${requestId}`,
        });
      }
    }
  } catch {}

  return jsonResponse({ success: true, requestId, status: requestStatus }, 201, request, env);
}
