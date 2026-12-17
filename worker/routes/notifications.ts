/**
 * CrestFlow Notification Controller
 * Input validation, IP rate limiting, authenticated triggers, and dual-dispatch auto-replies.
 */

import { Env } from '../types';
import { requireEntitlement } from '../entitlements';
import { parseServiceAccount } from '../firestore';
import { enqueueEmailJob } from '../emailQueue';
import { dispatchEmailJob } from '../emailDispatcher';
import { SupportedEventType } from '../emailTemplates';
import { jsonResponse } from './subscription';
import {
  handleScheduleEmail,
  handleCancelEmail,
  handleProcessEmailQueue,
  EMAIL_REGEX,
} from './emailSchedule';
import { handleNotifyPaymentDueToday } from './paymentDueRoutes';
import { handleNotifyTrialEndingSoon } from './trialEndingRoute';
import { handleNotifyNewClientRequest } from './clientRequestRoutes';
import {
  sendWelcomeEmailForUser,
  handleNotifyWelcome,
  handleNotifyTestEmail,
} from './welcomeEmailRoute';

export {
  handleScheduleEmail,
  handleCancelEmail,
  handleProcessEmailQueue,
  handleNotifyPaymentDueToday,
  handleNotifyTrialEndingSoon,
  handleNotifyNewClientRequest,
  sendWelcomeEmailForUser,
  handleNotifyWelcome,
  handleNotifyTestEmail,
  EMAIL_REGEX,
};

// Cross-isolate rate-limiter backed by Cloudflare KV.
// Note: Cloudflare KV get+put counters are eventually consistent and approximate under concurrent requests.
const rateLimits = new Map<string, number[]>();
let kvMissingLogged = false;

function isTestRuntime(): boolean {
  if (typeof process === 'undefined') return false;
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.argv.some((a) => a.endsWith('.test.ts'))
  );
}

export async function checkRateLimit(
  key: string,
  maxRequests = 5,
  windowMs = 60000,
  env?: Env
): Promise<'allowed' | 'limited' | 'unavailable'> {
  if (env?.RATE_LIMIT_KV) {
    const ttlSeconds = Math.max(60, Math.ceil(windowMs / 1000));
    const kvKey = `rl:${key}`;
    const raw = await env.RATE_LIMIT_KV.get(kvKey).catch(() => null);
    const current = raw ? parseInt(raw, 10) || 0 : 0;
    if (current >= maxRequests) {
      return 'limited';
    }
    await env.RATE_LIMIT_KV.put(kvKey, String(current + 1), { expirationTtl: ttlSeconds }).catch(() => {});
    return 'allowed';
  }

  if (!isTestRuntime()) {
    if (!kvMissingLogged) {
      kvMissingLogged = true;
      console.error('[rate-limit] RATE_LIMIT_KV binding is missing in production; failing closed.');
    }
    return 'unavailable';
  }

  const now = Date.now();
  const timestamps = (rateLimits.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    return 'limited';
  }
  timestamps.push(now);
  rateLimits.set(key, timestamps);
  return 'allowed';
}

export async function verifyContactTurnstile(secret: string | undefined, token: string, ip: string): Promise<'ok' | 'missing' | 'invalid'> {
  if (!secret) return 'ok';
  if (!token) return 'missing';
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data.success !== true) {
      console.warn('[Turnstile] Contact/request verification failed:', data['error-codes'] || ['unknown']);
    }
    return data.success === true ? 'ok' : 'invalid';
  } catch {
    return 'invalid';
  }
}

/**
 * 1. POST /api/notify/contact
 * Public contact form endpoint with cross-isolate rate limiting, Turnstile verification, and abuse-throttled auto-reply.
 */
