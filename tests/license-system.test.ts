import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  LICENSE_BYPASS,
  LICENSE_STUB,
  LicenseManager,
  LicenseRequiredError,
  MAX_OFFLINE_MS,
  verifyEd25519LicenseToken,
} from '../electron/licenseManager';
import { handleLicenseRequest } from '../worker/routes/license';
import { resolveEffectiveStatus } from '../worker/entitlements';
import { EntitlementRecord } from '../worker/types';

function makeKeyPair() {
  return crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function makeDeps(opts: {
  uid: string;
  entitlement: Partial<EntitlementRecord> | null;
  nowMs: () => number;
  store?: Map<string, any>;
}) {
  const store = opts.store || new Map<string, any>();
  return {
    store,
    deps: {
      requireEntitlementFn: async () => {
        const effective = resolveEffectiveStatus(opts.entitlement, opts.nowMs());
        const ok = effective === 'active' || effective === 'trialing' || effective === 'grace';
        if (!ok) {
          return {
            ok: false as const,
            effectiveStatus: effective,
            response: new Response(JSON.stringify({ code: 'ENTITLEMENT_REQUIRED', status: effective }), { status: 403 }),
          };
        }
        return {
          ok: true as const,
          user: { uid: opts.uid },
          creds: { project_id: 'crestflow-14f4b' } as any,
          entitlement: opts.entitlement as EntitlementRecord,
          effectiveStatus: effective,
        };
      },
      getDocFn: async (_c: any, docPath: string) => store.get(docPath) || null,
      setDocFn: async (_c: any, docPath: string, data: Record<string, any>) => {
        store.set(docPath, data);
      },
      nowMs: opts.nowMs,
    },
  };
}

describe('Crestflow Real Ed25519 License System (E2E)', () => {
  it('1. Active & 7-day Trial entitlements issue valid 24h Ed25519 tokens; Expired, Cancelled, Refunded return SUBSCRIPTION_INACTIVE', async () => {
    const { publicKey, privateKey } = makeKeyPair();
    const now = Date.UTC(2026, 11, 5, 12, 0, 0);
    const futureIso = new Date(now + 7 * 86400_000).toISOString();
    const pastIso = new Date(now - 86400_000).toISOString();

    const cases: Array<{ name: string; ent: Partial<EntitlementRecord> | null; expectOk: boolean }> = [
      { name: 'active', ent: { status: 'active', plan: 'monthly', validUntil: futureIso }, expectOk: true },
      { name: 'trial', ent: { status: 'trialing', plan: 'trial', validUntil: futureIso }, expectOk: true },
      { name: 'expired', ent: { status: 'active', plan: 'monthly', validUntil: pastIso }, expectOk: false },
      { name: 'cancelled', ent: { status: 'suspended', plan: 'monthly', validUntil: futureIso }, expectOk: false },
      { name: 'refunded', ent: { status: 'none', plan: 'none', validUntil: null }, expectOk: false },
    ];

    for (const c of cases) {
      const { deps } = makeDeps({ uid: 'user-1', entitlement: c.ent, nowMs: () => now });
      const res = await handleLicenseRequest(
        new Request('https://crestflow.space/api/license/activate', {
          method: 'POST',
          headers: { Authorization: 'Bearer fb-jwt', 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'device-aaa-1111' }),
        }),
        { LICENSE_ED25519_PRIVATE_KEY: privateKey } as any,
        deps,
      );
      const body = (await res.json()) as any;
      if (c.expectOk) {
        assert.equal(res.status, 200, `${c.name} should succeed`);
        const claims = verifyEd25519LicenseToken(body.licenseToken, publicKey, 'device-aaa-1111', now);
        assert.equal(claims.uid, 'user-1');
        assert.equal(claims.exp - claims.iat, 86400);
      } else {
        assert.equal(res.status, 403, `${c.name} should return 403`);
        assert.equal(body.code, 'SUBSCRIPTION_INACTIVE', `${c.name} must return SUBSCRIPTION_INACTIVE`);
      }
    }
  });

  it('2. Enforces 2-device limit and BOLA isolation (ignores attacker uid in body)', async () => {
    const { privateKey } = makeKeyPair();
    const now = Date.UTC(2026, 11, 5, 12, 0, 0);
    const futureIso = new Date(now + 7 * 86400_000).toISOString();
    const store = new Map<string, any>();

    const callActivate = (deviceId: string, spoofedUid?: string) => {
      const { deps } = makeDeps({
        uid: 'real-uid',
        entitlement: { status: 'active', plan: 'yearly', validUntil: futureIso },
        nowMs: () => now,
        store,
      });
      return handleLicenseRequest(
        new Request('https://crestflow.space/api/license/activate', {
          method: 'POST',
          headers: { Authorization: 'Bearer fb-jwt', 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId, uid: spoofedUid, userId: spoofedUid }),
        }),
        { LICENSE_ED25519_PRIVATE_KEY: privateKey } as any,
        deps,
      );
    };

    assert.equal((await callActivate('device-11111111', 'victim-uid')).status, 200);
    assert.equal(store.has('license_devices/victim-uid'), false, 'BOLA: must never write to spoofed uid');
    assert.equal(store.has('license_devices/real-uid'), true);

    assert.equal((await callActivate('device-22222222')).status, 200);
    assert.equal((await callActivate('device-11111111')).status, 200, 'Existing device refresh must succeed');

    const third = await callActivate('device-33333333');
    assert.equal(third.status, 403);
    assert.equal(((await third.json()) as any).code, 'DEVICE_LIMIT_REACHED');
  });

  it('3. Desktop LicenseManager: offline within 48h passes, beyond 48h locks, clock rollback & tampered token lock', async () => {
    const { publicKey, privateKey } = makeKeyPair();
    let clock = Date.UTC(2026, 11, 5, 12, 0, 0);
    const futureIso = new Date(clock + 30 * 86400_000).toISOString();
    const tmpDir = path.join(process.cwd(), 'dist', '.tmp-license-e2e');
    fs.rmSync(tmpDir, { recursive: true, force: true });

    let offline = false;
    const store = new Map<string, any>();
    const mockFetch: typeof fetch = async (input, init) => {
      if (offline) throw new Error('Network unreachable');
      const { deps } = makeDeps({
        uid: 'u-desktop',
        entitlement: { status: 'active', plan: 'yearly', validUntil: futureIso },
        nowMs: () => clock,
        store,
      });
      return handleLicenseRequest(
        new Request(String(input), { method: 'POST', headers: init?.headers, body: init?.body }),
        { LICENSE_ED25519_PRIVATE_KEY: privateKey } as any,
        deps,
      );
    };

    try {
      const lm = new LicenseManager({
        userDataDir: tmpDir,
        apiBaseUrl: 'https://crestflow.space',
        publicKeyPem: publicKey,
        fetchImpl: mockFetch,
        nowMs: () => clock,
      });

      lm.saveToken('fb-id-token');
      const initial = await lm.verify();
      assert.equal(initial.valid, true);

      // Go offline within 48h (and within 24h token TTL)
      offline = true;
      clock += 10 * 3600_000;
      const withinLimit = await lm.verify();
      assert.equal(withinLimit.valid, true);
      await lm.requireLicense();

      // Clock rollback -> immediate lock
      clock -= 2 * 3600_000;
      const rollback = await lm.verify();
      assert.equal(rollback.valid, false);
      assert.equal(rollback.code, 'CLOCK_ROLLBACK');
      await assert.rejects(() => lm.requireLicense(), LicenseRequiredError);

      // Re-verify online, then exceed 48h offline limit
      offline = false;
      clock += 3 * 3600_000;
      assert.equal((await lm.verify()).valid, true);

      offline = true;
      clock += MAX_OFFLINE_MS + 1000;
      const beyondLimit = await lm.verify();
      assert.equal(beyondLimit.valid, false);
      assert.equal(beyondLimit.code, 'OFFLINE_LIMIT_EXCEEDED');

      // Tampered token rejection
      offline = false;
      const [h, p, s] = (await (await mockFetch('https://crestflow.space/api/license/activate', {
        method: 'POST',
        body: JSON.stringify({ deviceId: lm.getDeviceId() }),
      })).json() as any).licenseToken?.split('.') || ['a', 'b', 'c'];
      assert.equal(h.length > 0 && p.length > 0 && s.length > 0, true);
      const fakePayload = Buffer.from(JSON.stringify({ uid: 'hacker', deviceId: lm.getDeviceId(), status: 'active', iat: 0, exp: 9999999999 })).toString('base64url');
      assert.throws(() => verifyEd25519LicenseToken(`${h}.${fakePayload}.${s}`, publicKey, lm.getDeviceId(), clock));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('4. LICENSE_STUB is disabled, updater & every feature IPC entry point enforces requireLicense()', () => {
    assert.equal(LICENSE_STUB, false, 'LICENSE_STUB must be false in production build');
    assert.equal(LICENSE_BYPASS, false, 'LICENSE_BYPASS must be false in production build');

    const mainSrc = fs.readFileSync(path.join(process.cwd(), 'electron/main.ts'), 'utf8');
    const gateChannels = new Set(['crestflow:get-version', 'crestflow:license-status', 'crestflow:submit-license']);
    const handlerMatches = [...mainSrc.matchAll(/ipcMain\.handle\(\s*'([^']+)'/g)];
    assert.ok(handlerMatches.length >= 4, 'Expected IPC handlers in electron/main.ts');

    for (let i = 0; i < handlerMatches.length; i++) {
      const channel = handlerMatches[i][1];
      if (gateChannels.has(channel)) continue;
      const start = handlerMatches[i].index!;
      const end = i + 1 < handlerMatches.length ? handlerMatches[i + 1].index! : mainSrc.length;
      const block = mainSrc.slice(start, end);
      assert.ok(
        block.includes('licenseManager.requireLicense()'),
        `Feature IPC "${channel}" must call licenseManager.requireLicense()`,
      );
    }

    const updateRoute = fs.readFileSync(path.join(process.cwd(), 'worker/routes/windowsUpdates.ts'), 'utf8');
    assert.ok(updateRoute.includes('requireEntitlement'), 'Update endpoint must use requireEntitlement');
  });
});
