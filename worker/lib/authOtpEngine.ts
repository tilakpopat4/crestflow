/**
 * Enterprise OWASP ASVS v4.0 Email OTP Engine.
 * Shared across Cloudflare Worker and local Express preview server.
 */

import {
  EMAIL_POLICY_ERROR,
  normalizeEmail,
  validateEmailServerSide,
  validateEmailSyntaxAndPolicy,
} from '../../src/shared/authEmailValidator';
import {
  generateSecureOtpCode,
  hashOtpCode,
  timingSafeEqualStrings,
  validateSignInPassword,
  validateSignUpPassword,
} from '../../src/shared/authCrypto';
import {
  hashSecurityKeyPart,
  type AuthSecurityStore,
  type OtpSecurityRecord,
} from './authSecurityStore';
import {
  buildOtpEmailPayload,
  secondsRemaining,
  verifyTurnstileServer,
  type AuthOtpEmailMessage,
  type AuthOtpMode,
} from './authOtpHelpers';

export type { AuthOtpEmailMessage, AuthOtpMode };
export { buildOtpEmailPayload, verifyTurnstileServer };
export { processLoginRequest, processRecordLoginFailure } from './authLoginGuard';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const LOGIN_FAIL_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
export const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

export interface AuthOtpDeps {
  store: AuthSecurityStore;
  otpSecret: string;
  turnstileSecret?: string;
  firebaseWebApiKey?: string;
  sendEmail: (msg: AuthOtpEmailMessage) => Promise<{ success: boolean; error?: string }>;
  fetchImpl?: typeof fetch;
  now?: () => number;
  minAuthDelayMs?: number;
}

export interface AuthEngineResponse {
  status: number;
  body: Record<string, unknown>;
}

async function otpStoreKey(email: string, mode: AuthOtpMode): Promise<string> {
  return `otp:${mode}:${await hashSecurityKeyPart(email)}`;
}

async function loginFailKeyLocal(ip: string, email: string): Promise<string> {
  return `login_fail:${await hashSecurityKeyPart(ip)}:${await hashSecurityKeyPart(email)}`;
}

/**
 * Generates a CSPRNG 6-digit OTP, stores its HMAC-SHA256 hash, enforces 60s cooldown, and dispatches via Gmail.
 */
export async function issueAndDispatchOtp(
  email: string,
  mode: AuthOtpMode,
  deps: AuthOtpDeps,
  nowMs: number,
): Promise<AuthEngineResponse> {
  const key = await otpStoreKey(email, mode);
  const existing = await deps.store.getJson<OtpSecurityRecord>(key, nowMs);
  const activeCooldownUntil = existing
    ? Math.max(existing.lockedUntil || 0, existing.resendLockedUntil || 0)
    : 0;

  if (activeCooldownUntil > nowMs) {
    const retryAfterSeconds = secondsRemaining(activeCooldownUntil, nowMs);
    return {
      status: 429,
      body: {
        error: `Please wait ${retryAfterSeconds}s before requesting another code.`,
        retryAfterSeconds,
      },
    };
  }

  const code = generateSecureOtpCode();
  const codeHash = await hashOtpCode(deps.otpSecret, email, mode, code);
  const record: OtpSecurityRecord = {
    codeHash,
    attempts: 0,
    expiresAt: nowMs + OTP_TTL_MS,
    lockedUntil: 0,
    resendLockedUntil: nowMs + OTP_COOLDOWN_MS,
    destroyed: false,
  };

  await deps.store.putJson(key, record, OTP_TTL_MS + OTP_COOLDOWN_MS, nowMs);

  const delivery = await deps.sendEmail(buildOtpEmailPayload(email, code, mode));
  if (!delivery.success) {
    await deps.store.deleteKey(key);
    return {
      status: 500,
      body: { error: 'Could not send verification email right now. Please try again shortly.' },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      email,
      mode,
      resendAfterSeconds: Math.round(OTP_COOLDOWN_MS / 1000),
      expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
    },
  };
}

/**
 * POST /api/auth/send-code — validates Turnstile, email allowlist + MX, password (signup), and sends 6-digit OTP.
 */
export async function processSendCode(
  input: {
    email: unknown;
    mode?: unknown;
    password?: unknown;
    turnstileToken?: unknown;
    ip: string;
  },
  deps: AuthOtpDeps,
): Promise<AuthEngineResponse> {
  const nowMs = (deps.now || Date.now)();
  const fetchImpl = deps.fetchImpl || fetch;
  const mode: AuthOtpMode = input.mode === 'signin' ? 'signin' : 'signup';
  const turnstileToken = typeof input.turnstileToken === 'string' ? input.turnstileToken : '';

  const turnstileOk = await verifyTurnstileServer(deps.turnstileSecret, turnstileToken, input.ip, fetchImpl);
  if (!turnstileOk) {
    return { status: 400, body: { error: 'Security verification failed. Please try again.' } };
  }

  const emailCheck = await validateEmailServerSide(input.email, fetchImpl);
  if (!emailCheck.valid) {
    return { status: 400, body: { error: emailCheck.error || EMAIL_POLICY_ERROR } };
  }

  if (mode === 'signup') {
    const passCheck = validateSignUpPassword(input.password);
    if (!passCheck.valid) return { status: 400, body: { error: passCheck.error } };
  } else if (typeof input.password === 'string' && input.password.length > 0) {
    const passCheck = validateSignInPassword(input.password);
    if (!passCheck.valid) return { status: 400, body: { error: GENERIC_LOGIN_ERROR } };
  }

  return issueAndDispatchOtp(emailCheck.email, mode, deps, nowMs);
}

