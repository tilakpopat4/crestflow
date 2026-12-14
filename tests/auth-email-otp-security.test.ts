import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EMAIL_POLICY_ERROR,
  clearMxRecordCache,
  validateEmailServerSide,
  validateEmailSyntaxAndPolicy,
} from '../src/shared/authEmailValidator';
import {
  generateSecureOtpCode,
  hashPasswordPbkdf2,
  timingSafeEqualStrings,
  validateSignInPassword,
  validateSignUpPassword,
  verifyPasswordPbkdf2,
} from '../src/shared/authCrypto';
import {
  createD1AuthSecurityStore,
  createMemoryAuthSecurityStore,
} from '../worker/lib/authSecurityStore';
import {
  GENERIC_LOGIN_ERROR,
  processLoginRequest,
  processResendCode,
  processSendCode,
  processVerifyCode,
  type AuthOtpEmailMessage,
} from '../worker/lib/authOtpEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createMockFetch(options: {
  turnstileSuccess?: boolean;
  mxByDomain?: Record<string, boolean>;
  firebaseLoginOk?: boolean;
}) {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('turnstile/v0/siteverify')) {
      return new Response(JSON.stringify({ success: options.turnstileSuccess ?? true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.includes('/dns-query')) {
      const parsed = new URL(url);
      const domain = (parsed.searchParams.get('name') || '').toLowerCase();
      const hasMx = options.mxByDomain?.[domain] ?? false;
      return new Response(
        JSON.stringify(
          hasMx
            ? { Status: 0, Answer: [{ type: 15, data: '10 mail.example-studio.com.' }] }
            : { Status: 3, Answer: [] },
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.includes('identitytoolkit.googleapis.com')) {
      return new Response(
        JSON.stringify(options.firebaseLoginOk ? { idToken: 'ok' } : { error: { message: 'INVALID_LOGIN_CREDENTIALS' } }),
        { status: options.firebaseLoginOk ? 200 : 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
}

describe('OWASP Email Allowlist, Temp-Mail Block & Live DoH MX', () => {
  it('allows approved personal and academic domains while blocking temp-mail', () => {
    assert.equal(validateEmailSyntaxAndPolicy('  Freelancer@Gmail.com  ').valid, true);
    assert.equal(validateEmailSyntaxAndPolicy('dev@proton.me').valid, true);
    assert.equal(validateEmailSyntaxAndPolicy('student@iitb.ac.in').valid, true);
    assert.equal(validateEmailSyntaxAndPolicy('research@mit.edu').valid, true);

    const blocked = validateEmailSyntaxAndPolicy('bot@mailinator.com');
    assert.equal(blocked.valid, false);
    assert.equal(blocked.error, EMAIL_POLICY_ERROR);

    assert.equal(validateEmailSyntaxAndPolicy('throwaway@10minutemail.com').valid, false);
    assert.equal(validateEmailSyntaxAndPolicy('burner@yopmail.com').valid, false);
    assert.equal(validateEmailSyntaxAndPolicy('fake@guerrillamail.com').valid, false);
    assert.equal(validateEmailSyntaxAndPolicy('sub.inbox@sharklasers.com').valid, false);
  });

  it('verifies custom business domains via Cloudflare DoH MX and rejects domains without MX', async () => {
    clearMxRecordCache();
    const mockFetch = createMockFetch({
      mxByDomain: {
        'creativestudio.com': true,
        'no-mail-server.xyz': false,
      },
    });

    const okBiz = await validateEmailServerSide('you@creativestudio.com', mockFetch);
    assert.equal(okBiz.valid, true);
    assert.equal(okBiz.category, 'custom');

    const badBiz = await validateEmailServerSide('bot@no-mail-server.xyz', mockFetch);
    assert.equal(badBiz.valid, false);
    assert.equal(badBiz.error, EMAIL_POLICY_ERROR);
  });
});

describe('OWASP Password Policy & PBKDF2-SHA256 Crypto', () => {
  it('enforces 8-64 chars, letter + number, and common-password blocklist on Sign Up, while allowing legacy 6-char on Sign In', async () => {
    assert.equal(validateSignUpPassword('short1').valid, false);
    assert.equal(validateSignUpPassword('onlyletters').valid, false);
    assert.equal(validateSignUpPassword('123456789').valid, false);
    assert.equal(validateSignUpPassword('password123').valid, false);
    assert.equal(validateSignUpPassword('CrestFlow#2026').valid, true);

    assert.equal(validateSignInPassword('legacy').valid, true);
    assert.equal(validateSignInPassword('12345').valid, false);

    const hashed = await hashPasswordPbkdf2('CrestFlow#2026');
    assert.ok(hashed.startsWith('pbkdf2_sha256$100000$'));
    assert.equal(await verifyPasswordPbkdf2('CrestFlow#2026', hashed), true);
    assert.equal(await verifyPasswordPbkdf2('WrongPass#2026', hashed), false);
    assert.equal(timingSafeEqualStrings('abcdef', 'abcdef'), true);
    assert.equal(timingSafeEqualStrings('abcdef', 'abcdeg'), false);
    assert.match(generateSecureOtpCode(), /^\d{6}$/);
  });
});

describe('6-Digit Gmail OTP, Exact 60s Wrong-Code & Resend Cooldown, and 5-Attempt Destruction', () => {
  it('stores HMAC hash (never plaintext), locks 60s on wrong code & resend, destroys after 5 wrong tries, and succeeds on valid code', async () => {
    let nowMs = 1_700_000_000_000;
    const rawStoredValues: string[] = [];
    const inner = createMemoryAuthSecurityStore();
    const spyStore = {
      getJson: inner.getJson,
      deleteKey: inner.deleteKey,
      putJson: async <T>(key: string, value: T, ttlMs: number, now?: number) => {
        rawStoredValues.push(JSON.stringify(value));
        await inner.putJson(key, value, ttlMs, now);
      },
    };

    const sentEmails: AuthOtpEmailMessage[] = [];
    const deps = {
      store: spyStore,
      otpSecret: 'test-32-char-secret-key-for-hmac-otp',
      turnstileSecret: 'test-turnstile-secret',
      sendEmail: async (msg: AuthOtpEmailMessage) => {
        sentEmails.push(msg);
        return { success: true };
      },
      fetchImpl: createMockFetch({ turnstileSuccess: true }),
      now: () => nowMs,
      minAuthDelayMs: 0,
    };

    // Fail Turnstile when token is empty
    const badBot = await processSendCode(
      { email: 'creator@gmail.com', mode: 'signup', password: 'StrongPassword9', turnstileToken: '', ip: '1.2.3.4' },
      deps,
    );
    assert.equal(badBot.status, 400);

    // Send code at t = 0
    const sendRes = await processSendCode(
      { email: 'creator@gmail.com', mode: 'signup', password: 'StrongPassword9', turnstileToken: 'tok-ok', ip: '1.2.3.4' },
      deps,
    );
    assert.equal(sendRes.status, 200);
    assert.equal(sendRes.body.resendAfterSeconds, 60);
    assert.equal(sentEmails.length, 1);

    const codeMatch = sentEmails[0].text.match(/\b(\d{6})\b/);
    assert.ok(codeMatch, 'Email must contain 6-digit OTP');
    const realCode = codeMatch[1];

    // Confirm raw plaintext OTP is NEVER stored
    assert.ok(rawStoredValues.every((v) => !v.includes(realCode)), 'Plaintext OTP must never be stored');

    // Immediate resend before 60s must return 429
    const earlyResend = await processResendCode(
      { email: 'creator@gmail.com', mode: 'signup', turnstileToken: 'tok-ok', ip: '1.2.3.4' },
      deps,
    );
    assert.equal(earlyResend.status, 429);
    assert.equal(earlyResend.body.retryAfterSeconds, 60);

    // Wrong code attempt #1 -> sets 60s lock
    const wrongCode = realCode === '000000' ? '111111' : '000000';
    const wrong1 = await processVerifyCode(
      { email: 'creator@gmail.com', mode: 'signup', code: wrongCode, ip: '1.2.3.4' },
      deps,
    );
    assert.equal(wrong1.status, 400);
    assert.equal(wrong1.body.retryAfterSeconds, 60);

    // Immediate retry during 60s lock must return 429 even with correct code
    nowMs += 10_000;
    const lockedAttempt = await processVerifyCode(
      { email: 'creator@gmail.com', mode: 'signup', code: realCode, ip: '1.2.3.4' },
      deps,
    );
    assert.equal(lockedAttempt.status, 429);
    assert.equal(lockedAttempt.body.retryAfterSeconds, 50);

    // Make 4 more wrong attempts spaced 61s apart -> 5th attempt destroys OTP completely
    for (let i = 2; i <= 5; i += 1) {
      nowMs += 61_000;
      const res = await processVerifyCode(
        { email: 'creator@gmail.com', mode: 'signup', code: wrongCode, ip: '1.2.3.4' },
        deps,
      );
      if (i < 5) {
        assert.equal(res.status, 400);
        assert.equal(res.body.destroyed, false);
      } else {
        assert.equal(res.status, 429);
        assert.equal(res.body.destroyed, true);
      }
    }

    // After 61s, destroyed code cannot be verified even with the original realCode
    nowMs += 61_000;
    const afterDestroy = await processVerifyCode(
      { email: 'creator@gmail.com', mode: 'signup', code: realCode, ip: '1.2.3.4' },
      deps,
    );
    assert.equal(afterDestroy.status, 400);
    assert.equal(afterDestroy.body.expired, true);

    // Resend fresh code and verify immediately at t = 0
    const resendOk = await processResendCode(
      { email: 'creator@gmail.com', mode: 'signup', turnstileToken: 'tok-ok', ip: '1.2.3.4' },
      deps,
    );
    assert.equal(resendOk.status, 200);
    const freshCode = sentEmails[1].text.match(/\b(\d{6})\b/)?.[1];
    assert.ok(freshCode);

    const verified = await processVerifyCode(
      { email: 'creator@gmail.com', mode: 'signup', code: freshCode, ip: '1.2.3.4' },
      deps,
    );
    assert.equal(verified.status, 200);
    assert.equal(verified.body.verified, true);
  });
});

describe('Anti-Enumeration & 5-Attempt 15-Minute IP+Email Lockout + D1 Parameterized Store', () => {
  it('locks IP + email for 15 minutes after 5 failed passwords with generic error message', async () => {
    let nowMs = 1_700_000_000_000;
    const rows = new Map<string, { value: string; expires_at: number }>();
    const preparedQueries: string[] = [];

    const mockD1 = {
      exec: async (sql: string) => {
        preparedQueries.push(sql);
      },
      prepare: (sql: string) => {
        preparedQueries.push(sql);
        let bound: unknown[] = [];
        const stmt = {
          bind: (...vals: unknown[]) => {
            bound = vals;
            return stmt;
          },
          first: async <T>() => {
            if (sql.startsWith('SELECT')) {
              const found = rows.get(String(bound[0]));
              return (found ?? null) as T | null;
            }
            return null;
          },
          run: async () => {
            if (sql.startsWith('INSERT')) {
              rows.set(String(bound[0]), { value: String(bound[1]), expires_at: Number(bound[2]) });
            } else if (sql.startsWith('DELETE')) {
              rows.delete(String(bound[0]));
            }
          },
        };
        return stmt;
      },
    };

    const deps = {
      store: createD1AuthSecurityStore(mockD1),
      otpSecret: 'test-32-char-secret-key-for-hmac-otp',
      turnstileSecret: 'test-turnstile-secret',
      firebaseWebApiKey: 'fake-web-key',
      sendEmail: async () => ({ success: true }),
      fetchImpl: createMockFetch({ turnstileSuccess: true, firebaseLoginOk: false }),
      now: () => nowMs,
      minAuthDelayMs: 0,
    };

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const res = await processLoginRequest(
        { email: 'freelancer@gmail.com', password: 'wrongpassword', turnstileToken: 'tok-ok', ip: '9.9.9.9' },
        deps,
      );
      if (attempt < 5) {
        assert.equal(res.status, 401);
        assert.equal(res.body.error, GENERIC_LOGIN_ERROR);
      } else {
        assert.equal(res.status, 429);
        assert.ok(Number(res.body.retryAfterSeconds) >= 899);
      }
    }

    // Subsequent attempt with correct password is still locked for 15 minutes
    const locked = await processLoginRequest(
      { email: 'freelancer@gmail.com', password: 'correctpassword', turnstileToken: 'tok-ok', ip: '9.9.9.9' },
      { ...deps, fetchImpl: createMockFetch({ turnstileSuccess: true, firebaseLoginOk: true }) },
    );
    assert.equal(locked.status, 429);

    // Ensure every D1 query uses ? placeholders (never interpolated user email/IP)
    for (const sql of preparedQueries) {
      assert.ok(!sql.includes('freelancer@gmail.com'), 'SQL must never interpolate email');
      assert.ok(!sql.includes('9.9.9.9'), 'SQL must never interpolate IP');
    }
  });
});

describe('UI Zero-Resize & File Size Ceiling Compliance', () => {
  it('preserves SignInCard outer shell, Google CTA, OTP copy, and <= 300 line ceiling', () => {
    const filesToCheck = [
      '../src/shared/disposableEmailDomains.ts',
      '../src/shared/authEmailValidator.ts',
      '../src/shared/authCrypto.ts',
      '../worker/lib/authSecurityStore.ts',
      '../worker/lib/authOtpHelpers.ts',
      '../worker/lib/authOtpEngine.ts',
      '../worker/lib/authLoginGuard.ts',
      '../worker/routes/authOtp.ts',
      '../server/authOtpRoutes.ts',
      '../src/lib/invisibleTurnstile.ts',
      '../src/lib/authOtpApi.ts',
      '../src/components/auth/OtpVerificationStep.tsx',
      '../src/components/auth/useSignInCardAuth.ts',
      '../src/components/auth/SignInCard.tsx',
    ];

    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.resolve(__dirname, rel), 'utf-8');
      const lineCount = content.split(/\r?\n/).length;
      assert.ok(lineCount <= 300, `${rel} exceeded 300 lines (${lineCount})`);
    }

    const card = fs.readFileSync(path.resolve(__dirname, '../src/components/auth/SignInCard.tsx'), 'utf-8');
    const otpStep = fs.readFileSync(path.resolve(__dirname, '../src/components/auth/OtpVerificationStep.tsx'), 'utf-8');
    const turnstileHelper = fs.readFileSync(path.resolve(__dirname, '../src/lib/invisibleTurnstile.ts'), 'utf-8');

    assert.ok(card.includes('max-w-[26.875rem]'), 'Outer card width must be preserved');
    assert.ok(card.includes('Continue with Google'), '1-click Google OAuth must be preserved');
    assert.ok(card.includes('Verify Your Email'), 'OTP heading must match spec');
    assert.ok(otpStep.includes('Verify & Continue'), 'Primary OTP CTA must match spec');
    assert.ok(otpStep.includes('Resend code in'), 'Live resend countdown must match spec');
    assert.ok(otpStep.includes('autoComplete="one-time-code"'), 'OTP input must support one-time-code autocomplete');
    assert.ok(!turnstileHelper.includes("size: 'invisible'"), 'Turnstile render() rejects size: invisible');
    assert.ok(turnstileHelper.includes("appearance: 'interaction-only'"), 'Turnstile must use interaction-only appearance');
  });
});
