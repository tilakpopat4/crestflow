/**
 * Client API helpers for CrestFlow Email + 6-Digit OTP Verification & Anti-Brute-Force routes.
 */

export type AuthOtpMode = 'signup' | 'signin';

export interface AuthOtpApiResult {
  ok: boolean;
  status: number;
  error?: string;
  retryAfterSeconds?: number;
  resendAfterSeconds?: number;
  attemptsRemaining?: number;
  destroyed?: boolean;
  expired?: boolean;
}

async function postAuthJson(path: string, payload: Record<string, unknown>): Promise<AuthOtpApiResult> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      ok: res.ok && data.ok !== false,
      status: res.status,
      error: typeof data.error === 'string' ? data.error : undefined,
      retryAfterSeconds: typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
      resendAfterSeconds: typeof data.resendAfterSeconds === 'number' ? data.resendAfterSeconds : undefined,
      attemptsRemaining: typeof data.attemptsRemaining === 'number' ? data.attemptsRemaining : undefined,
      destroyed: data.destroyed === true,
      expired: data.expired === true,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Unable to reach verification server. Please check your connection and try again.',
    };
  }
}

/**
 * Validates Turnstile + email allowlist + MX + OWASP password and sends a 6-digit OTP for Sign Up.
 */
export function requestAuthOtpSend(params: {
  email: string;
  mode: AuthOtpMode;
  password: string;
  turnstileToken: string;
}): Promise<AuthOtpApiResult> {
  return postAuthJson('/api/auth/send-code', params);
}

/**
 * Checks IP+email brute-force lockout, Turnstile, email policy+MX, and sends Sign In 6-digit OTP.
 */
export function requestAuthLoginOtp(params: {
  email: string;
  password: string;
  turnstileToken: string;
}): Promise<AuthOtpApiResult> {
  return postAuthJson('/api/auth/login', params);
}

/**
 * Verifies a 6-digit OTP code (enforcing server-side 60s wrong-code lockout & 5-attempt destruction).
 */
export function requestAuthOtpVerify(params: {
  email: string;
  mode: AuthOtpMode;
  code: string;
}): Promise<AuthOtpApiResult> {
  return postAuthJson('/api/auth/verify-code', params);
}

/**
 * Requests a fresh 6-digit OTP code after the mandatory 60-second cooldown expires.
 */
export function requestAuthOtpResend(params: {
  email: string;
  mode: AuthOtpMode;
  turnstileToken: string;
}): Promise<AuthOtpApiResult> {
  return postAuthJson('/api/auth/resend-code', params);
}

/**
 * Reports a failed client-side Firebase password sign-in so the server enforces the 5-attempt / 15-min lockout.
 */
export function reportAuthLoginFailure(email: string): Promise<AuthOtpApiResult> {
  return postAuthJson('/api/auth/login-failure', { email });
}
