import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { createIgAvatarPipeline } from '../server/ig-avatar-pipeline/index';

test('Legacy Instagram migration preserves data, never guesses by name, makes 0 external API calls, and requires confirmation to assign', async () => {
  let externalCalls = 0;
  const pipeline = createIgAvatarPipeline({
    disableRedis: true,
    customFetcher: async () => {
      externalCalls += 1;
      throw new Error('Migration must NOT call Instagram APIs');
    },
  });
  await pipeline.start();

  const backupPaths: string[] = [];
  try {
    const report = await pipeline.migration.runMigration({
      clients: [
        {
          id: 'client-akaya',
          name: 'Akaya Hills Resort',
          email: 'hello@akayahills.com',
          instagram: '@akayahills',
          logoUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
          subClients: [
            {
              id: 'sub-akaya-spa',
              name: 'Akaya Spa',
              instagram: 'https://www.instagram.com/akayaspa/',
            },
          ],
        },
        {
          id: 'client-career',
          name: 'Career Launcher',
          email: 'team@careerlauncher.in',
          instagram: 'https://www.instagram.com/careerlauncher_ahmedabad/',
        },
      ],
      featuredClients: [
        // Same name as client-akaya, NO verified id/email -> MUST NOT guess by name! Must go to unassigned.
        {
          id: 'fc-unverified-name-only',
          name: 'Akaya Hills Resort',
          socialUrl: 'https://www.instagram.com/unverified_handle/',
        },
        // Duplicate of careerlauncher_ahmedabad -> idempotent skip
        {
          id: 'fc-dup-career',
          clientId: 'client-career',
          name: 'Career Launcher',
          socialUrl: '@careerlauncher_ahmedabad',
        },
        // Invalid Instagram URL -> counted in missingData
        {
          id: 'fc-invalid',
          name: 'Bad Entry',
          socialUrl: 'https://notinstagram.com/someone',
        },
      ],
      serviceRequests: [
        // Conflicting ownership: client-akaya's handle claimed by client-career
        {
          id: 'sr-conflict',
          clientId: 'client-career',
          instagram: '@akayahills',
          status: 'accepted',
        },
      ],
    });

    backupPaths.push(report.backupPath);

    assert.equal(externalCalls, 0, 'Migration must make zero external Instagram API calls');
    assert.equal(report.totalDiscovered, 7);
    assert.equal(report.successfullyMigrated, 3); // akayahills, akayaspa, careerlauncher_ahmedabad
    assert.equal(report.unassigned, 1); // unverified_handle (never guessed by name!)
    assert.equal(report.duplicates, 1); // fc-dup-career
    assert.equal(report.missingData, 1); // fc-invalid
    assert.equal(report.conflicts, 1); // sr-conflict
    assert.equal(report.failures, 0);

    // Backup file exists on disk
    const backupJson = JSON.parse(await fs.readFile(report.backupPath, 'utf8')) as { runId: string };
    assert.equal(backupJson.runId, report.runId);

    // Verify unassigned profile was NOT attached to client-akaya despite identical name
    const unassigned = await pipeline.repo.listProfiles({ migrationStatus: 'unassigned' });
    assert.equal(unassigned.items.length, 1);
    assert.equal(unassigned.items[0].username, 'unverified_handle');
    assert.equal(unassigned.items[0].client_id, null);

    // Manual assignment requires confirmed: true
    await assert.rejects(
      () => pipeline.migration.assignProfileToClient(unassigned.items[0].id, 'client-akaya', false),
      /confirmation is required/i,
    );

    const assigned = await pipeline.migration.assignProfileToClient(
      unassigned.items[0].id,
      'client-akaya',
      true,
    );
    assert.equal(assigned.client_id, 'client-akaya');
    assert.equal(assigned.migration_status, 'migrated');

    // Client Container query returns all profiles owned by client-akaya (akayahills + akayaspa + unverified_handle)
    const akayaProfiles = await pipeline.repo.listProfiles({ clientId: 'client-akaya' });
    assert.equal(akayaProfiles.total, 3);

    // Re-running migration is idempotent (creates zero new profiles)
    const beforeCount = (await pipeline.repo.listProfiles({ page: 1, limit: 100 })).total;
    const secondReport = await pipeline.migration.runMigration({
      clients: [
        {
          id: 'client-career',
          name: 'Career Launcher',
          email: 'team@careerlauncher.in',
          instagram: 'https://www.instagram.com/careerlauncher_ahmedabad/',
        },
      ],
    });
    backupPaths.push(secondReport.backupPath);
    const afterCount = (await pipeline.repo.listProfiles({ page: 1, limit: 100 })).total;
    assert.equal(afterCount, beforeCount);
  } finally {
    await pipeline.stop();
    for (const bp of backupPaths) {
      await fs.rm(bp, { force: true }).catch(() => {});
    }
    await fs.rm(path.resolve(process.cwd(), 'data/ig-avatar-backups'), { recursive: true, force: true }).catch(() => {});
  }
});
