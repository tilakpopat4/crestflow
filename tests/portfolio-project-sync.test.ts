import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  buildFirestoreDocumentsBase,
  resolveFirestoreDatabaseId,
  setFirestoreDoc,
} from '../worker/firestore';
import { handleGetPublicProfile } from '../worker/routes/publicProfile';
import { handleGetPublicPortfolio } from '../worker/routes/publicPortfolio';
import { handleGetPublicPortfolioAvatar } from '../worker/routes/publicPortfolioAvatar';
import { requireEntitlement } from '../worker/entitlements';
import { buildCanonicalPortfolioDoc, DEFAULT_PORTFOLIO_ACCENT } from '../src/shared/portfolioSanitize';
import {
  detectFirebaseProjectMismatch,
  isDirectFirestoreFallbackAllowed,
  loadOwnerPortfolio,
  loadPublicPortfolio,
  PortfolioProjectMismatchError,
  saveOwnerPortfolio,
} from '../src/lib/portfolioApi';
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

function makeServiceAccount(projectId: string): string {
  return JSON.stringify({
    type: 'service_account',
    project_id: projectId,
    private_key_id: 'key_1',
    private_key: TEST_RSA_KEY,
    client_email: `sa@${projectId}.iam.gserviceaccount.com`,
  });
}

