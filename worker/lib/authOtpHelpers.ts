/**
 * Helper functions for Auth OTP: Turnstile verification, Firebase password check,
 * Gmail OTP email builder, and timing helpers.
 */

import { EMAIL_STYLES, wrapEmailHtml } from '../emailWrapper';

export type AuthOtpMode = 'signup' | 'signin';

export interface AuthOtpEmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Computes positive whole seconds remaining until a future timestamp.
 */
export function secondsRemaining(untilMs: number, nowMs: number): number {
  return Math.max(1, Math.ceil((untilMs - nowMs) / 1000));
}

function escapeOtpHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch),
  );
}

/**
 * Verifies an invisible Cloudflare Turnstile token server-side when secret is configured.
 */
export async function verifyTurnstileServer(
  secret: string | undefined,
  token: string,
  ip: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const cleanSecret = (secret || '').trim();
  if (!cleanSecret) return true;
  const cleanToken = (token || '').trim();
  if (!cleanToken) return false;

  try {
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: cleanSecret, response: cleanToken, remoteip: ip }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/**
 * Verifies email + password against Firebase Identity Toolkit REST when a web API key is available.
 */
export async function verifyFirebasePassword(
  apiKey: string,
  email: string,
  password: string,
  fetchImpl: typeof fetch = fetch,
): Promise<'valid' | 'invalid' | 'unavailable'> {
  try {
    const res = await fetchImpl(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: false }),
      },
    );
    if (res.ok) return 'valid';
    if (res.status === 400 || res.status === 401 || res.status === 403) return 'invalid';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/**
 * Enforces a uniform minimum response delay to prevent timing side-channel enumeration.
 */
export async function enforceUniformTiming(startedAt: number, minDelayMs: number): Promise<void> {
  if (minDelayMs <= 0) return;
  const elapsed = Date.now() - startedAt;
  if (elapsed < minDelayMs) {
    await new Promise((resolve) => setTimeout(resolve, minDelayMs - elapsed));
  }
}

/**
 * Builds the 6-digit verification email payload delivered via Gmail REST API.
 */
export function buildOtpEmailPayload(
  email: string,
  code: string,
  mode: AuthOtpMode,
): AuthOtpEmailMessage {
  const actionLabel =
    mode === 'signup' ? 'creating your CrestFlow account' : 'signing in to CrestFlow';
  const subject = `${code} is your CrestFlow verification code`;
  const text = [
    'Your CrestFlow verification code:',
    '',
    code,
    '',
    `Use this 6-digit code to finish ${actionLabel}.`,
    'This code expires in 10 minutes. If you did not request it, you can safely ignore this email.',
  ].join('\n');

  const html = wrapEmailHtml(
    subject,
    `<h1 style="${EMAIL_STYLES.h1}">Verify Your Email</h1>
     <p style="${EMAIL_STYLES.p}">Enter the 6-digit code below to finish ${escapeOtpHtml(actionLabel)}.</p>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F5F5F7;border:1px solid #EBEBEF;border-radius:20px;margin:0 0 22px 0;">
       <tr>
         <td align="center" style="padding:22px 16px 22px 28px;font-size:36px;font-weight:700;letter-spacing:0.32em;color:#111111;font-variant-numeric:tabular-nums;font-family:'Allo','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-variation-settings:'ROND' 88;">${escapeOtpHtml(code)}</td>
       </tr>
     </table>
     <p style="font-size:12px;line-height:1.6;color:#8E8E93;margin:0 0 18px 0;">This code expires in 10 minutes. Never share this code with anyone.</p>`,
    { headerBadge: 'Verification', headerBadgeTone: 'neutral' },
  );

  return { to: email, subject, text, html };
}
