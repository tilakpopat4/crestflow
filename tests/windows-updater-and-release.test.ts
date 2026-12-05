import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  compareSemver,
  DEFAULT_UPDATE_POLICY,
  fetchAndDownloadSignedUpdate,
  parseLatestYml,
} from '../electron/updater';
import {
  createR2PresignedGetUrl,
  PRESIGNED_URL_TTL_SECONDS,
} from '../worker/routes/windowsUpdates';

describe('Windows Desktop Updater, Token Isolation & Release Guard Suite', () => {
  it('1. Sends Authorization Bearer ONLY to CRESTFLOW_API_URL and NEVER to R2 presigned URL', async () => {
    const payload = Buffer.from('signed-crestflow-installer-bytes');
    const expectedSha512 = crypto.createHash('sha512').update(payload).digest('base64');
    const r2Url = 'https://private-bucket.r2.cloudflarestorage.com/desktop/win/v1.3.0/Crestflow-Setup-x64.exe?X-Amz-Signature=abc';

    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = (init?.headers || {}) as Record<string, string>;
      calls.push({ url, headers });
      if (url.includes('/api/updates/win/latest.yml')) {
        return new Response(
          `version: 1.3.0\nfiles:\n  - url: ${r2Url}\n    sha512: ${expectedSha512}\npath: ${r2Url}\n`,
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
      assert.equal(calls[1].url, r2Url);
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
        'version: 1.1.0\nfiles:\n  - url: https://r2.example.com/old.exe\n    sha512: AAAA\n',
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
          'version: 1.3.0\nfiles:\n  - url: https://r2.example.com/Crestflow-Setup-x64.exe\n    sha512: WrongHash==\n',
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

  it('4. Enforces >= 15-minute presigned URL TTL and CI LICENSE_STUB release tag guard', () => {
    assert.ok(PRESIGNED_URL_TTL_SECONDS >= 900, 'Presigned URLs must last at least 15 minutes (900s)');

    const workflow = fs.readFileSync(path.join(process.cwd(), '.github/workflows/windows-release.yml'), 'utf8');
    assert.ok(workflow.includes('LICENSE_STUB'), 'Workflow must guard against LICENSE_STUB=true on release tags');
    assert.ok(workflow.includes('workflow_dispatch') && workflow.includes('dry_run'), 'Workflow must support dry_run mode');
    assert.ok(workflow.includes('windows-sign-and-verify.ps1'), 'Workflow must run signtool & latest.yml sha512 verification');
    assert.equal(workflow.includes('action-gh-release'), false, 'Workflow must not use GitHub Releases');
    assert.ok(workflow.includes('r2.cloudflarestorage.com'), 'Workflow must upload to private Cloudflare R2');

    const parsed = parseLatestYml('version: 1.2.1\npath: https://r2.example.com/a.exe\nsha512: AbCd==\n');
    assert.equal(parsed.version, '1.2.1');
  });

  it('5. Generates valid S3-compatible R2 presigned GET URL with >= 900s expiry and no GitHub Releases', async () => {
    const workerSrc = fs.readFileSync(path.join(process.cwd(), 'worker/routes/windowsUpdates.ts'), 'utf8');
    assert.equal(workerSrc.includes('github.com'), false, 'Worker update route must not reference GitHub Releases');

    const signedUrl = await createR2PresignedGetUrl({
      accountId: 'acc123',
      accessKeyId: 'key123',
      secretAccessKey: 'secret123',
      bucketName: 'crestflow-private-releases',
      objectKey: 'desktop/win/v1.2.0/Crestflow-Setup-x64.exe',
      now: new Date('2026-12-05T10:00:00.000Z'),
    });

    const parsed = new URL(signedUrl);
    assert.equal(parsed.origin, 'https://acc123.r2.cloudflarestorage.com');
    assert.equal(parsed.pathname, '/crestflow-private-releases/desktop/win/v1.2.0/Crestflow-Setup-x64.exe');
    assert.equal(parsed.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
    assert.equal(parsed.searchParams.get('X-Amz-Expires'), '900');
    assert.ok(parsed.searchParams.get('X-Amz-Signature'));
  });
});
