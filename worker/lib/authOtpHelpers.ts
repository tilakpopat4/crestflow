/**
 * Helper functions for Auth OTP: Turnstile verification, Firebase password check,
 * Gmail OTP email builder, and timing helpers.
 */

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

function escapeHtml(text: string): string {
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

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F7F7F8;padding:24px;color:#111111;">
  <div style="max-width:460px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:28px;border:1px solid #E4E4E7;">
    <div style="font-size:16px;font-weight:700;letter-spacing:-0.02em;margin-bottom:16px;">CrestFlow</div>
    <h1 style="font-size:20px;margin:0 0 8px 0;">Verify Your Email</h1>
    <p style="font-size:14px;color:#52525B;margin:0 0 20px 0;">Enter the 6-digit code below to finish ${escapeHtml(actionLabel)}:</p>
    <div style="font-size:32px;font-weight:700;letter-spacing:0.28em;text-align:center;background:#F3F4F6;border-radius:12px;padding:16px;color:#111111;font-family:monospace;">${escapeHtml(code)}</div>
    <p style="font-size:12px;color:#71717A;margin:20px 0 0 0;">This code expires in 10 minutes. Never share this code with anyone.</p>
  </div>
</body>
</html>`;

  return { to: email, subject, text, html };
}
