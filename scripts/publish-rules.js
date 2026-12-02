import fs from 'fs';
import { execSync } from 'child_process';

/**
 * Resolves the Google Cloud / Firebase OAuth access token.
 * Checks environment variables first, falling back to gcloud CLI if available.
 *
 * @returns {string} The bearer access token
 */
export function getAccessToken() {
  const envToken = process.env.GCLOUD_ACCESS_TOKEN || process.env.FIREBASE_ACCESS_TOKEN;
  if (envToken && envToken.trim()) {
    return envToken.trim();
  }

  try {
    return execSync('gcloud auth print-access-token', { encoding: 'utf-8' }).trim();
  } catch (err) {
    throw new Error(
      'Failed to obtain access token from gcloud CLI. Set GCLOUD_ACCESS_TOKEN or FIREBASE_ACCESS_TOKEN environment variable, or run "gcloud auth login".'
    );
  }
}

/**
 * Resolves the target Firebase project ID.
 * Defaults to 'crestflow-14f4b' unless overridden via FIREBASE_PROJECT_ID.
 *
 * @returns {string} Target project ID
 */
export function getProjectId() {
  return process.env.FIREBASE_PROJECT_ID?.trim() || 'crestflow-14f4b';
}

/**
 * Publishes a security rules file to a live Firebase release.
 *
 * @param {string} projectId Google Cloud / Firebase project ID
 * @param {string} token OAuth2 access token with Firebase rules permissions
 * @param {string} fileName Local rules file name (e.g. 'firestore.rules', 'storage.rules')
 * @param {string} releaseName Firebase release identifier (e.g. 'cloud.firestore', 'firebase.storage')
 */
export async function publishRuleset(projectId, token, fileName, releaseName) {
  if (!fs.existsSync(fileName)) {
    console.log(`[SKIP] ${fileName} not found, skipping.`);
    return;
  }

  const rulesContent = fs.readFileSync(fileName, 'utf-8');
  console.log(`1. Creating ruleset for ${fileName} via Firebase Rules API...`);

  const createRes = await fetch(`https://firebaserules.googleapis.com/v1/projects/${projectId}/rulesets`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      source: {
        files: [
          {
            name: fileName,
            content: rulesContent
          }
        ]
      }
    })
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create ruleset for ${fileName}: ${createRes.status} ${errText}`);
  }

  const rulesetData = await createRes.json();
  console.log(`Ruleset for ${fileName} created successfully:`, rulesetData.name);

  console.log(`2. Releasing ruleset to live ${releaseName} release...`);
  const releaseRes = await fetch(`https://firebaserules.googleapis.com/v1/projects/${projectId}/releases/${releaseName}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      release: {
        name: `projects/${projectId}/releases/${releaseName}`,
        rulesetName: rulesetData.name
      }
    })
  });

  if (!releaseRes.ok) {
    const errText = await releaseRes.text();
    throw new Error(`Failed to release ruleset for ${releaseName}: ${releaseRes.status} ${errText}`);
  }

  const releaseData = await releaseRes.json();
  console.log(`Release ${releaseName} updated successfully!`);
  console.log(JSON.stringify(releaseData, null, 2));
}

/**
 * Main deployment orchestrator for Firestore and Storage security rules.
 */
export async function publishRules() {
  const projectId = getProjectId();
  console.log('='.repeat(70));
  console.log(`[PUBLISH] Publishing rules to project ${projectId}`);
  console.log('='.repeat(70));

  const token = getAccessToken();

  // 1. Publish Firestore rules
  if (fs.existsSync('firestore.rules')) {
    console.log('[FIRESTORE] Deploying cloud.firestore rules...');
    await publishRuleset(projectId, token, 'firestore.rules', 'cloud.firestore');
  }

  // 2. Publish Storage rules if exists
  if (fs.existsSync('storage.rules')) {
    console.log('[STORAGE] Deploying firebase.storage rules...');
    await publishRuleset(projectId, token, 'storage.rules', 'firebase.storage');
  }

  console.log('='.repeat(70));
  console.log('[PUBLISH] All rules published successfully!');
  console.log('='.repeat(70));
}

if (process.argv[1] && process.argv[1].endsWith('publish-rules.js')) {
  publishRules().catch(console.error);
}
