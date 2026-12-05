import fs from 'node:fs';
import path from 'node:path';
import { UTApi } from 'uploadthing/server';

export interface WindowsReleaseRecord {
  version: string;
  tag: string;
  sha512: string;
  size: number;
  releaseDate: string;
  fileKeys: {
    exe: string;
    blockmap: string;
    sha256: string;
    latestYml: string;
  };
}

const KV_INDEX_KEY = 'win:releases:index';
const KV_LATEST_KEY = 'win:latest';
const MAX_KEPT_RELEASES = 3;

function parseLatestManifest(yamlText: string): { version: string; sha512: string; releaseDate: string } {
  const version = yamlText.match(/^version:\s*['"]?([^\s'"]+)['"]?/m)?.[1]?.trim() || '';
  const sha512 = yamlText.match(/^\s*sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?/m)?.[1]?.trim() || '';
  const releaseDate = yamlText.match(/^releaseDate:\s*['"]?([^\s'"]+)['"]?/m)?.[1]?.trim() || new Date().toISOString();
  if (!version || !sha512) {
    throw new Error('Invalid release/latest.yml: missing version or sha512.');
  }
  return { version, sha512, releaseDate };
}

async function kvGetJson<T>(accountId: string, nsId: string, apiToken: string, key: string): Promise<T | null> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${nsId}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${apiToken}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cloudflare KV GET failed (${res.status}).`);
  return (await res.json()) as T;
}

async function kvPutJson(accountId: string, nsId: string, apiToken: string, key: string, value: unknown): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${nsId}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(value),
  });
  if (!res.ok) throw new Error(`Cloudflare KV PUT failed (${res.status}).`);
}

async function main(): Promise<void> {
  const uploadthingToken = (process.env.UPLOADTHING_TOKEN || '').trim();
  const cfToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const cfAccountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const kvNsId = (process.env.RELEASES_KV_NAMESPACE_ID || 'efef5525e6ed4e63a6cfcc33ec45fdea').trim();
  const releaseDir = process.env.RELEASE_DIR || 'release';
  const tag = (process.env.RELEASE_TAG || '').trim();

  if (!uploadthingToken) throw new Error('Missing required secret: UPLOADTHING_TOKEN');
  if (!cfToken || !cfAccountId) throw new Error('Missing required secrets: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID');

  const exePath = path.join(releaseDir, 'Crestflow-Setup-x64.exe');
  const blockmapPath = path.join(releaseDir, 'Crestflow-Setup-x64.exe.blockmap');
  const sha256Path = path.join(releaseDir, 'Crestflow-Setup-x64.exe.sha256');
  const latestYmlPath = path.join(releaseDir, 'latest.yml');

  for (const p of [exePath, blockmapPath, sha256Path, latestYmlPath]) {
    if (!fs.existsSync(p)) throw new Error(`Missing release artifact: ${p}`);
  }

  const latestRaw = fs.readFileSync(latestYmlPath, 'utf8');
  const { version, sha512, releaseDate } = parseLatestManifest(latestRaw);
  const exeSize = fs.statSync(exePath).size;

  const utapi = new UTApi({ token: uploadthingToken });
  const toFile = (filePath: string, name: string, type: string) =>
    new File([fs.readFileSync(filePath)], name, { type });

  const uploadResults = await utapi.uploadFiles(
    [
      toFile(exePath, `Crestflow-Setup-${version}-x64.exe`, 'application/vnd.microsoft.portable-executable'),
      toFile(blockmapPath, `Crestflow-Setup-${version}-x64.exe.blockmap`, 'application/octet-stream'),
      toFile(sha256Path, `Crestflow-Setup-${version}-x64.exe.sha256`, 'text/plain'),
      toFile(latestYmlPath, `latest-${version}.yml`, 'text/yaml'),
    ],
    { acl: 'private' },
  );

  for (const item of uploadResults) {
    if (item.error || !item.data?.key) {
      throw new Error(`UploadThing upload failed: ${item.error?.message || 'missing file key'}`);
    }
  }

  const record: WindowsReleaseRecord = {
    version,
    tag: tag || `v${version}`,
    sha512,
    size: exeSize,
    releaseDate,
    fileKeys: {
      exe: uploadResults[0].data!.key,
      blockmap: uploadResults[1].data!.key,
      sha256: uploadResults[2].data!.key,
      latestYml: uploadResults[3].data!.key,
    },
  };

  // Write metadata to Cloudflare KV only after all UploadThing uploads succeed
  const existing = (await kvGetJson<WindowsReleaseRecord[]>(cfAccountId, kvNsId, cfToken, KV_INDEX_KEY)) || [];
  const filtered = existing.filter((r) => r.version !== record.version);
  const updated = [record, ...filtered];
  const kept = updated.slice(0, MAX_KEPT_RELEASES);
  const evicted = updated.slice(MAX_KEPT_RELEASES);

  await kvPutJson(cfAccountId, kvNsId, cfToken, KV_LATEST_KEY, record);
  await kvPutJson(cfAccountId, kvNsId, cfToken, KV_INDEX_KEY, kept);

  if (evicted.length > 0) {
    const keysToDelete = evicted.flatMap((r) => Object.values(r.fileKeys));
    if (keysToDelete.length > 0) {
      await utapi.deleteFiles(keysToDelete);
      console.log(`[release] Pruned ${evicted.length} older release(s) (${keysToDelete.length} UploadThing files).`);
    }
  }

  console.log(`[release] Published v${record.version} (private ACL) and updated RELEASES_KV.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
