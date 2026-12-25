import { Env } from './types';
import { SERVER_PLAN_CATALOG } from '../src/shared/pricing';
import { parseServiceAccount } from './firestore';
import { sendGmailDirect } from './gmail';
import { getAuthoritativeGmailConfig } from './routes/adminGmailRoutes';
import {
  EMAIL_STYLES,
  escapeHtml,
  renderEmailButton,
  renderEmailDetailCard,
  wrapEmailHtml,
} from './emailWrapper';

export interface EmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
  replyTo?: string;
}

/**
 * Sends a transactional email exclusively via Direct Gmail API (support.crestflow@gmail.com).
 * No external EmailJS/third-party fallback is used.
 */
export async function sendResendEmail(
  env: Env,
  params: EmailParams
): Promise<{ success: boolean; id?: string; error?: string; statusCode?: number }> {
  try {
    let gmailConfig: any = {
      clientId: env.GMAIL_CLIENT_ID?.trim(),
      clientSecret: env.GMAIL_CLIENT_SECRET?.trim(),
      refreshToken: env.GMAIL_REFRESH_TOKEN?.trim(),
      senderEmail: env.GMAIL_USER_EMAIL?.trim() || 'support.crestflow@gmail.com',
    };

    if (env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
        gmailConfig = await getAuthoritativeGmailConfig(creds, env);
      } catch (cfgErr: any) {
        console.warn('[Direct Gmail API] Authoritative config lookup failed:', cfgErr?.message || cfgErr);
      }
    }

    if (!gmailConfig.clientId || !gmailConfig.clientSecret || !gmailConfig.refreshToken) {
      const missing: string[] = [];
      if (!gmailConfig.clientId) missing.push('Client ID');
      if (!gmailConfig.clientSecret) missing.push('Client Secret');
      if (!gmailConfig.refreshToken) missing.push('Refresh Token');
      return {
        success: false,
        error: `Direct Gmail is not configured. Missing ${missing.join(', ')}. Configure it in Admin -> Gmail API Settings or Worker secrets.`,
        statusCode: 400,
      };
    }

    const gmailResult = await sendGmailDirect(gmailConfig, {
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
      replyTo: params.replyTo || gmailConfig.senderEmail || 'support.crestflow@gmail.com',
      senderName: 'CrestFlow',
    });

    if (!gmailResult.success) {
      console.warn('[Direct Gmail API] Dispatch failed:', gmailResult.error);
    }
    return gmailResult;
  } catch (gmailErr: any) {
    console.warn('[Direct Gmail API] Exception:', gmailErr?.message || gmailErr);
    return {
      success: false,
      error: gmailErr?.message || 'Direct Gmail dispatch error',
      statusCode: 500,
    };
  }
}

/**
 * 1. 1-Day-Before-Trial-Ends Notification (No card / no automatic charge)
 */