describe('Portfolio Cross-Project Conflict Prevention & Exact Parity Suite', () => {
  it('1. resolveFirestoreDatabaseId & buildFirestoreDocumentsBase support default and named DBs', () => {
    assert.equal(resolveFirestoreDatabaseId(undefined), '(default)');
    assert.equal(resolveFirestoreDatabaseId({ FIREBASE_DATABASE_ID: '   ' }), '(default)');
    assert.equal(
      resolveFirestoreDatabaseId({ FIREBASE_DATABASE_ID: 'ai-studio-crestflow-db' }),
      'ai-studio-crestflow-db',
    );
    assert.equal(
      buildFirestoreDocumentsBase('crestflow-92e2b'),
      'https://firestore.googleapis.com/v1/projects/crestflow-92e2b/databases/(default)/documents',
    );
    assert.equal(
      buildFirestoreDocumentsBase('gen-lang-client-0510777303', 'ai-studio-db-1'),
      'https://firestore.googleapis.com/v1/projects/gen-lang-client-0510777303/databases/ai-studio-db-1/documents',
    );
  });

  it('2. setFirestoreDoc supports clean full-document replacement (merge: false) without updateMask', async () => {
    const seenUrls: string[] = [];
    const origFetch = globalThis.fetch;
    const creds = JSON.parse(makeServiceAccount('crestflow-92e2b'));

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'tok_1', expires_in: 3600 }), { status: 200 });
      }
      seenUrls.push(url);
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      await setFirestoreDoc(creds, 'publicProfiles/tilakpopat', { username: 'tilakpopat', name: 'Tilak' }, {
        merge: false,
        databaseId: 'custom-db',
      });
      await setFirestoreDoc(creds, 'publicProfiles/tilakpopat', { name: 'Tilak Updated' });
      assert.equal(seenUrls.length, 2);
      assert.equal(seenUrls[0].includes('/databases/custom-db/documents/publicProfiles/tilakpopat'), true);
      assert.equal(seenUrls[0].includes('updateMask'), false);
      assert.equal(seenUrls[1].includes('updateMask.fieldPaths=name'), true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('3. worker/routes/publicProfile.ts never falls back to legacy crestflow-14f4b project', async () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'worker/routes/publicProfile.ts'), 'utf8');
    assert.equal(src.includes('crestflow-14f4b'), false);

    const res = await handleGetPublicProfile(
      new Request('https://crestflow.space/api/public-profile?handle=tilakpopat'),
      { FIREBASE_SERVICE_ACCOUNT: '' } as any,
    );
    assert.equal(res.status, 503);
  });

  it('4. buildCanonicalPortfolioDoc defaults accentColor to #E1002D (never legacy #2563EB)', () => {
    const doc = buildCanonicalPortfolioDoc({ name: 'Tilak Popat', isPublished: true }, 'uid_1', 'tilakpopat');
    assert.equal(doc.accentColor, DEFAULT_PORTFOLIO_ACCENT);
    assert.equal(doc.accentColor, '#E1002D');
    assert.equal(doc.username, 'tilakpopat');
    assert.equal(doc.userId, 'uid_1');
  });

  it('5. isDirectFirestoreFallbackAllowed blocks 401/403 and production crestflow.space origins', () => {
    assert.equal(isDirectFirestoreFallbackAllowed(401, 'http://localhost:3000'), false);
    assert.equal(isDirectFirestoreFallbackAllowed(403, 'http://localhost:3000'), false);
    assert.equal(isDirectFirestoreFallbackAllowed(500, 'http://localhost:3000'), false);
    assert.equal(isDirectFirestoreFallbackAllowed(404, 'https://crestflow.space'), false);
    assert.equal(isDirectFirestoreFallbackAllowed(404, 'https://www.crestflow.space'), false);
    assert.equal(isDirectFirestoreFallbackAllowed(404, 'http://localhost:3000'), true);
    assert.equal(isDirectFirestoreFallbackAllowed(404, 'https://ais-dev-example.run.app'), true);
  });

  it('6. detectFirebaseProjectMismatch flags differing project IDs or database IDs', () => {
    assert.equal(detectFirebaseProjectMismatch('crestflow-92e2b', '(default)', 'crestflow-92e2b', '(default)'), null);
    const projDiff = detectFirebaseProjectMismatch('crestflow-14f4b', '(default)', 'crestflow-92e2b', '(default)');
    assert.ok(projDiff);
    assert.equal(projDiff.serverProjectId, 'crestflow-14f4b');
    const dbDiff = detectFirebaseProjectMismatch('crestflow-92e2b', 'other-db', 'crestflow-92e2b', '(default)');
    assert.ok(dbDiff);
    assert.equal(dbDiff.serverDatabaseId, 'other-db');
  });

  it('7. saveOwnerPortfolio and loadOwnerPortfolio throw PortfolioProjectMismatchError on 401 mismatch instead of silent fallback', async () => {
    const origFetch = globalThis.fetch;
    const fakeUser = {
      uid: 'u_tilak',
      getIdToken: async () => 'fake_id_token',
    } as any;

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          code: 'FIREBASE_PROJECT_MISMATCH',
          expectedProjectId: 'crestflow-old-proj',
          error: 'Firebase project mismatch: API server is connected to "crestflow-old-proj".',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch;

    try {
      await assert.rejects(
        () => loadOwnerPortfolio(fakeUser, 'tilakpopat'),
        (err: unknown) => err instanceof PortfolioProjectMismatchError && err.mismatch.serverProjectId === 'crestflow-old-proj',
      );
      await assert.rejects(
        () =>
          saveOwnerPortfolio(
            fakeUser,
            'tilakpopat',
            buildCanonicalPortfolioDoc({ name: 'Tilak', isPublished: true }, 'u_tilak', 'tilakpopat'),
          ),
        (err: unknown) => err instanceof PortfolioProjectMismatchError && err.mismatch.serverProjectId === 'crestflow-old-proj',
      );
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('8. handleGetPublicPortfolio returns no-store cache headers, #E1002D default accent, and firebaseProjectId metadata', async () => {
    const origFetch = globalThis.fetch;
    const futureIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'tok_pub', expires_in: 3600 }), { status: 200 });
      }
      if (url.endsWith('/publicProfiles/tilakpopat')) {
        return new Response(
          JSON.stringify({
            fields: objToFields({
              userId: 'u_tilak',
              username: 'tilakpopat',
              isPublished: true,
              name: 'Tilak Popat',
              jobTitle: 'Video Editor',
              updatedAt: 1700000000000,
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
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      const res = await handleGetPublicPortfolio(
        new Request('https://crestflow.space/api/public/portfolio/tilakpopat'),
        { FIREBASE_SERVICE_ACCOUNT: makeServiceAccount('crestflow-92e2b') } as any,
        'tilakpopat',
      );
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Cache-Control'), 'no-store, no-cache, must-revalidate');
      const body = (await res.json()) as any;
      assert.equal(body.profile.accentColor, '#E1002D');
      assert.equal(body.firebaseProjectId, 'crestflow-92e2b');
      assert.equal(body.firebaseDatabaseId, '(default)');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('9. loadPublicPortfolio uses cache: no-store and does not fall back when Worker returns JSON error 404', async () => {
    const origFetch = globalThis.fetch;
    let observedCache: RequestCache | undefined;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      observedCache = init?.cache;
      return new Response(JSON.stringify({ error: 'Portfolio not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const result = await loadPublicPortfolio('tilakpopat');
      assert.equal(observedCache, 'no-store');
      assert.equal(result, null);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('10. handleGetPublicPortfolioAvatar sends must-revalidate Cache-Control and all new modules stay <= 300 lines', async () => {
    const avatarSrc = fs.readFileSync(path.resolve(process.cwd(), 'worker/routes/publicPortfolioAvatar.ts'), 'utf8');
    assert.equal(avatarSrc.includes('max-age=0, must-revalidate'), true);
    assert.equal(avatarSrc.includes('s-maxage=600'), false);

    const files = [
      'src/shared/portfolioSanitize.ts',
      'src/lib/portfolioParity.ts',
      'src/lib/portfolioApi.ts',
      'src/lib/portfolioFirestoreFallback.ts',
      'src/components/portfolio/PortfolioEditorPage.tsx',
      'src/components/portfolio/PortfolioDetailsSummary.tsx',
      'worker/firestore.ts',
      'worker/routes/publicPortfolio.ts',
      'worker/routes/portfolioOwner.ts',
      'worker/routes/publicProfile.ts',
    ];
    for (const rel of files) {
      const lines = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8').split(/\r?\n/).length;
      assert.ok(lines <= 300, `${rel} exceeded 300 lines (${lines})`);
    }
    assert.equal(typeof handleGetPublicPortfolioAvatar, 'function');
  });

  it('11. main deployment wrangler.jsonc, capacitor.config.ts, and requireEntitlement enforce crestflow-92e2b parity', async () => {
    const wrangler = fs.readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8');
    const appletCfg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
    const capacitor = fs.readFileSync(path.resolve(process.cwd(), 'capacitor.config.ts'), 'utf8');

    assert.equal(appletCfg.projectId, 'crestflow-92e2b');
    assert.ok(wrangler.includes('"FIREBASE_PROJECT_ID": "crestflow-92e2b"'), 'Main wrangler.jsonc vars must pin crestflow-92e2b');
    assert.ok(capacitor.includes('crestflow-92e2b.firebaseapp.com') && !capacitor.includes('crestflow-14f4b'), 'capacitor.config.ts must match crestflow-92e2b');

    const res = await requireEntitlement(
      new Request('https://crestflow.space/api/portfolio/me', {
        headers: { Authorization: 'Bearer fake.jwt.token' },
      }),
      {
        FIREBASE_PROJECT_ID: 'crestflow-92e2b',
        FIREBASE_SERVICE_ACCOUNT: makeServiceAccount('crestflow-14f4b'),
      } as any,
    );
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.response.status, 503);
      const body = (await res.response.json()) as any;
      assert.equal(body.code, 'FIREBASE_PROJECT_MISMATCH');
      assert.equal(body.expectedProjectId, 'crestflow-14f4b');
      assert.equal(body.configuredProjectId, 'crestflow-92e2b');
    }
  });
});
