import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { getAccessToken, getProjectId, publishRuleset } from '../scripts/publish-rules.js';

describe('Storage Rules Hardening & Publish Script Suite', () => {
  it('1. storage.rules: verifies strict 2MB file size limit and image contentType enforcement', () => {
    const rules = fs.readFileSync('storage.rules', 'utf-8');

    assert.ok(
      rules.includes('request.resource.size < 2 * 1024 * 1024'),
      'storage.rules must enforce 2MB maximum file size limit'
    );
    assert.ok(
      rules.includes("request.resource.contentType.matches('image/.*')"),
      'storage.rules must enforce image/.* contentType validation'
    );
    assert.ok(
      rules.includes("request.auth.uid == userId"),
      'storage.rules must enforce owner UID check'
    );
    assert.ok(
      rules.includes("match /{allPaths=**}") && rules.includes("allow read, write: if false;"),
      'storage.rules must include catch-all default deny rule'
    );
  });

  it('2. scripts/publish-rules.js: resolves access token from GCLOUD_ACCESS_TOKEN env var', () => {
    const originalGcloud = process.env.GCLOUD_ACCESS_TOKEN;
    const originalFirebase = process.env.FIREBASE_ACCESS_TOKEN;

    try {
      process.env.GCLOUD_ACCESS_TOKEN = 'mock_gcloud_bearer_token_123';
      delete process.env.FIREBASE_ACCESS_TOKEN;

      const token = getAccessToken();
      assert.equal(token, 'mock_gcloud_bearer_token_123');
    } finally {
      if (originalGcloud !== undefined) process.env.GCLOUD_ACCESS_TOKEN = originalGcloud;
      else delete process.env.GCLOUD_ACCESS_TOKEN;
      if (originalFirebase !== undefined) process.env.FIREBASE_ACCESS_TOKEN = originalFirebase;
      else delete process.env.FIREBASE_ACCESS_TOKEN;
    }
  });

  it('3. scripts/publish-rules.js: falls back to FIREBASE_ACCESS_TOKEN if GCLOUD_ACCESS_TOKEN is unset', () => {
    const originalGcloud = process.env.GCLOUD_ACCESS_TOKEN;
    const originalFirebase = process.env.FIREBASE_ACCESS_TOKEN;

    try {
      delete process.env.GCLOUD_ACCESS_TOKEN;
      process.env.FIREBASE_ACCESS_TOKEN = 'mock_firebase_bearer_token_456';

      const token = getAccessToken();
      assert.equal(token, 'mock_firebase_bearer_token_456');
    } finally {
      if (originalGcloud !== undefined) process.env.GCLOUD_ACCESS_TOKEN = originalGcloud;
      else delete process.env.GCLOUD_ACCESS_TOKEN;
      if (originalFirebase !== undefined) process.env.FIREBASE_ACCESS_TOKEN = originalFirebase;
      else delete process.env.FIREBASE_ACCESS_TOKEN;
    }
  });

  it('4. scripts/publish-rules.js: resolves project ID with FIREBASE_PROJECT_ID override and default fallback', () => {
    const originalProj = process.env.FIREBASE_PROJECT_ID;

    try {
      delete process.env.FIREBASE_PROJECT_ID;
      assert.equal(getProjectId(), 'crestflow-14f4b', 'Must default to crestflow-14f4b');

      process.env.FIREBASE_PROJECT_ID = 'crestflow-staging-test';
      assert.equal(getProjectId(), 'crestflow-staging-test', 'Must respect env override');
    } finally {
      if (originalProj !== undefined) process.env.FIREBASE_PROJECT_ID = originalProj;
      else delete process.env.FIREBASE_PROJECT_ID;
    }
  });

  it('5. scripts/publish-rules.js: publishRuleset handles non-existent file cleanly without crashing', async () => {
    // Should skip gracefully without throwing
    await publishRuleset('test-proj', 'test-token', 'non_existent_rules_file.rules', 'cloud.test');
  });

  it('6. AGENTS.md Line Limits: verifies scripts/publish-rules.js and storage.rules are well under 300 lines', () => {
    const scriptLines = fs.readFileSync('scripts/publish-rules.js', 'utf-8').split('\n').length;
    const storageLines = fs.readFileSync('storage.rules', 'utf-8').split('\n').length;

    assert.ok(scriptLines <= 300, `publish-rules.js must be <= 300 lines, got ${scriptLines}`);
    assert.ok(storageLines <= 300, `storage.rules must be <= 300 lines, got ${storageLines}`);
  });
});
