/**
 * Local Express preview server routes for Email + 6-Digit OTP Verification & Anti-Brute-Force Auth.
 * Delegates to the exact same OWASP engine as the Cloudflare Worker.
 */

import type { Express, Request, Response } from 'express';
import { sendGmailDirect } from '../worker/gmail.ts';
import { createMemoryAuthSecurityStore } from '../worker/lib/authSecurityStore.ts';
import {
  processLoginRequest,
  processRecordLoginFailure,
  processResendCode,
  processSendCode,
  processVerifyCode,
  type AuthOtpDeps,
} from '../worker/lib/authOtpEngine.ts';

const localStore = createMemoryAuthSecurityStore();

function generateEphemeralDevSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

let ephemeralDevSecret: string | null = null;

function resolveLocalOtpSecret(): string {
  const configured = (process.env.AUTH_OTP_SECRET || process.env.TRIAL_LEDGER_PEPPER || '').trim();
  if (configured) return configured;
  if (!ephemeralDevSecret) ephemeralDevSecret = generateEphemeralDevSecret();
  return ephemeralDevSecret;
}

function resolveRequestIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket.remoteAddress || 'local';
}

function buildLocalDeps(): AuthOtpDeps {
  return {
    store: localStore,
    otpSecret: resolveLocalOtpSecret(),
    turnstileSecret: process.env.TURNSTILE_SECRET_KEY,
    firebaseWebApiKey: process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY,
    sendEmail: async (msg) => {
      const clientId = (process.env.GMAIL_CLIENT_ID || '').trim();
      const clientSecret = (process.env.GMAIL_CLIENT_SECRET || '').trim();
      const refreshToken = (process.env.GMAIL_REFRESH_TOKEN || '').trim();
      const senderEmail = (process.env.GMAIL_USER_EMAIL || 'support.crestflow@gmail.com').trim();

      if (!clientId || !clientSecret || !refreshToken) {
        return { success: false, error: 'Gmail OAuth credentials are not configured on the server.' };
      }

      const res = await sendGmailDirect(
        { clientId, clientSecret, refreshToken, senderEmail },
        {
          to: msg.to,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          replyTo: senderEmail,
          senderName: 'CrestFlow',
        },
      );
      return { success: res.success, error: res.error };
    },
  };
}

/**
 * Registers /api/auth/* OTP & brute-force protection endpoints on the Express app.
 */
export function registerAuthOtpRoutes(app: Express): void {
  const handle =
    (
      fn: (body: Record<string, unknown>, ip: string, deps: AuthOtpDeps) => Promise<{
        status: number;
        body: Record<string, unknown>;
      }>,
    ) =>
    async (req: Request, res: Response): Promise<void> => {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const result = await fn(body, resolveRequestIp(req), buildLocalDeps());
      res.status(result.status).json(result.body);
    };

  app.post(
    '/api/auth/send-code',
    handle((b, ip, deps) =>
      processSendCode(
        { email: b.email, mode: b.mode, password: b.password, turnstileToken: b.turnstileToken, ip },
        deps,
      ),
    ),
  );

  app.post(
    '/api/auth/verify-code',
    handle((b, ip, deps) =>
      processVerifyCode({ email: b.email, mode: b.mode, code: b.code, ip }, deps),
    ),
  );

  app.post(
    '/api/auth/resend-code',
    handle((b, ip, deps) =>
      processResendCode(
        { email: b.email, mode: b.mode, turnstileToken: b.turnstileToken, ip },
        deps,
      ),
    ),
  );

  app.post(
    '/api/auth/login',
    handle((b, ip, deps) =>
      processLoginRequest(
        { email: b.email, password: b.password, turnstileToken: b.turnstileToken, ip },
        deps,
      ),
    ),
  );

  app.post(
    '/api/auth/login-failure',
    handle((b, ip, deps) => processRecordLoginFailure({ email: b.email, ip }, deps)),
  );
}