export async function handleNotifyContact(request: Request, env: Env): Promise<Response> {
  const clientIp = request.headers.get('cf-connecting-ip') || 'unknown_ip';
  const ipRateStatus = await checkRateLimit(`contact_${clientIp}`, 5, 60000, env);
  if (ipRateStatus === 'unavailable') {
    return jsonResponse({ error: 'Service temporarily unavailable.' }, 503);
  }
  if (ipRateStatus === 'limited') {
    return jsonResponse({ error: 'Too many requests. Please try again shortly.' }, 429);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const turnstileStatus = await verifyContactTurnstile(
    env.TURNSTILE_SECRET_KEY,
    typeof body?.turnstileToken === 'string' ? body.turnstileToken.trim() : '',
    clientIp
  );
  if (turnstileStatus === 'missing') {
    return jsonResponse({ error: 'Verification token is required.' }, 400);
  }
  if (turnstileStatus === 'invalid') {
    return jsonResponse({ error: 'Human verification failed.' }, 403);
  }

  const { senderName, senderEmail, subject, message } = body || {};
  if (!senderName || typeof senderName !== 'string' || senderName.trim().length === 0 || senderName.length > 100) {
    return jsonResponse({ error: 'Valid sender name is required (max 100 characters)' }, 400);
  }
  if (!senderEmail || typeof senderEmail !== 'string' || !EMAIL_REGEX.test(senderEmail.trim()) || senderEmail.length > 254) {
    return jsonResponse({ error: 'Valid sender email address is required' }, 400);
  }
  if (!subject || typeof subject !== 'string' || subject.trim().length === 0 || subject.length > 200) {
    return jsonResponse({ error: 'Valid subject is required (max 200 characters)' }, 400);
  }
  if (!message || typeof message !== 'string' || message.trim().length === 0 || message.length > 3000) {
    return jsonResponse({ error: 'Valid message is required (max 3000 characters)' }, 400);
  }

  const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
  const targetRecipient = 'support.crestflow@gmail.com';
  const now = Date.now();
  const reqNonce = crypto.randomUUID().slice(0, 8);
  const idempotencyKey = `contact_${senderEmail.trim().toLowerCase()}_${now}_${reqNonce}`;

  // 1. Forward inquiry to support team
  const { jobId, duplicate } = await enqueueEmailJob(creds, {
    eventType: 'contact_submission',
    recipient: targetRecipient,
    templateData: {
      senderName: senderName.trim(),
      senderEmail: senderEmail.trim(),
      subject: subject.trim(),
      message: message.trim(),
    },
    idempotencyKey,
  });

  const supportJob = {
    jobId,
    eventType: 'contact_submission' as SupportedEventType,
    recipient: targetRecipient,
    templateId: 'contact_submission',
    templateData: {
      senderName: senderName.trim(),
      senderEmail: senderEmail.trim(),
      subject: subject.trim(),
      message: message.trim(),
    },
    status: 'queued' as const,
    scheduledAt: now,
    createdAt: now,
    updatedAt: now,
    attemptCount: 0,
    maxAttempts: 3,
    nextAttemptAt: now,
    idempotencyKey,
  };

  const dispatchResult = await dispatchEmailJob(env, creds, supportJob);

  // 2. Dispatch instant auto-reply to the sender (throttled per-email and per-IP to prevent third-party mail abuse)
  const normalizedEmail = senderEmail.trim().toLowerCase();
  const allowEmailReply = (await checkRateLimit(`contact_reply_email_${normalizedEmail}`, 2, 3600000, env)) === 'allowed';
  const allowIpReply = (await checkRateLimit(`contact_reply_ip_${clientIp}`, 5, 3600000, env)) === 'allowed';

  if (allowEmailReply && allowIpReply) {
    const autoReplyKey = `contact_reply_${normalizedEmail}_${now}_${reqNonce}`;
    const autoReplyTemplateData = {
      senderName: senderName.trim(),
      subject: subject.trim(),
      originalMessage: message.trim(),
    };

    const { jobId: replyJobId } = await enqueueEmailJob(creds, {
      eventType: 'contact_auto_reply',
      recipient: senderEmail.trim(),
      templateData: autoReplyTemplateData,
      idempotencyKey: autoReplyKey,
    });

    const replyJob = {
      jobId: replyJobId,
      eventType: 'contact_auto_reply' as SupportedEventType,
      recipient: senderEmail.trim(),
      templateId: 'contact_auto_reply',
      templateData: autoReplyTemplateData,
      status: 'queued' as const,
      scheduledAt: now,
      createdAt: now,
      updatedAt: now,
      attemptCount: 0,
      maxAttempts: 3,
      nextAttemptAt: now,
      idempotencyKey: autoReplyKey,
    };

    await dispatchEmailJob(env, creds, replyJob);
  }

  return jsonResponse({
    success: true,
    jobId,
    duplicate,
    dispatched: dispatchResult.success,
    autoReplied: true,
  });
}

/**
 * 3. POST /api/notify/milestone
 * Triggers a work anniversary or days-worked milestone celebration email.
 */
export async function handleNotifyMilestone(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;
  const { user: verifiedUser, creds } = gate;
  const targetEmail = verifiedUser.email;
  if (!targetEmail || !EMAIL_REGEX.test(targetEmail)) {
    return jsonResponse({ error: 'User email missing or invalid' }, 400);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const { milestoneId, milestoneTitle, daysWorked, durationFormatted } = body || {};
  if (!milestoneId || !milestoneTitle || typeof daysWorked !== 'number') {
    return jsonResponse({ error: 'Missing milestone parameters' }, 400);
  }

  const idempotencyKey = `milestone_${verifiedUser.uid}_${milestoneId}`;
  const templateData = {
    name: verifiedUser.name || undefined,
    milestoneTitle,
    daysWorked,
    durationFormatted: durationFormatted || `${daysWorked} days`,
  };

  const { jobId, duplicate } = await enqueueEmailJob(creds, {
    eventType: 'work_milestone',
    recipient: targetEmail,
    templateData,
    idempotencyKey,
    createdBy: verifiedUser.uid,
  });

  if (duplicate) {
    return jsonResponse({ success: true, jobId, already_celebrated: true });
  }

  const job = {
    jobId,
    eventType: 'work_milestone' as SupportedEventType,
    recipient: targetEmail,
    templateId: 'work_milestone',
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
  return jsonResponse({ success: true, jobId, dispatched: dispatchResult.success });
}
