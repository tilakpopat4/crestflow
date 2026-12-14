import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { handleGetPublicPortfolio } from '../worker/routes/publicPortfolio';
import { getIsoWeekKey, incrementPortfolioStat, schedulePortfolioStatIncrement } from '../worker/routes/portfolioStats';
import { loadOwnerPortfolioStats, summarizePortfolioStats } from '../src/lib/portfolioStats';
import { objToFields } from './mockFirestoreRest';

function createTestRsaKey(): string {
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return privateKey;
}

const TEST_RSA_KEY = createTestRsaKey();

function makeServiceAccount(projectId = 'crestflow-92e2b'): string {
  return JSON.stringify({
    type: 'service_account',
    project_id: projectId,
    private_key_id: 'key_visits',
    private_key: TEST_RSA_KEY,
    client_email: `sa@${projectId}.iam.gserviceaccount.com`,
  });
}

describe('Portfolio Visits Tracking & Display Suite', () => {
  it('1. handleGetPublicPortfolio registers visit increment with ctx.waitUntil so Cloudflare Workers never drops writes', async () => {
    const origFetch = globalThis.fetch;
    const futureIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    const waitUntilPromises: Array<Promise<unknown>> = [];
    let patchedBody: any = null;
    const currentWeek = getIsoWeekKey();

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'tok_v', expires_in: 3600 }), { status: 200 });
      }
      if (url.endsWith('/publicProfiles/tilakpopat')) {
        return new Response(
          JSON.stringify({
            fields: objToFields({
              userId: 'u_tilak',
              username: 'tilakpopat',
              isPublished: true,
              name: 'Tilak Popat',
              updatedAt: Date.now(),
            }),
          }),
          { status: 200 },
        );
      }
      if (url.includes('/publicProfiles/tilakpopat/works')) {
        return new Response(JSON.stringify({ documents: [] }), { status: 200 });
      }
      if (url.includes(':runQuery')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/entitlements/u_tilak')) {
        return new Response(
          JSON.stringify({
            fields: objToFields({
              userId: 'u_tilak',
              status: 'active',
              plan: 'pro_yearly',
              billingCycle: 'yearly',
              validUntil: futureIso,
            }),
          }),
          { status: 200 },
        );
      }
      if (url.includes('/portfolioStats/u_tilak') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            fields: objToFields({
              userId: 'u_tilak',
              weeks: { [currentWeek]: { views: 4, submissions: 1 } },
            }),
          }),
          { status: 200 },
        );
      }
      if (url.includes('/portfolioStats/u_tilak') && init?.method === 'PATCH') {
        patchedBody = JSON.parse(String(init.body || '{}'));
        return new Response('{}', { status: 200 });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      const res = await handleGetPublicPortfolio(
        new Request('https://crestflow.space/api/public/portfolio/tilakpopat'),
        { FIREBASE_SERVICE_ACCOUNT: makeServiceAccount() } as any,
        'tilakpopat',
        {
          waitUntil: (p) => {
            waitUntilPromises.push(p);
          },
        },
      );
      assert.equal(res.status, 200);
      assert.equal(waitUntilPromises.length, 1, 'Expected visit increment promise to be registered with ctx.waitUntil');
      await Promise.all(waitUntilPromises);
      assert.ok(patchedBody?.fields?.weeks?.mapValue?.fields?.[currentWeek], 'Expected PATCH to write current ISO week');
      const writtenViews =
        patchedBody.fields.weeks.mapValue.fields[currentWeek].mapValue.fields.views.integerValue;
      assert.equal(Number(writtenViews), 5);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('2. schedulePortfolioStatIncrement awaits completion directly when ctx.waitUntil is unavailable', async () => {
    const origFetch = globalThis.fetch;
    let patchCompleted = false;
    const creds = JSON.parse(makeServiceAccount());

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/portfolioStats/u_direct') && (!init?.method || init.method === 'GET')) {
        return new Response('{}', { status: 404 });
      }
      if (url.includes('/portfolioStats/u_direct') && init?.method === 'PATCH') {
        patchCompleted = true;
        return new Response('{}', { status: 200 });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      await schedulePortfolioStatIncrement(undefined, creds, 'tok_direct', 'u_direct', 'views');
      assert.equal(patchCompleted, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('3. summarizePortfolioStats computes totalViews, thisWeekViews, and totalSubmissions across multiple weeks', () => {
    const summary = summarizePortfolioStats(
      [
        { weekKey: '2026-W49', views: 12, submissions: 2 },
        { weekKey: '2026-W50', views: 7, submissions: 1 },
      ],
      { currentWeekKey: '2026-W50' },
    );
    assert.equal(summary.totalViews, 19);
    assert.equal(summary.totalSubmissions, 3);
    assert.equal(summary.thisWeekViews, 7);
    assert.equal(summary.thisWeekSubmissions, 1);
    assert.equal(summary.buckets[0].weekKey, '2026-W50');

    const empty = summarizePortfolioStats([], { currentWeekKey: '2026-W50' });
    assert.equal(empty.totalViews, 0);
    assert.equal(empty.thisWeekViews, 0);
    assert.equal(empty.totalSubmissions, 0);
  });

  it('4. loadOwnerPortfolioStats uses Bearer auth with no-store and parses API totals cleanly', async () => {
    const origFetch = globalThis.fetch;
    let observedCache: RequestCache | undefined;
    const fakeUser = { uid: 'u_stats', getIdToken: async () => 'tok_1' } as any;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      observedCache = init?.cache;
      return new Response(
        JSON.stringify({
          success: true,
          buckets: [{ weekKey: '2026-W50', views: 9, submissions: 2 }],
          totalViews: 24,
          totalSubmissions: 4,
          thisWeekViews: 9,
          thisWeekSubmissions: 2,
          currentWeekKey: '2026-W50',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    try {
      const result = await loadOwnerPortfolioStats(fakeUser);
      assert.equal(observedCache, 'no-store');
      assert.equal(result.totalViews, 24);
      assert.equal(result.thisWeekViews, 9);
      assert.equal(result.totalSubmissions, 4);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('5. PortfolioSharePanel always renders Total visits, This week, and Requests counters and all stat modules stay <= 300 lines', () => {
    const panelSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/portfolio/PortfolioSharePanel.tsx'),
      'utf8',
    );
    assert.ok(panelSrc.includes('Total visits'));
    assert.ok(panelSrc.includes('This week'));
    assert.ok(panelSrc.includes('Requests'));
    assert.equal(panelSrc.includes('No views recorded yet this week.'), false);

    for (const rel of [
      'worker/routes/portfolioStats.ts',
      'worker/routes/publicPortfolio.ts',
      'worker/routes/publicPortfolioSubmit.ts',
      'worker/index.ts',
      'src/lib/portfolioStats.ts',
      'src/components/portfolio/PortfolioSharePanel.tsx',
    ]) {
      const lines = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} exceeded 300 lines (${lines})`);
    }
    assert.equal(typeof incrementPortfolioStat, 'function');
  });
});