export async function sendTrialEndingSoonEmail(
  env: Env,
  toEmail: string,
  name?: string,
  validUntilFormatted?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.space';
  const greetingText = name ? `Hi ${name},` : 'Hello,';
  const greetingHtml = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const endText = validUntilFormatted ? ` (ends ${validUntilFormatted})` : '';
  const endHtml = validUntilFormatted ? ` (ends <strong style="color:#111111;">${escapeHtml(validUntilFormatted)}</strong>)` : '';
  const subject = '1 day left on your CrestFlow trial';
  const mPrice = SERVER_PLAN_CATALOG.monthly.priceInr;
  const qPrice = SERVER_PLAN_CATALOG.quarterly.priceInr;
  const yPrice = SERVER_PLAN_CATALOG.yearly.priceInr.toLocaleString('en-IN');
  const text = `${greetingText}\n\nYou have 1 day remaining on your 7-day free trial${endText}.\n\nReminder: 7-day free trial, no card needed, no automatic charge. Your clients, deliverables, and invoices stay safe when the trial ends.\n\nTo keep creating invoices and managing client portals after day 7, pick Monthly (₹${mPrice} 1st month, ₹109/mo regular), Quarterly (₹${qPrice}), or Yearly (₹${yPrice}) at ${baseUrl}/pricing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1 style="${EMAIL_STYLES.h1}">1 day left on your CrestFlow trial</h1>
     <p style="${EMAIL_STYLES.p}">${greetingHtml} You have <strong style="color:#111111;">1 day remaining</strong> on your 7-day free trial${endHtml}.</p>
     <div style="${EMAIL_STYLES.noteBox}">No card needed and no automatic charge. All of your existing clients, deliverables, and invoices stay safe when the trial ends.</div>
     ${renderEmailDetailCard([
       { label: 'Monthly', valueHtml: `&#8377;${mPrice} 1st mo (&#8377;109/mo regular)` },
       { label: 'Quarterly', valueHtml: `&#8377;${qPrice} / 3 months` },
       { label: 'Yearly', valueHtml: `&#8377;${yPrice} / year` },
     ])}
     ${renderEmailButton(`${baseUrl}/pricing`, 'View Pro Plans')}`,
    { headerBadge: '1 Day Left', headerBadgeTone: 'neutral' },
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}

/**
 * 2. Paid Plan Upcoming Renewal Notification (Auto-renewing subscribers only)
 */
export async function sendCharge24hEmail(
  env: Env,
  toEmail: string,
  name?: string,
  planName = 'Pro'
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.space';
  const greetingText = name ? `Hi ${name},` : 'Hello,';
  const greetingHtml = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const safePlan = escapeHtml(planName);
  const subject = 'Reminder: Your CrestFlow renewal is scheduled tomorrow';
  const text = `${greetingText}\n\nYour ${planName} subscription is scheduled to renew in 24 hours so your workspace access continues uninterrupted.\n\nReview or cancel auto-renewal anytime at: ${baseUrl}/billing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1 style="${EMAIL_STYLES.h1}">Your renewal is scheduled tomorrow</h1>
     <p style="${EMAIL_STYLES.p}">${greetingHtml} Your <strong style="color:#111111;">${safePlan}</strong> plan is scheduled to renew in 24 hours so your invoicing and client portals remain active.</p>
     <p style="${EMAIL_STYLES.p}">You can review or cancel auto-renewal anytime in Billing.</p>
     ${renderEmailButton(`${baseUrl}/billing`, 'Manage Billing')}`,
    { headerBadge: 'Renewal Soon', headerBadgeTone: 'neutral' },
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}

/**
 * 3. Charge Failed Notification (Grace Period Active)
 */
export async function sendChargeFailedEmail(
  env: Env,
  toEmail: string,
  name?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.space';
  const greetingText = name ? `Hi ${name},` : 'Hello,';
  const greetingHtml = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const subject = 'Payment failed for your CrestFlow subscription';
  const text = `${greetingText}\n\nWe were unable to process the recurring payment for your CrestFlow subscription.\n\nA 3-day grace period has been applied to your account. Your write access (creating invoices, updating client delivery dates) remains active for the next 3 days while payment is retried.\n\nPlease update your payment details promptly to avoid your account switching to read-only mode.\n\nUpdate Payment Method: ${baseUrl}/billing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1 style="${EMAIL_STYLES.h1}">Payment attempt failed</h1>
     <p style="${EMAIL_STYLES.p}">${greetingHtml} We were unable to process the recurring payment for your CrestFlow subscription.</p>
     <div style="${EMAIL_STYLES.noteBox}">A <strong style="color:#111111;">3-day grace period</strong> has been applied. Your workspace remains active while payment is retried.</div>
     <p style="${EMAIL_STYLES.p}">Please update your payment details to avoid your account switching to read-only mode.</p>
     ${renderEmailButton(`${baseUrl}/billing`, 'Update Payment Method')}`,
    { headerBadge: 'Payment Failed', headerBadgeTone: 'critical' },
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}

/**
 * 4. Subscription Expired Notification (Read-Only Mode)
 */
export async function sendExpiredEmail(
  env: Env,
  toEmail: string,
  name?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.space';
  const greetingText = name ? `Hi ${name},` : 'Hello,';
  const greetingHtml = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const subject = 'Your CrestFlow subscription has expired';
  const text = `${greetingText}\n\nYour CrestFlow subscription access period has expired, and your account has transitioned into read-only mode.\n\nYou can still log in, review past work, and download or export all existing client and invoice records anytime.\n\nTo restore write access and resume creating new invoices or managing active projects, you can renew your subscription at: ${baseUrl}/billing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1 style="${EMAIL_STYLES.h1}">Your subscription has expired</h1>
     <p style="${EMAIL_STYLES.p}">${greetingHtml} Your workspace has been placed in <strong style="color:#111111;">read-only mode</strong>.</p>
     <p style="${EMAIL_STYLES.p}">You can still log in, review past work, and export all existing client and invoice records anytime. Reactivate below to restore write access.</p>
     ${renderEmailButton(`${baseUrl}/billing`, 'Reactivate Subscription')}`,
    { headerBadge: 'Expired', headerBadgeTone: 'critical' },
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}
