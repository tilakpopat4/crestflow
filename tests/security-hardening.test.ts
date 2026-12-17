import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import worker from '../worker/index';
import { Env } from '../worker/types';
import { createMockFetch, createMockIdToken, MockWebhookState } from './mockWebhookFetch';
import { renderDocumentHtml } from '../src/lib/invoiceRenderer';
import { Invoice } from '../src/types';

describe('Security Hardening Verification Suite', () => {
  let originalFetch: typeof globalThis.fetch;
  let keyPair: crypto.KeyPairSyncResult<string, string>;
  let mockState: MockWebhookState & { blockedUsers?: Set<string>; forceBlockedLookupError?: boolean; turnstileValid?: boolean };
  let testEnv: Env;

  before(() => {
    keyPair = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const jwk = crypto.createPublicKey(keyPair.privateKey).export({ format: 'jwk' }) as any;
    originalFetch = globalThis.fetch;
    mockState = {
      processedEvents: new Set(),
      firestoreSubscriptions: new Map(),
      entitlements: new Map(),
      trialLedger: new Map(),
      razorpaySubscriptions: new Map(),
      refundedPayments: [],
      cancelledSubscriptions: [],
      cancellationsDetailed: [],
      sentEmails: [],
      emailJobs: new Map(),
      emailIdempotency: new Map(),
      profiles: new Map(),
      publicKeyJwk: { ...jwk, kid: 'mock_kid', alg: 'RS256', use: 'sig' },
      blockedUsers: new Set(['uid_blocked_1']),
      forceBlockedLookupError: false,
      turnstileValid: false,
    };

    const futureIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    mockState.entitlements!.set('uid_clean_1', { userId: 'uid_clean_1', status: 'active', plan: 'pro_monthly', validUntil: futureIso });
    mockState.entitlements!.set('uid_blocked_1', { userId: 'uid_blocked_1', status: 'active', plan: 'pro_monthly', validUntil: futureIso });

    const baseFetch = createMockFetch(mockState);
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      if (urlStr.includes('/documents/blocked_users/')) {
        if (mockState.forceBlockedLookupError) {
          return new Response('Firestore unavailable', { status: 500 });
        }
        const uid = urlStr.split('/documents/blocked_users/')[1]?.split('?')[0] || '';
        if (mockState.blockedUsers?.has(uid)) {
          return new Response(JSON.stringify({ name: uid, fields: { blocked: { booleanValue: true } } }), { status: 200 });
        }
        return new Response('Not found', { status: 404 });
      }
      if (urlStr.includes('challenges.cloudflare.com/turnstile/v0/siteverify')) {
        return new Response(JSON.stringify({ success: Boolean(mockState.turnstileValid) }), { status: 200 });
      }
      return baseFetch(input, init);
    };

    testEnv = {
      ASSETS: {
        fetch: async () => new Response('<!doctype html><html><head></head><body></body></html>', { headers: { 'Content-Type': 'text/html' } }),
      },
      BASE_URL: 'https://crestflow.space',
      RAZORPAY_KEY_ID: 'rzp_test_key',
      RAZORPAY_KEY_SECRET: 'rzp_test_sec',
      RAZORPAY_WEBHOOK_SECRET: 'rzp_wh_sec',
      FIREBASE_PROJECT_ID: 'test-project',
      FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
        type: 'service_account',
        project_id: 'test-project',
        private_key_id: 'k1',
        private_key: keyPair.privateKey,
        client_email: 'sa@test-project.iam.gserviceaccount.com',
      }),
      RESEND_API_KEY: 're_test_key',
    };
  });

  after(() => {
    globalThis.fetch = originalFetch;
  });

  it('1. Blocked-user check: blocked uid -> 403, non-blocked -> passes, lookup error -> 503 fail closed', async () => {
    const blockedTok = createMockIdToken('uid_blocked_1', 'blocked@test.com', keyPair.privateKey);
    const resBlocked = await worker.fetch(
      new Request('https://crestflow.space/api/me', { headers: { Authorization: `Bearer ${blockedTok}` } }),
      testEnv,
    );
    assert.equal(resBlocked.status, 403);
    const bodyBlocked = (await resBlocked.json()) as { error?: string };
    assert.equal(bodyBlocked.error, 'Account blocked');

    const cleanTok = createMockIdToken('uid_clean_1', 'clean@test.com', keyPair.privateKey);
    const resClean = await worker.fetch(
      new Request('https://crestflow.space/api/me', { headers: { Authorization: `Bearer ${cleanTok}` } }),
      testEnv,
    );
    assert.equal(resClean.status, 200);

    mockState.forceBlockedLookupError = true;
    const resErr = await worker.fetch(
      new Request('https://crestflow.space/api/me', { headers: { Authorization: `Bearer ${cleanTok}` } }),
      testEnv,
    );
    mockState.forceBlockedLookupError = false;
    assert.equal(resErr.status, 503);
  });

  it('2. Contact Turnstile & rate limits: missing/invalid token rejected, 6th IP req -> 429, 3rd email reply throttled', async () => {
    const turnstileEnv = { ...testEnv, TURNSTILE_SECRET_KEY: 'ts_secret' };

    const resMissing = await worker.fetch(
      new Request('https://crestflow.space/api/notify/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '10.0.0.1' },
        body: JSON.stringify({ senderName: 'A', senderEmail: 'a@test.com', subject: 'Hi', message: 'Hello' }),
      }),
      turnstileEnv,
    );
    assert.equal(resMissing.status, 400);

    mockState.turnstileValid = false;
    const resInvalid = await worker.fetch(
      new Request('https://crestflow.space/api/notify/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '10.0.0.2' },
        body: JSON.stringify({ senderName: 'A', senderEmail: 'a@test.com', subject: 'Hi', message: 'Hello', turnstileToken: 'bad' }),
      }),
      turnstileEnv,
    );
    assert.equal(resInvalid.status, 403);

    mockState.turnstileValid = true;
    for (let i = 0; i < 5; i++) {
      const okRes = await worker.fetch(
        new Request('https://crestflow.space/api/notify/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '10.0.0.3' },
          body: JSON.stringify({ senderName: 'A', senderEmail: `u${i}@test.com`, subject: 'Hi', message: 'Hello', turnstileToken: 'ok' }),
        }),
        turnstileEnv,
      );
      assert.equal(okRes.status, 200);
    }
    const res6th = await worker.fetch(
      new Request('https://crestflow.space/api/notify/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '10.0.0.3' },
        body: JSON.stringify({ senderName: 'A', senderEmail: 'u6@test.com', subject: 'Hi', message: 'Hello', turnstileToken: 'ok' }),
      }),
      turnstileEnv,
    );
    assert.equal(res6th.status, 429);

    // Per-email auto-reply throttling: 3 requests from distinct IPs to same target email -> only 2 auto-replies sent
    mockState.sentEmails = [];
    for (let i = 0; i < 3; i++) {
      const r = await worker.fetch(
        new Request('https://crestflow.space/api/notify/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': `10.1.0.${i}` },
          body: JSON.stringify({ senderName: 'Spam', senderEmail: 'victim@target.com', subject: 'Hi', message: 'Msg', turnstileToken: 'ok' }),
        }),
        turnstileEnv,
      );
      assert.equal(r.status, 200);
    }
    const autoRepliesToVictim = Array.from(mockState.emailJobs!.values()).filter(
      (j: any) => j.eventType === 'contact_auto_reply' && j.recipient === 'victim@target.com',
    );
    assert.equal(autoRepliesToVictim.length, 2);
  });

  it('3. CSP Report-Only env switch toggles header name without altering policy', async () => {
    const resEnforced = await worker.fetch(new Request('https://crestflow.space/'), testEnv);
    const cspHeader = resEnforced.headers.get('Content-Security-Policy') || '';
    assert.ok(cspHeader);
    assert.ok(cspHeader.includes('https://accounts.google.com/gsi/client'));
    assert.equal(resEnforced.headers.get('Content-Security-Policy-Report-Only'), null);
    assert.equal(resEnforced.headers.get('X-Frame-Options'), 'DENY');

    const resReportOnly = await worker.fetch(
      new Request('https://crestflow.space/'),
      { ...testEnv, CSP_REPORT_ONLY: 'true' },
    );
    assert.ok(resReportOnly.headers.get('Content-Security-Policy-Report-Only'));
    assert.equal(resReportOnly.headers.get('Content-Security-Policy'), null);
  });

  it('4. Invoice renderer escapes XSS payloads (<img onerror>, <script>) in names and descriptions', () => {
    const xssInvoice: Invoice = {
      id: 'inv_xss_1',
      clientId: 'c1',
      clientName: '<img src=x onerror=alert(1)>',
      invoiceNumber: 'INV-001',
      date: Date.now(),
      status: 'Pending',
      totalAmount: 1000,
      discountAmount: 100,
      discountDescription: '"><script>alert(1)</script>',
      extraCostAmount: 50,
      extraCostDescription: '<img src=y onerror=alert(2)>',
      reels: [{ id: 'r1', title: '"><script>alert(3)</script>', quantity: 1, rate: 1050 }],
    };

    const html = renderDocumentHtml({
      invoice: xssInvoice,
      profile: { id: 'u1', name: '<script>alert(0)</script>' } as any,
    });

    assert.equal(html.includes('<script>'), false);
    assert.equal(html.includes('<img src=x'), false);
    assert.equal(html.includes('onerror=alert'), true); // escaped inside &lt;img ...&gt;
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(html.includes('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;'));
  });

  it('5. Admin & test-email hardening: non-admin & unverified admin rejected; verified & custom-claim admins pass', async () => {
    const nonAdminTok = createMockIdToken('uid_clean_1', 'clean@test.com', keyPair.privateKey);
    const resNonAdmin = await worker.fetch(
      new Request('https://crestflow.space/api/notify/test-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${nonAdminTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetEmail: 'someone@example.com' }),
      }),
      testEnv,
    );
    assert.equal(resNonAdmin.status, 403);

    const unverifiedAdminTok = createMockIdToken('uid_unv_admin', 'tilakpopat2007@gmail.com', keyPair.privateKey, { email_verified: false });
    const resUnverified = await worker.fetch(
      new Request('https://crestflow.space/api/notify/test-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${unverifiedAdminTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetEmail: 'someone@example.com' }),
      }),
      testEnv,
    );
    assert.equal(resUnverified.status, 403);

    const verifiedAdminTok = createMockIdToken('uid_ver_admin', 'tilakpopat2007@gmail.com', keyPair.privateKey, { email_verified: true });
    const resVerified = await worker.fetch(
      new Request('https://crestflow.space/api/notify/test-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${verifiedAdminTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetEmail: 'target@example.com' }),
      }),
      testEnv,
    );
    assert.equal(resVerified.status, 200);

    const claimAdminTok = createMockIdToken('uid_claim_admin', 'other@test.com', keyPair.privateKey, { email_verified: false, admin: true });
    const resClaim = await worker.fetch(
      new Request('https://crestflow.space/api/admin/settings', {
        method: 'POST',
        headers: { Authorization: `Bearer ${claimAdminTok}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ settingId: 'pricing_config', data: { updated: true } }),
      }),
      testEnv,
    );
    assert.equal(resClaim.status, 200);
  });

  it('6. /api/notify/new-client-request validates freelancerId, Turnstile, field lengths, and rate limits', async () => {
    const turnstileEnv = {
      ...testEnv,
      TURNSTILE_SECRET_KEY: 'turnstile-secret-test',
    };

    // Invalid freelancerId values -> 400
    for (const badId of ['../x', 'a/b', 'a?b=1']) {
      const resBad = await worker.fetch(
        new Request('https://crestflow.space/api/notify/new-client-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '20.0.0.1' },
          body: JSON.stringify({
            freelancerId: badId,
            clientName: 'Acme',
            contactName: 'Jane',
            contactEmail: 'jane@acme.com',
            contactPhone: '+919876543210',
            projectDetails: 'Video edit',
            turnstileToken: 'ok',
          }),
        }),
        turnstileEnv,
      );
      assert.equal(resBad.status, 400);
    }

    // Missing Turnstile token -> 400
    mockState.profiles!.set('freelancer_1', {
      email: 'creator@test.com',
      name: 'Creator',
      emailNotificationsEnabled: true,
    });
    const resMissingTs = await worker.fetch(
      new Request('https://crestflow.space/api/notify/new-client-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '20.0.0.2' },
        body: JSON.stringify({
          freelancerId: 'freelancer_1',
          clientName: 'Acme',
          contactName: 'Jane',
          contactEmail: 'jane@acme.com',
          contactPhone: '+919876543210',
          projectDetails: 'Video edit',
        }),
      }),
      turnstileEnv,
    );
    assert.equal(resMissingTs.status, 400);

    // Invalid Turnstile token -> 403
    mockState.turnstileValid = false;
    const resBadTs = await worker.fetch(
      new Request('https://crestflow.space/api/notify/new-client-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '20.0.0.3' },
        body: JSON.stringify({
          freelancerId: 'freelancer_1',
          clientName: 'Acme',
          contactName: 'Jane',
          contactEmail: 'jane@acme.com',
          contactPhone: '+919876543210',
          projectDetails: 'Video edit',
          turnstileToken: 'bad',
        }),
      }),
      turnstileEnv,
    );
    assert.equal(resBadTs.status, 403);

    // Overlong clientName -> 400
    mockState.turnstileValid = true;
    const resLong = await worker.fetch(
      new Request('https://crestflow.space/api/notify/new-client-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '20.0.0.4' },
        body: JSON.stringify({
          freelancerId: 'freelancer_1',
          clientName: 'x'.repeat(101),
          contactName: 'Jane',
          contactEmail: 'jane@acme.com',
          contactPhone: '+919876543210',
          projectDetails: 'Video edit',
          turnstileToken: 'ok',
        }),
      }),
      turnstileEnv,
    );
    assert.equal(resLong.status, 400);

    // 6th request from same IP -> 429
    for (let i = 0; i < 5; i++) {
      const ok = await worker.fetch(
        new Request('https://crestflow.space/api/notify/new-client-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '20.0.0.5' },
          body: JSON.stringify({
            freelancerId: 'freelancer_1',
            clientName: 'Acme',
            contactName: 'Jane',
            contactEmail: 'jane@acme.com',
            contactPhone: '+919876543210',
            projectDetails: 'Video edit',
            turnstileToken: 'ok',
          }),
        }),
        turnstileEnv,
      );
      assert.equal(ok.status, 200);
    }
    const res6th = await worker.fetch(
      new Request('https://crestflow.space/api/notify/new-client-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '20.0.0.5' },
        body: JSON.stringify({
          freelancerId: 'freelancer_1',
          clientName: 'Acme',
          contactName: 'Jane',
          contactEmail: 'jane@acme.com',
          projectDetails: 'Video edit',
          turnstileToken: 'ok',
        }),
      }),
      turnstileEnv,
    );
    assert.equal(res6th.status, 429);
  });

  it('7. /api/public-profile rejects invalid handles, removes profiles fallback, and strips private fields', async () => {
    const resBad = await worker.fetch(new Request('https://crestflow.space/api/public-profile?handle=../x'), testEnv);
    assert.equal(resBad.status, 400);

    // Present in private profiles/{handle} only -> must 404 (no fallback)
    mockState.profiles!.set('private_only', {
      name: 'Secret',
      phone: '+919999999999',
      email: 'secret@test.com',
      isPublicProfile: false,
    });
    const resPriv = await worker.fetch(new Request('https://crestflow.space/api/public-profile?handle=private_only'), testEnv);
    assert.equal(resPriv.status, 404);

    // Present in public_profiles/{handle} with extra private fields -> 200 without phone/email/tokens
    mockState.extraDocs!.set('public_profiles/tilak', {
      userId: 'uid_tilak',
      username: 'tilak',
      name: 'Tilak Popat',
      professionalTitle: 'Video Editor',
      phone: '+919876543210',
      email: 'tilak@private.com',
      refreshToken: 'secret-token',
    });
    const resPub = await worker.fetch(new Request('https://crestflow.space/api/public-profile?handle=tilak'), testEnv);
    assert.equal(resPub.status, 200);
    const body = (await resPub.json()) as { profile: Record<string, any> };
    assert.equal(body.profile.name, 'Tilak Popat');
    assert.equal(body.profile.phone, undefined);
    assert.equal(body.profile.email, undefined);
    assert.equal(body.profile.refreshToken, undefined);
  });

  it('8. /api/drive/status rejects blocked users (403) and never leaks refreshToken or accessToken', async () => {
    const blockedTok = createMockIdToken('uid_blocked_1', 'blocked@test.com', keyPair.privateKey);
    const resBlocked = await worker.fetch(
      new Request('https://crestflow.space/api/drive/status', {
        headers: { Authorization: `Bearer ${blockedTok}` },
      }),
      testEnv,
    );
    assert.equal(resBlocked.status, 403);

    mockState.profiles!.set('uid_clean_1/private/drive', {
      connected: true,
      refreshToken: 'super-secret-refresh-token',
      accessToken: 'temp-access-token',
      expiresAt: Date.now() + 3600_000,
      connectedEmail: 'clean@test.com',
    });
    const cleanTok = createMockIdToken('uid_clean_1', 'clean@test.com', keyPair.privateKey);
    const resStatus = await worker.fetch(
      new Request('https://crestflow.space/api/drive/status', {
        headers: { Authorization: `Bearer ${cleanTok}` },
      }),
      testEnv,
    );
    assert.equal(resStatus.status, 200);
    const statusJson = (await resStatus.json()) as Record<string, any>;
    assert.equal(statusJson.connected, true);
    assert.equal(statusJson.refreshToken, undefined);
    assert.equal(statusJson.accessToken, undefined);
  });
});