/**
 * POST /api/auth/resend-code — enforces 60s cooldown (both wrong-code and resend), regenerates & sends OTP.
 */
export async function processResendCode(
  input: { email: unknown; mode?: unknown; turnstileToken?: unknown; ip: string },
  deps: AuthOtpDeps,
): Promise<AuthEngineResponse> {
  const nowMs = (deps.now || Date.now)();
  const fetchImpl = deps.fetchImpl || fetch;
  const mode: AuthOtpMode = input.mode === 'signin' ? 'signin' : 'signup';
  const turnstileToken = typeof input.turnstileToken === 'string' ? input.turnstileToken : '';

  const turnstileOk = await verifyTurnstileServer(deps.turnstileSecret, turnstileToken, input.ip, fetchImpl);
  if (!turnstileOk) {
    return { status: 400, body: { error: 'Security verification failed. Please try again.' } };
  }

  const emailCheck = await validateEmailServerSide(input.email, fetchImpl);
  if (!emailCheck.valid) {
    return { status: 400, body: { error: emailCheck.error || EMAIL_POLICY_ERROR } };
  }

  return issueAndDispatchOtp(emailCheck.email, mode, deps, nowMs);
}

/**
 * POST /api/auth/verify-code — enforces 60s wrong-code lock, 5-attempt OTP destruction, and constant-time HMAC check.
 */
export async function processVerifyCode(
  input: { email: unknown; mode?: unknown; code: unknown; ip: string },
  deps: AuthOtpDeps,
): Promise<AuthEngineResponse> {
  const nowMs = (deps.now || Date.now)();
  const mode: AuthOtpMode = input.mode === 'signin' ? 'signin' : 'signup';
  const email = normalizeEmail(input.email);
  const code = typeof input.code === 'string' ? input.code.trim() : '';

  if (!email || !validateEmailSyntaxAndPolicy(email).valid) {
    return { status: 400, body: { error: EMAIL_POLICY_ERROR } };
  }
  if (!/^\d{6}$/.test(code)) {
    return { status: 400, body: { error: 'Please enter a valid 6-digit verification code.' } };
  }

  const key = await otpStoreKey(email, mode);
  const rec = await deps.store.getJson<OtpSecurityRecord>(key, nowMs);

  if (rec && rec.lockedUntil > nowMs) {
    const retryAfterSeconds = secondsRemaining(rec.lockedUntil, nowMs);
    return {
      status: 429,
      body: {
        error: `Incorrect code. Wait ${retryAfterSeconds}s to try again or resend`,
        retryAfterSeconds,
        destroyed: Boolean(rec.destroyed),
      },
    };
  }

  if (!rec || rec.destroyed || !rec.codeHash || nowMs >= rec.expiresAt) {
    return {
      status: 400,
      body: { error: 'Verification code has expired. Please request a new code.', expired: true },
    };
  }

  const candidateHash = await hashOtpCode(deps.otpSecret, email, mode, code);
  if (!timingSafeEqualStrings(candidateHash, rec.codeHash)) {
    const nextAttempts = rec.attempts + 1;
    const lockedUntil = nowMs + OTP_COOLDOWN_MS;
    const resendLockedUntil = Math.max(rec.resendLockedUntil || 0, lockedUntil);
    const destroyed = nextAttempts >= OTP_MAX_ATTEMPTS;

    const updated: OtpSecurityRecord = {
      codeHash: destroyed ? '' : rec.codeHash,
      attempts: nextAttempts,
      expiresAt: destroyed ? lockedUntil : rec.expiresAt,
      lockedUntil,
      resendLockedUntil,
      destroyed,
    };

    const remainingTtl = Math.max(OTP_COOLDOWN_MS + 5000, updated.expiresAt - nowMs);
    await deps.store.putJson(key, updated, remainingTtl, nowMs);

    return {
      status: destroyed ? 429 : 400,
      body: {
        error: destroyed
          ? 'Too many incorrect attempts. Wait 60s to request a new code.'
          : 'Incorrect code. Wait 60s to try again or resend',
        retryAfterSeconds: Math.round(OTP_COOLDOWN_MS / 1000),
        attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts),
        destroyed,
      },
    };
  }

  await deps.store.deleteKey(key);
  await deps.store.deleteKey(await loginFailKeyLocal(input.ip, email));
  return { status: 200, body: { ok: true, verified: true, email, mode } };
}
