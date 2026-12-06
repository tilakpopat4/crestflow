/**
 * CrestFlow 1-Day-Before-Trial-Ends Notification Route & Shared Dispatcher
 * Sends at most one automated email per user when <= 24 hours remain on their 7-day free trial.
 */

import { Env, EntitlementRecord, ServiceAccountCredentials } from '../types';
import { requireEntitlement, writeEntitlement } from '../entitlements';
import { enqueueEmailJob } from '../emailQueue';
import { dispatchEmailJob } from '../emailDispatcher';
import { SupportedEventType } from '../emailTemplates';
import { jsonResponse } from './subscription';
import { EMAIL_REGEX } from './emailSchedule';

export const TRIAL_REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Checks if an entitlement is in its final 24 hours of a 7-day trial and has not yet been notified.
 */
export function isEligibleForOneDayTrialEmail(
  ent: Partial<EntitlementRecord> | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!ent || ent.status !== 'trialing' || !ent.validUntil) return false;
  if (ent.notifiedTrialEndingSoon || ent.notifiedTrialDay5) return false;
  const validMs = new Date(ent.validUntil).getTime();
  if (!validMs || Number.isNaN(validMs)) return false;
  const remainingMs = validMs - nowMs;
  return remainingMs > 0 && remainingMs <= TRIAL_REMINDER_WINDOW_MS;
}

/**
 * Enqueues, dispatches, and records the 1-day-left automated trial email for an eligible entitlement.
 */
export async function dispatchTrialEndingSoonEmail(
  env: Env,
  creds: ServiceAccountCredentials,
  ent: EntitlementRecord,
  fallbackEmail?: string,
  fallbackName?: string,
  nowMs = Date.now()
): Promise<{ eligible: boolean; dispatched: boolean; alreadyNotified: boolean; jobId?: string }> {
  if (ent.notifiedTrialEndingSoon || ent.notifiedTrialDay5) {
    return { eligible: false, dispatched: false, alreadyNotified: true };
  }
  if (!isEligibleForOneDayTrialEmail(ent, nowMs)) {
    return { eligible: false, dispatched: false, alreadyNotified: false };
  }

  const targetEmail = (ent.userEmail || fallbackEmail || '').trim();
  if (!targetEmail || !EMAIL_REGEX.test(targetEmail)) {
    return { eligible: false, dispatched: false, alreadyNotified: false };
  }

  const validUntilDate = ent.validUntil ? ent.validUntil.slice(0, 10) : 'active';
  const idempotencyKey = `trial_ending_1d_${ent.userId}_${validUntilDate}`;
  const validUntilFormatted = ent.validUntil
    ? new Date(ent.validUntil).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : undefined;

  const templateData = {
    name: ent.userName || fallbackName || undefined,
    validUntilFormatted,
    pricingUrl: `${env.BASE_URL || 'https://crestflow.space'}/pricing`,
  };

  const { jobId, duplicate } = await enqueueEmailJob(creds, {
    eventType: 'trial_ending_soon',
    recipient: targetEmail,
    templateData,
    idempotencyKey,
    createdBy: ent.userId,
  });

  if (duplicate) {
    await writeEntitlement(creds, ent.userId, {
      notifiedTrialEndingSoon: true,
      notifiedTrialDay5: true,
      updatedAt: new Date(nowMs).toISOString(),
    });
    return { eligible: true, dispatched: false, alreadyNotified: true, jobId };
  }

  const job = {
    jobId,
    eventType: 'trial_ending_soon' as SupportedEventType,
    recipient: targetEmail,
    templateId: 'trial_ending_soon',
    templateData,
    status: 'queued' as const,
    scheduledAt: nowMs,
    createdAt: nowMs,
    updatedAt: nowMs,
    attemptCount: 0,
    maxAttempts: 3,
    nextAttemptAt: nowMs,
    idempotencyKey,
  };

  const dispatchResult = await dispatchEmailJob(env, creds, job);
  if (dispatchResult.success) {
    await writeEntitlement(creds, ent.userId, {
      notifiedTrialEndingSoon: true,
      notifiedTrialDay5: true,
      updatedAt: new Date(nowMs).toISOString(),
    });
  }

  return {
    eligible: true,
    dispatched: dispatchResult.success,
    alreadyNotified: false,
    jobId,
  };
}

/**
 * POST /api/notify/trial-ending-soon
 * Server-verified active-session trigger so trial users within 24h of expiry receive
 * their automated reminder immediately without waiting for the next cron cycle.
 */
export async function handleNotifyTrialEndingSoon(request: Request, env: Env): Promise<Response> {
  const gate = await requireEntitlement(request, env);
  if (!gate.ok) return gate.response;

  const result = await dispatchTrialEndingSoonEmail(
    env,
    gate.creds,
    gate.entitlement,
    gate.user.email,
    gate.user.name
  );

  return jsonResponse({
    success: true,
    eligible: result.eligible,
    dispatched: result.dispatched,
    already_notified: result.alreadyNotified,
    jobId: result.jobId,
  });
}
