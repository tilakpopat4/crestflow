import { Env } from '../types';
import { jsonResponse } from './subscription';
import {
  buildFirestoreDocumentsBase,
  fromFirestoreValue,
  getGoogleAccessToken,
  parseServiceAccount,
  resolveFirestoreDatabaseId,
  toFirestoreValue,
} from '../firestore';
import { getEntitlementFromFirestore, resolveEffectiveStatus } from '../entitlements';
import { INACTIVE_REQUEST_PAUSE_DAYS } from '../../src/shared/pricing';
import { sanitizePlainText, validatePortfolioUsername } from '../../src/shared/portfolioValidation';
import { sanitizeExternalHttpsUrl } from '../../src/shared/portfolioEmbeds';
import { extractInstagramHandle, extractInstagramOgImageUrl, normalizeInstagramUrl } from '../../src/shared/avatarUtils';
import { EMAIL_REGEX } from './emailSchedule';
import { enqueueEmailJob } from '../emailQueue';
import { dispatchEmailJob } from '../emailDispatcher';
import { SupportedEventType } from '../emailTemplates';
import { schedulePortfolioStatIncrement, WorkerExecutionContext } from './portfolioStats';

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
  const cleanToken = token.trim();
  if (!cleanToken) return false;
  try {
    const form = new URLSearchParams({ secret, response: cleanToken });
    if (ip && ip !== 'local') {
      form.set('remoteip', ip);
    }
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data.success !== true) {
      console.warn('[PortfolioSubmit] Turnstile verification failed:', data['error-codes'] || ['unknown']);
    }
    return data.success === true;
  } catch {
    return false;
  }
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function probeImageUrl(url: string, timeoutMs = 1800): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (!ct || ct.startsWith('image/')) return res.url || url;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function fetchInstagramDataUrlOnce(handle: string): Promise<string | null> {
  try {
    let ogImg: string | undefined;
    for (const ua of ['facebookexternalhit/1.1', 'WhatsApp/2.23.20.0', 'Mozilla/5.0']) {
      const pageRes = await fetch(`https://www.instagram.com/${encodeURIComponent(handle)}/`, {
        headers: { 'User-Agent': ua },
        redirect: 'follow',
      });
      if (!pageRes.ok) continue;
      ogImg = extractInstagramOgImageUrl(await pageRes.text());
      if (ogImg) break;
    }
    if (!ogImg) return null;
    const imgRes = await fetch(ogImg, { headers: { 'User-Agent': 'facebookexternalhit/1.1' } });
    if (!imgRes.ok) return null;
    const buf = new Uint8Array(await imgRes.arrayBuffer());
    if (buf.length === 0 || buf.length > 150000) return null;
    const mime = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    return `data:${mime};base64,${bytesToBase64(buf)}`;
  } catch {
    return null;
  }
}

async function resolveClientAvatar(email: string, instagram?: string): Promise<string | undefined> {
  const igHandle = extractInstagramHandle(instagram);
  if (igHandle) {
    const permanentDataUrl = await fetchInstagramDataUrlOnce(igHandle);
    return permanentDataUrl || `/api/public/instagram-avatar?handle=${encodeURIComponent(igHandle)}`;
  }
  const clean = email.trim().toLowerCase();
  const hasEmail = EMAIL_REGEX.test(clean);
  const hash = hasEmail ? await sha256Hex(clean) : '';
  const gravatarUrl = hasEmail ? `https://www.gravatar.com/avatar/${hash}?s=512&d=404` : null;
  const unavatarUrl = hasEmail ? `https://unavatar.io/${encodeURIComponent(clean)}?fallback=false` : null;

  const [unavatarHit, gravatarHit] = await Promise.all([
    unavatarUrl ? probeImageUrl(unavatarUrl) : Promise.resolve(null),
    gravatarUrl ? probeImageUrl(gravatarUrl) : Promise.resolve(null),
  ]);
  return unavatarHit || gravatarHit || unavatarUrl || undefined;
}

/**
 * POST /api/public/portfolio/:username/submit
 * Signed-out client intake endpoint protected by Turnstile, honeypot, rate limiting, and strict sanitization.
 */
