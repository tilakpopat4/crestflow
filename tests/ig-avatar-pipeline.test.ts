import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { createIgAvatarPipeline } from '../server/ig-avatar-pipeline/index';
import { UpstreamInstagramError } from '../server/ig-avatar-pipeline/services/instagramProfileService';

const SAMPLE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

test('ProfileValidationService validates, deduplicates CSV/JSON, and blocks SSRF hosts', async () => {
  const pipeline = createIgAvatarPipeline({ disableRedis: true });
  const parsed = pipeline.validation.parseBulkImport({
    urls: [
      'https://www.instagram.com/AkayaHills/',
      '@akayahills',
      'https://instagram.com/p/ABC123/',
      'https://evil.com/user',
    ],
    csv: 'profile_url\nhttps://instagram.com/careerlauncher_ahmedabad\nhttps://instagram.com/akayahills\n',
  });

  assert.equal(parsed.valid.length, 2);
  assert.deepEqual(
    parsed.valid.map((v) => v.username),
    ['akayahills', 'careerlauncher_ahmedabad'],
  );
  assert.equal(parsed.duplicatesRemoved, 2);
  assert.equal(parsed.invalid.length, 2);

  assert.equal(pipeline.validation.isSafeExternalImageUrl('https://scontent.cdninstagram.com/avatar.jpg'), true);
  assert.equal(pipeline.validation.isSafeExternalImageUrl('http://127.0.0.1/avatar.jpg'), false);
  assert.equal(pipeline.validation.isSafeExternalImageUrl('https://169.254.169.254/latest/meta-data/'), false);
});

test('Pipeline fetches authorized image, deduplicates hashes, serves cached image, and falls back on failure', async () => {
  const cacheDir = path.resolve(process.cwd(), 'data/ig-avatar-cache-test');
  await fs.rm(cacheDir, { recursive: true, force: true });

  let failUpstream = false;
  const pipeline = createIgAvatarPipeline({
    disableRedis: true,
    config: { localCacheDir: 'data/ig-avatar-cache-test', adminApiKey: 'test-secret' },
    customFetcher: async (username) => {
      if (failUpstream) {
        throw new UpstreamInstagramError('Token expired', 'permanent', 401);
      }
      return {
        username,
        imageUrl: `https://cdn.example.com/${username}.jpg`,
        source: 'instagram_graph_api',
      };
    },
    customDownloader: async () => ({ body: SAMPLE_JPEG, contentType: 'image/jpeg' }),
  });

  await pipeline.start();
  const app = express();
  app.use(pipeline.router);
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Unauthorized request rejected when adminApiKey is set
    const unauth = await fetch(`${baseUrl}/api/profiles`);
    assert.equal(unauth.status, 401);

    // Bulk import via REST API
    const imp = await fetch(`${baseUrl}/api/profiles/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': 'test-secret' },
      body: JSON.stringify({ urls: ['https://instagram.com/akayahills', '@yamaha_music_square'] }),
    });
    assert.equal(imp.status, 202);
    const impJson = (await imp.json()) as { imported: number; queuedJobIds: string[] };
    assert.equal(impJson.imported, 2);

    // Wait briefly for in-memory queue worker to process both jobs
    await new Promise((r) => setTimeout(r, 400));

    const firstId = impJson.queuedJobIds[0];
    const imgRes = await fetch(`${baseUrl}/api/profiles/${firstId}/image`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/jpeg');
    assert.equal(imgRes.headers.get('x-avatar-source'), 'cdn_cache');

    // Second refresh with same bytes deduplicates hash
    const secondRefresh = await pipeline.imageService.refreshProfile(firstId);
    assert.equal(secondRefresh.outcome, 'deduplicated_hash');

    // Upstream permanent failure preserves stale cached image on delivery
    failUpstream = true;
    const failedRefresh = await pipeline.imageService.refreshProfile(firstId);
    assert.equal(failedRefresh.outcome, 'permanent_error');
    const staleRes = await fetch(`${baseUrl}/api/profiles/${firstId}/image`);
    assert.equal(staleRes.status, 200);
    assert.equal(staleRes.headers.get('x-avatar-source'), 'stale_fallback');

    // Profile with no cached image returns monochrome SVG fallback
    const { profile: noImgProfile } = await pipeline.repo.upsertProfile(
      'noimageuser',
      'https://www.instagram.com/noimageuser/',
    );
    const svgRes = await fetch(`${baseUrl}/api/profiles/${noImgProfile.id}/image`);
    assert.equal(svgRes.status, 200);
    assert.match(svgRes.headers.get('content-type') || '', /image\/svg\+xml/);
    assert.equal(svgRes.headers.get('x-avatar-source'), 'default_avatar');

    // Health endpoint reports status
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; database: { backend: string } };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.database.backend, 'memory');
  } finally {
    server.close();
    await pipeline.stop();
    await fs.rm(cacheDir, { recursive: true, force: true });
  }
});
