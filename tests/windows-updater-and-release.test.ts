import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { UTApi } from 'uploadthing/server';
import {
  compareSemver,
  DEFAULT_UPDATE_POLICY,
  fetchAndDownloadSignedUpdate,
  parseLatestYml,
} from '../electron/updater';
import {
  buildLatestYml,
  clampSignedUrlTtl,
  handleWindowsUpdateFeed,
  MAX_SIGNED_URL_TTL_SECONDS,
  MIN_SIGNED_URL_TTL_SECONDS,
} from '../worker/routes/windowsUpdates';

describe('Windows Desktop Updater, Token Isolation & UploadThing Release Suite', () => {
  it('1. Sends Authorization Bearer ONLY to CRESTFLOW_API_URL and NEVER to signed download URL', async () => {
    const payload = Buffer.from('signed-crestflow-installer-bytes');
    const expectedSha512 = crypto.createHash('sha512').update(payload).digest('base64');
    const signedUrl = 'https://utfs.io/a/app123/key123?x-ut-identifier=abc&signature=xyz';

    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = (init?.headers || {}) as Record<string, string>;
      calls.push({ url, headers });
      if (url.includes('/api/updates/win/latest.yml')) {
        return new Response(
          `version: 1.3.0\nfiles:\n  - url: ${signedUrl}\n    sha512: ${expectedSha512}\npath: ${signedUrl}\n`,
          { status: 200 },
        );
      }
      return new Response(payload, { status: 200 });
    };

    const tmpDir = path.join(process.cwd(), 'dist', '.tmp-updater-test');
    try {
      const res = await fetchAndDownloadSignedUpdate({
        apiBaseUrl: 'https://crestflow.space',
        licenseToken: 'secret-license-jwt',
        currentVersion: '1.2.0',
        downloadDir: tmpDir,
        fetchImpl: mockFetch,
      });

      assert.equal(res.updateAvailable, true);
      assert.equal(res.version, '1.3.0');
      assert.equal(calls.length, 2);
      assert.equal(calls[0].headers.Authorization, 'Bearer secret-license-jwt');
      assert.equal(calls[1].url, signedUrl);
      assert.equal(calls[1].headers.Authorization, undefined);
      assert.equal(Object.keys(calls[1].headers).length, 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('2. Blocks downgrades (allowDowngrade: false) and enforces disableDifferentialDownload: true', async () => {
    assert.equal(DEFAULT_UPDATE_POLICY.allowDowngrade, false);
    assert.equal(DEFAULT_UPDATE_POLICY.disableDifferentialDownload, true);
    assert.equal(compareSemver('1.1.0', '1.2.0') < 0, true);
    assert.equal(compareSemver('1.2.0', '1.2.0'), 0);

    const mockFetch: typeof fetch = async () =>
      new Response(
        'version: 1.1.0\nfiles:\n  - url: https://utfs.io/a/app123/old.exe\n    sha512: AAAA\n',
        { status: 200 },
      );

    const res = await fetchAndDownloadSignedUpdate({
      apiBaseUrl: 'https://crestflow.space',
      licenseToken: 'tok',
      currentVersion: '1.2.0',
      downloadDir: path.join(process.cwd(), 'dist', '.tmp-updater-downgrade'),
      fetchImpl: mockFetch,
    });
    assert.equal(res.updateAvailable, false);
  });

  it('3. Rejects downloaded update when SHA-512 does not match latest.yml', async () => {
    const mockFetch: typeof fetch = async (input) => {
      if (String(input).includes('latest.yml')) {
        return new Response(
          'version: 1.3.0\nfiles:\n  - url: https://utfs.io/a/app123/Crestflow-Setup-x64.exe\n    sha512: WrongHash==\n',
          { status: 200 },
        );
      }
      return new Response(Buffer.from('tampered-binary'), { status: 200 });
    };

    await assert.rejects(
      () =>
        fetchAndDownloadSignedUpdate({
          apiBaseUrl: 'https://crestflow.space',
          licenseToken: 'tok',
          currentVersion: '1.2.0',
          downloadDir: path.join(process.cwd(), 'dist', '.tmp-updater-badsha'),
          fetchImpl: mockFetch,
        }),
      /SHA-512 integrity verification/,
    );
  });

  it('4. Enforces UploadThing private upload, KV metadata, LICENSE_STUB guard, and zero R2/GitHub Releases', () => {
    const workflow = fs.readFileSync(path.join(process.cwd(), '.github/workflows/windows-release.yml'), 'utf8');
    assert.ok(workflow.includes('LICENSE_STUB'), 'Workflow must guard against LICENSE_STUB=true on release tags');
    assert.ok(workflow.includes('workflow_dispatch') && workflow.includes('dry_run'), 'Workflow must support dry_run mode');
    assert.ok(workflow.includes('windows-sign-and-verify.ps1'), 'Workflow must run signtool & latest.yml sha512 verification');
    assert.ok(workflow.includes('upload-release-uploadthing.ts'), 'Workflow must upload via UploadThing');
    assert.equal(workflow.includes('action-gh-release'), false, 'Workflow must not use GitHub Releases');
    assert.equal(workflow.includes('r2.cloudflarestorage.com'), false, 'Workflow must not use Cloudflare R2');

    const wrangler = fs.readFileSync(path.join(process.cwd(), 'wrangler.jsonc'), 'utf8');
    assert.equal(wrangler.includes('RELEASES_BUCKET'), false, 'wrangler.jsonc must not have RELEASES_BUCKET');
    assert.ok(wrangler.includes('RELEASES_KV'), 'wrangler.jsonc must bind RELEASES_KV');

    const parsed = parseLatestYml('version: 1.2.1\npath: https://utfs.io/a/app/a.exe\nsha512: AbCd==\n');
    assert.equal(parsed.version, '1.2.1');
  });

  it('5. Worker returns 503 on missing token/KV/metadata, clamps TTL [900..3600], and UTApi.generateSignedURL works', async () => {
    assert.equal(clampSignedUrlTtl(60), MIN_SIGNED_URL_TTL_SECONDS);
    assert.equal(clampSignedUrlTtl(900), 900);
    assert.equal(clampSignedUrlTtl(99999), MAX_SIGNED_URL_TTL_SECONDS);

    const allowEntitlement = async () =>
      ({
        ok: true,
        user: { uid: 'u1' },
        creds: {} as any,
        entitlement: { status: 'active' } as any,
        effectiveStatus: 'active' as const,
      });

    // Missing UPLOADTHING_TOKEN or RELEASES_KV -> 503
    const resNoConfig = await handleWindowsUpdateFeed(
      new Request('https://crestflow.space/api/updates/win/latest.yml'),
      {} as any,
      { requireEntitlementFn: allowEntitlement },
    );
    assert.equal(resNoConfig.status, 503);

    // Missing KV metadata -> 503
    const emptyKv = { get: async () => null, put: async () => {} };
    const resNoMeta = await handleWindowsUpdateFeed(
      new Request('https://crestflow.space/api/updates/win/latest.yml'),
      { UPLOADTHING_TOKEN: 'tok', RELEASES_KV: emptyKv } as any,
      { requireEntitlementFn: allowEntitlement },
    );
    assert.equal(resNoMeta.status, 503);

    // Real UTApi.generateSignedURL test with synthetic v7 token
    const syntheticToken = Buffer.from(
      JSON.stringify({ apiKey: 'sk_test_123456', appId: 'app123', regions: ['sea1'] }),
    ).toString('base64');
    const utapi = new UTApi({ token: syntheticToken });
    const signed = await utapi.generateSignedURL('file_key_123', { expiresIn: 900 });
    assert.ok(signed.ufsUrl.startsWith('https://'));
    assert.ok(signed.ufsUrl.includes('signature='));

    // Full Worker happy path with mocked KV + real UTApi.generateSignedURL
    const populatedKv = {
      get: async () =>
        JSON.stringify({
          version: '1.2.0',
          sha512: 'AbCdEf==',
          size: 1024,
          releaseDate: '2026-12-05T00:00:00.000Z',
          fileKeys: { exe: 'file_key_123' },
        }),
      put: async () => {},
    };
    const resOk = await handleWindowsUpdateFeed(
      new Request('https://crestflow.space/api/updates/win/latest.yml'),
      { UPLOADTHING_TOKEN: syntheticToken, RELEASES_KV: populatedKv } as any,
      { requireEntitlementFn: allowEntitlement, ttlSeconds: 1800 },
    );
    assert.equal(resOk.status, 200);
    assert.equal(resOk.headers.get('X-Signed-TTL-Seconds'), '1800');
    const yml = await resOk.text();
    assert.ok(yml.includes('version: 1.2.0'));
    assert.ok(yml.includes('signature='));

    const built = buildLatestYml(
      { version: '1.2.0', sha512: 'AbCd==', size: 42, releaseDate: '2026-12-05T00:00:00Z', fileKeys: { exe: 'k' } },
      'https://utfs.io/f/k?signature=1',
    );
    assert.ok(built.includes('size: 42'));
  });
});