export async function handlePublicPortfolioSubmit(
  request: Request,
  env: Env,
  rawUsername: string,
  ctx?: WorkerExecutionContext,
): Promise<Response> {
  const check = validatePortfolioUsername(rawUsername);
  if (!check.valid) {
    return jsonResponse({ error: 'Portfolio not found' }, 404, request, env);
  }
  const handle = check.handle;

  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!checkRateLimit(ip, handle)) {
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

  const turnstileToken = typeof body.turnstileToken === 'string' ? body.turnstileToken.trim() : '';
  const turnstileOk = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, turnstileToken, ip);
  if (!turnstileOk) {
    return jsonResponse({ error: 'Verification failed. Please complete the human check.' }, 400, request, env);
  }

  const contactName = sanitizePlainText(body.contactName, 120);
  const contactEmail = sanitizePlainText(body.contactEmail, 160);
  const contactPhone = sanitizePlainText(body.contactPhone, 40);
  const instagram = normalizeInstagramUrl(sanitizePlainText(body.instagram, 160)) || '';
  const serviceType = sanitizePlainText(body.serviceType, 120);
  const budgetRange = sanitizePlainText(body.budgetRange, 80);
  const timeline = sanitizePlainText(body.timeline, 80);
  const projectDetails = sanitizePlainText(body.projectDetails, 2000);
  const referenceRaw = sanitizePlainText(body.referenceLinks, 1000);
  const referenceLinks = referenceRaw ? sanitizeExternalHttpsUrl(referenceRaw) || '' : '';

  const rawBrief = body.projectBrief && typeof body.projectBrief === 'object' ? body.projectBrief : null;
  const ALLOWED_CATS = new Set(['web_dev', 'design', 'video', 'consulting', 'custom']);
  const briefTitle = rawBrief ? sanitizePlainText(rawBrief.title, 120) : '';
  const briefCategory =
    rawBrief && typeof rawBrief.category === 'string' && ALLOWED_CATS.has(rawBrief.category)
      ? rawBrief.category
      : undefined;
  const briefBudgetRaw = rawBrief ? Number(rawBrief.budget) : NaN;
  const briefBudget = Number.isFinite(briefBudgetRaw) && briefBudgetRaw > 0 ? Math.min(Math.round(briefBudgetRaw), 100000000) : undefined;
  const briefDeadlineRaw = rawBrief ? sanitizePlainText(rawBrief.deadline, 20) : '';
  const briefDeadline = /^\d{4}-\d{2}-\d{2}$/.test(briefDeadlineRaw) ? briefDeadlineRaw : undefined;
  const briefTechStack = Array.isArray(rawBrief?.techStack)
    ? rawBrief.techStack.map((item: any) => sanitizePlainText(item, 40)).filter(Boolean).slice(0, 12)
    : undefined;
  const briefDeliverables = Array.isArray(rawBrief?.deliverables)
    ? rawBrief.deliverables.map((item: any) => sanitizePlainText(item, 140)).filter(Boolean).slice(0, 20)
    : undefined;
  const briefDesignUrl = rawBrief?.designUrl ? sanitizeExternalHttpsUrl(sanitizePlainText(rawBrief.designUrl, 500)) || undefined : undefined;
  const briefRepoUrl = rawBrief?.repoUrl ? sanitizeExternalHttpsUrl(sanitizePlainText(rawBrief.repoUrl, 500)) || undefined : undefined;
  const briefLiveUrl = rawBrief?.liveUrl ? sanitizeExternalHttpsUrl(sanitizePlainText(rawBrief.liveUrl, 500)) || undefined : undefined;

  const projectBrief =
    briefTitle || briefCategory || briefBudget || briefDeadline || (briefTechStack && briefTechStack.length > 0) || (briefDeliverables && briefDeliverables.length > 0) || briefDesignUrl || briefRepoUrl || briefLiveUrl
      ? {
          ...(briefTitle ? { title: briefTitle } : {}),
          ...(briefCategory ? { category: briefCategory } : {}),
          ...(briefBudget ? { budget: briefBudget } : {}),
          ...(briefDeadline ? { deadline: briefDeadline } : {}),
          ...(briefTechStack && briefTechStack.length > 0 ? { techStack: briefTechStack } : {}),
          ...(briefDeliverables && briefDeliverables.length > 0 ? { deliverables: briefDeliverables } : {}),
          ...(briefDesignUrl ? { designUrl: briefDesignUrl } : {}),
          ...(briefRepoUrl ? { repoUrl: briefRepoUrl } : {}),
          ...(briefLiveUrl ? { liveUrl: briefLiveUrl } : {}),
        }
      : undefined;

  if (!contactName) return jsonResponse({ error: 'Your name is required.' }, 400, request, env);
  if (!EMAIL_REGEX.test(contactEmail)) return jsonResponse({ error: 'Valid email is required.' }, 400, request, env);
  if (!instagram) return jsonResponse({ error: 'Valid Instagram ID is required (e.g. @username).' }, 400, request, env);
  if (!projectDetails) return jsonResponse({ error: 'Project description is required.' }, 400, request, env);
  if (body.consentGiven !== true) return jsonResponse({ error: 'Consent checkbox is required.' }, 400, request, env);
  if (referenceRaw && !referenceLinks) return jsonResponse({ error: 'Reference link must be a valid https:// URL.' }, 400, request, env);

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const token = await getGoogleAccessToken(creds);
  const databaseId = resolveFirestoreDatabaseId(env);
  const base = buildFirestoreDocumentsBase(creds.project_id, databaseId);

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
  const ent = await getEntitlementFromFirestore(creds, targetUid, databaseId).catch(() => null);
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
  const clientPhotoUrl = await resolveClientAvatar(contactEmail, instagram).catch(() => undefined);
  const docPayload: Record<string, any> = {
    id: requestId,
    userId: targetUid,
    clientName: contactName,
    contactName,
    contactPhone,
    contactEmail,
    instagram,
    ...(clientPhotoUrl ? { clientPhotoUrl } : {}),
    serviceType,
    budgetRange,
    timeline,
    projectDetails,
    referenceLinks,
    ...(projectBrief ? { projectBrief } : {}),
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

  await schedulePortfolioStatIncrement(ctx, creds, token, targetUid, 'submissions', databaseId);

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
