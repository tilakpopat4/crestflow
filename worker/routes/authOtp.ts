/**
 * Cloudflare Worker routes for OWASP Email + 6-Digit OTP Verification & Anti-Brute-Force Auth.
 */

import type { Env } from '../types';
import { jsonResponse } from './subscription';
import { sendResendEmail } from '../resend';
import { resolveAuthSecurityStore } from '../lib/authSecurityStore';
import {
  processLoginRequest,
  processRecordLoginFailure,
  processResendCode,
  processSendCode,
  processVerifyCode,
  type AuthOtpDeps,
} from '../lib/authOtpEngine';

function resolveClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) return forwarded.split(',')[0].trim();
  return 'unknown';
}

function resolveOtpSecret(env: Env): string {
  return (env.AUTH_OTP_SECRET || env.TRIAL_LEDGER_PEPPER || '').trim();
}

function buildDeps(env: Env, otpSecret: string): AuthOtpDeps {
  return {
    store: resolveAuthSecurityStore({ DB: env.DB, RATE_LIMIT_KV: env.RATE_LIMIT_KV }),
    otpSecret,
    turnstileSecret: env.TURNSTILE_SECRET_KEY,
    firebaseWebApiKey: env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY,
    sendEmail: async (msg) => {
      const res = await sendResendEmail(env, {
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      });
      return { success: res.success, error: res.error };
    },
  };
}

/**
 * Handles /api/auth/send-code, /api/auth/verify-code, /api/auth/resend-code,
 * /api/auth/login, and /api/auth/login-failure on Cloudflare Worker.
 */
export async function handleAuthOtpRoutes(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response | null> {
  if (request.method !== 'POST') return null;

  const path = url.pathname;
  const isAuthPath =
    path === '/api/auth/send-code' ||
    path === '/api/auth/verify-code' ||
    path === '/api/auth/resend-code' ||
    path === '/api/auth/login' ||
    path === '/api/auth/login-failure';

  if (!isAuthPath) return null;

  const otpSecret = resolveOtpSecret(env);
  if (!otpSecret) {
    return jsonResponse(
      { error: 'Verification service is not configured yet. Please contact support.' },
      500,
      request,
      env,
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    body = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400, request, env);
  }

  const ip = resolveClientIp(request);
  const deps = buildDeps(env, otpSecret);

  let result;
  if (path === '/api/auth/send-code') {
    result = await processSendCode(
      {
        email: body.email,
        mode: body.mode,
        password: body.password,
        turnstileToken: body.turnstileToken,
        ip,
      },
      deps,
    );
  } else if (path === '/api/auth/verify-code') {
    result = await processVerifyCode(
      { email: body.email, mode: body.mode, code: body.code, ip },
      deps,
    );
  } else if (path === '/api/auth/resend-code') {
    result = await processResendCode(
      { email: body.email, mode: body.mode, turnstileToken: body.turnstileToken, ip },
      deps,
    );
  } else if (path === '/api/auth/login') {
    result = await processLoginRequest(
      {
        email: body.email,
        password: body.password,
        turnstileToken: body.turnstileToken,
        ip,
      },
      deps,
    );
  } else {
    result = await processRecordLoginFailure({ email: body.email, ip }, deps);
  }

  return jsonResponse(result.body, result.status, request, env);
}
