import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface ParsedUpdateFeed {
  version: string;
  url: string;
  sha512: string;
}

export interface UpdatePolicyConfig {
  apiBaseUrl: string;
  currentVersion: string;
  expectedPublisher: string;
  allowDowngrade: false;
  disableDifferentialDownload: true;
}

export const DEFAULT_UPDATE_POLICY = {
  allowDowngrade: false as const,
  disableDifferentialDownload: true as const,
};

/**
 * Compares two semver strings (e.g. "1.2.1" vs "1.2.0").
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('-')[0].split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, '').split('-')[0].split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Parses electron-builder latest.yml content safely without executing YAML tags.
 */
export function parseLatestYml(yamlText: string): ParsedUpdateFeed {
  const versionMatch = yamlText.match(/^version:\s*['"]?([^\s'"]+)['"]?/m);
  const urlMatch = yamlText.match(/^\s*-?\s*url:\s*['"]?([^\s'"]+)['"]?/m) || yamlText.match(/^path:\s*['"]?([^\s'"]+)['"]?/m);
  const shaMatch = yamlText.match(/^\s*sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?/m);

  const version = versionMatch?.[1]?.trim() || '';
  const url = urlMatch?.[1]?.trim() || '';
  const sha512 = shaMatch?.[1]?.trim() || '';

  if (!version || !url || !sha512) {
    throw new Error('Invalid update feed: missing version, url, or sha512.');
  }
  return { version, url, sha512 };
}

/**
 * Fetches latest.yml from CRESTFLOW_API_URL with Bearer auth, then downloads the installer
 * from the short-lived R2 presigned URL with ZERO Authorization or custom headers.
 */
export async function fetchAndDownloadSignedUpdate(opts: {
  apiBaseUrl: string;
  licenseToken: string;
  currentVersion: string;
  downloadDir: string;
  fetchImpl?: typeof fetch;
}): Promise<{ updateAvailable: boolean; version: string; installerPath?: string }> {
  const fetchFn = opts.fetchImpl || fetch;
  const apiUrl = new URL('/api/updates/win/latest.yml', opts.apiBaseUrl);
  if (apiUrl.protocol !== 'https:') {
    throw new Error('Update API URL must use HTTPS.');
  }

  // Step 1: Send Bearer license token ONLY to our backend API.
  const feedRes = await fetchFn(apiUrl.toString(), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${opts.licenseToken}`,
      Accept: 'text/yaml, text/plain',
    },
  });
  if (!feedRes.ok) {
    throw new Error(`Update feed request failed (${feedRes.status}).`);
  }

  const feed = parseLatestYml(await feedRes.text());

  // Enforce allowDowngrade: false
  if (compareSemver(feed.version, opts.currentVersion) <= 0) {
    return { updateAvailable: false, version: feed.version };
  }

  const downloadUrl = new URL(feed.url);
  if (downloadUrl.protocol !== 'https:') {
    throw new Error('Presigned installer URL must use HTTPS.');
  }
  if (downloadUrl.origin === apiUrl.origin) {
    throw new Error('Installer download URL must point to signed storage, not the API origin.');
  }

  // Step 2: Download full installer (disableDifferentialDownload: true) with NO auth headers.
  const binRes = await fetchFn(downloadUrl.toString(), {
    method: 'GET',
    headers: {},
    redirect: 'manual',
  });
  if (!binRes.ok) {
    throw new Error(`Installer download failed (${binRes.status}).`);
  }

  const buffer = Buffer.from(await binRes.arrayBuffer());
  const actualSha512 = crypto.createHash('sha512').update(buffer).digest('base64');
  if (actualSha512 !== feed.sha512) {
    throw new Error('Downloaded update failed SHA-512 integrity verification.');
  }

  fs.mkdirSync(opts.downloadDir, { recursive: true });
  const installerPath = path.join(opts.downloadDir, `Crestflow-Setup-${feed.version}-x64.exe`);
  fs.writeFileSync(installerPath, buffer);
  return { updateAvailable: true, version: feed.version, installerPath };
}

/**
 * Verifies Windows Authenticode signature and publisher subject before running an update.
 */
export async function verifyWindowsInstallerSignature(
  installerPath: string,
  expectedPublisher: string,
): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  if (!expectedPublisher.trim()) return false;
  const psScript = `
    $sig = Get-AuthenticodeSignature -FilePath $args[0]
    if ($sig.Status -ne 'Valid') { exit 1 }
    if ($sig.SignerCertificate.Subject -notlike "*$($args[1])*") { exit 2 }
  `;
  try {
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript, installerPath, expectedPublisher]);
    return true;
  } catch {
    return false;
  }
}
