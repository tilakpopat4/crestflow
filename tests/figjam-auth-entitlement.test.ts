import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isEntitledRecord } from '../worker/entitlements';
import { parseServiceAccount } from '../worker/firestoreAuth';
import { handleMarkPaymentDue } from '../worker/routes/paymentDue';
import type { Env } from '../worker/types';

const ROOT = process.cwd();

describe('FigJam Auth & Entitlement Flow', () => {
  it('1. Server isEntitledRecord blocks access whenever duePayment is true', () => {
    const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    assert.equal(
      isEntitledRecord({
        userId: 'u1',
        status: 'active',
        validUntil: futureIso,
        duePayment: true,
      }),
      false,
    );

    assert.equal(
      isEntitledRecord({
        userId: 'u1',
        status: 'trialing',
        validUntil: futureIso,
        duePayment: true,
      }),
      false,
    );

    assert.equal(
      isEntitledRecord({
        userId: 'u1',
        status: 'active',
        validUntil: futureIso,
        duePayment: false,
      }),
      true,
    );
  });

  it('2. POST /api/payment-due enforces Bearer auth (BOLA-safe) and rejects unauthenticated requests', async () => {
    const req = new Request('https://crestflow.test/api/payment-due', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: 'victim-uid' }),
    });
    const res = await handleMarkPaymentDue(req, {} as Env);
    assert.equal(res.status, 401);
  });

  it('3. Payment verification, webhooks, and trial activation clear duePayment on server', () => {
    const verifySrc = fs.readFileSync(path.join(ROOT, 'worker/routes/paymentVerify.ts'), 'utf8');
    const orderWebhookSrc = fs.readFileSync(path.join(ROOT, 'worker/routes/webhookOrderHandler.ts'), 'utf8');
    const subWebhookSrc = fs.readFileSync(path.join(ROOT, 'worker/routes/webhook.ts'), 'utf8');
    const entitlementsSrc = fs.readFileSync(path.join(ROOT, 'worker/entitlements.ts'), 'utf8');

    assert.match(verifySrc, /duePayment:\s*false/);
    assert.match(orderWebhookSrc, /duePayment:\s*false/);
    assert.match(subWebhookSrc, /duePayment:/);
    assert.match(entitlementsSrc, /duePayment:\s*false/);
  });

  it('4. AccessContext runs 5-hour background re-validation and keeps duePayment out of localStorage', () => {
    const accessCtxSrc = fs.readFileSync(path.join(ROOT, 'src/context/AccessContext.tsx'), 'utf8');
    const accessApiSrc = fs.readFileSync(path.join(ROOT, 'src/lib/accessApi.ts'), 'utf8');
    const accessStateSrc = fs.readFileSync(path.join(ROOT, 'src/lib/accessState.ts'), 'utf8');

    assert.match(accessCtxSrc, /REVALIDATION_INTERVAL_MS\s*=\s*5\s*\*\s*60\s*\*\s*60\s*\*\s*1000/);
    assert.match(accessCtxSrc, /setInterval\(\(\)\s*=>\s*\{\s*void syncWithServerApi\(user\);/);
    assert.match(accessCtxSrc, /if\s*\(!serverDuePayment\)\s*return baseEffective;/);
    assert.match(accessApiSrc, /duePayment:\s*Boolean\(data\.duePayment\)/);
    assert.equal(/duePayment/.test(accessStateSrc), false);
  });

  it('5. Razorpay checkout failure/dismiss notifies /api/payment-due and chosenPlan helper exists', () => {
    const razorpaySrc = fs.readFileSync(path.join(ROOT, 'src/lib/razorpay.ts'), 'utf8');
    const chosenPlanSrc = fs.readFileSync(path.join(ROOT, 'src/lib/chosenPlan.ts'), 'utf8');

    assert.match(razorpaySrc, /\/api\/payment-due/);
    assert.match(razorpaySrc, /markPaymentDueOnServer/);
    assert.match(chosenPlanSrc, /saveChosenPlan/);
    assert.match(chosenPlanSrc, /readChosenPlan/);
    assert.match(chosenPlanSrc, /clearChosenPlan/);
  });

  it('6. parseServiceAccount strips UTF-8 BOM added by PowerShell pipes cleanly', () => {
    const valid = JSON.stringify({
      type: 'service_account',
      project_id: 'crestflow-beta-2026',
      client_email: 'test@crestflow-beta-2026.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n',
    });
    const parsed = parseServiceAccount(`\uFEFF  ${valid}\r\n`);
    assert.equal(parsed.project_id, 'crestflow-beta-2026');
  });

  it('7. parseServiceAccount tolerates base64, double-encoded, single-quoted, and raw-newline secrets', () => {
    const obj = {
      type: 'service_account',
      project_id: 'crestflow-92e2b',
      client_email: 'sa@crestflow-92e2b.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n',
    };
    const valid = JSON.stringify(obj);

    assert.equal(parseServiceAccount(Buffer.from(valid, 'utf8').toString('base64')).project_id, 'crestflow-92e2b');
    assert.equal(parseServiceAccount(JSON.stringify(valid)).project_id, 'crestflow-92e2b');
    assert.equal(parseServiceAccount(`'${valid}'`).project_id, 'crestflow-92e2b');

    const rawNewlineJson = `{"project_id":"crestflow-92e2b","client_email":"sa@crestflow-92e2b.iam.gserviceaccount.com","private_key":"-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n"}`;
    const parsedRaw = parseServiceAccount(rawNewlineJson);
    assert.equal(parsedRaw.project_id, 'crestflow-92e2b');
    assert.ok(parsedRaw.private_key.includes('\nABC\n'));
  });
});
