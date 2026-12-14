/**
 * Anti-enumeration & 5-attempt 15-minute IP+email brute-force login guard.
 */

import {
  EMAIL_POLICY_ERROR,
  normalizeEmail,
  validateEmailServerSide,
} from '../../src/shared/authEmailValidator';
import { validateSignInPassword } from '../../src/shared/authCrypto';
import { hashSecurityKeyPart, type LoginFailureRecord } from './authSecurityStore';
import {
  enforceUniformTiming,
  secondsRemaining,
  verifyFirebasePassword,
  verifyTurnstileServer,
} from './authOtpHelpers';
import {
  GENERIC_LOGIN_ERROR,
  LOGIN_FAIL_WINDOW_MS,
  LOGIN_LOCKOUT_MS,
  LOGIN_MAX_FAILURES,
  issueAndDispatchOtp,
  type AuthEngineResponse,
  type AuthOtpDeps,
} from './authOtpEngine';

/**
 * Computes hashed IP + email failure counter key for auth_security storage.
 */
export async function loginFailKey(ip: string, email: string): Promise<string> {
  return `login_fail:${await hashSecurityKeyPart(ip)}:${await hashSecurityKeyPart(email)}`;
}

/**
 * Records a failed sign-in attempt and locks IP + email for 15 minutes after 5 failures.
 */
export async function processRecordLoginFailure(
  input: { email: unknown; ip: string },
  deps: Pick<AuthOtpDeps, 'store' | 'now'>,
): Promise<AuthEngineResponse> {
  const nowMs = (deps.now || Date.now)();
  const email = normalizeEmail(input.email);
  if (!email) return { status: 401, body: { error: GENERIC_LOGIN_ERROR } };

  const failKey = await loginFailKey(input.ip, email);
  const existing = await deps.store.getJson<LoginFailureRecord>(failKey, nowMs);
  const withinWindow = existing && nowMs - existing.windowStartedAt < LOGIN_FAIL_WINDOW_MS;
  const nextCount = withinWindow ? existing.count + 1 : 1;
  const windowStartedAt = withinWindow ? existing.windowStartedAt : nowMs;
  const lockedUntil = nextCount >= LOGIN_MAX_FAILURES ? nowMs + LOGIN_LOCKOUT_MS : 0;

  await deps.store.putJson<LoginFailureRecord>(
    failKey,
    { count: nextCount, windowStartedAt, lockedUntil },
    LOGIN_LOCKOUT_MS + LOGIN_FAIL_WINDOW_MS,
    nowMs,
  );

  if (lockedUntil > nowMs) {
    return {
      status: 429,
      body: {
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
        retryAfterSeconds: secondsRemaining(lockedUntil, nowMs),
      },
    };
  }

  return {
    status: 401,
    body: {
      error: GENERIC_LOGIN_ERROR,
      attemptsRemaining: Math.max(0, LOGIN_MAX_FAILURES - nextCount),
    },
  };
}

/**
 * POST /api/auth/login — enforces 15-min IP+email lockout, Turnstile, email policy+MX,
 * optional Firebase credential check with uniform timing, and dispatches 6-digit Gmail OTP.
 */
export async function processLoginRequest(
  input: { email: unknown; password: unknown; turnstileToken?: unknown; ip: string },
  deps: AuthOtpDeps,
): Promise<AuthEngineResponse> {
  const startedAt = Date.now();
  const nowMs = (deps.now || Date.now)();
  const fetchImpl = deps.fetchImpl || fetch;
  const minDelay = deps.minAuthDelayMs ?? 250;
  const email = normalizeEmail(input.email);

  if (email) {
    const failRec = await deps.store.getJson<LoginFailureRecord>(
      await loginFailKey(input.ip, email),
      nowMs,
    );
    if (failRec && failRec.lockedUntil > nowMs) {
      return {
        status: 429,
        body: {
          error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
          retryAfterSeconds: secondsRemaining(failRec.lockedUntil, nowMs),
        },
      };
    }
  }

  const turnstileToken = typeof input.turnstileToken === 'string' ? input.turnstileToken : '';
  const turnstileOk = await verifyTurnstileServer(
    deps.turnstileSecret,
    turnstileToken,
    input.ip,
    fetchImpl,
  );
  if (!turnstileOk) {
    return { status: 400, body: { error: 'Security verification failed. Please try again.' } };
  }

  const emailCheck = await validateEmailServerSide(input.email, fetchImpl);
  if (!emailCheck.valid) {
    return { status: 400, body: { error: emailCheck.error || EMAIL_POLICY_ERROR } };
  }

  const passCheck = validateSignInPassword(input.password);
  if (!passCheck.valid) {
    await enforceUniformTiming(startedAt, minDelay);
    return processRecordLoginFailure({ email: emailCheck.email, ip: input.ip }, deps);
  }

  const fbApiKey = (deps.firebaseWebApiKey || '').trim();
  if (fbApiKey) {
    const verdict = await verifyFirebasePassword(
      fbApiKey,
      emailCheck.email,
      String(input.password),
      fetchImpl,
    );
    await enforceUniformTiming(startedAt, minDelay);
    if (verdict === 'invalid') {
      return processRecordLoginFailure({ email: emailCheck.email, ip: input.ip }, deps);
    }
  }

  return issueAndDispatchOtp(emailCheck.email, 'signin', deps, nowMs);
}
