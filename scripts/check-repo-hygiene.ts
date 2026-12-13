import { execSync } from 'node:child_process';
import fs from 'node:fs';

export const MAX_TRACKED_FILES = 950;

export const FORBIDDEN_TRACKED_PREFIXES = [
  'graphify-out/',
  '.agents/',
  '.cursor/',
  '.claude/',
  '.codex/',
  '.agent/',
  '.github/agents/',
  '.github/hooks/',
  '.github/skills/',
  '.testmuai/',
  '.impeccable',
  'tests/e2e/output-',
] as const;

export const REQUIRED_GITIGNORE_ENTRIES = [
  'graphify-out/',
  '.agents/',
  '.cursor/',
  '.claude/',
  '.codex/',
  '.agent/',
  '.github/agents/',
  '.github/hooks/',
  '.github/skills/',
  '.testmuai/',
] as const;

export const REQUIRED_CORE_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'src/main.tsx',
  'src/index.css',
] as const;

export interface RepoHygieneResult {
  passed: boolean;
  trackedCount: number;
  errors: string[];
}

export function getTrackedFiles(): string[] {
  const out = execSync('git ls-files', { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  return out
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Verifies repository hygiene: no forbidden non-app tooling/cache folders tracked,
 * tracked file count <= MAX_TRACKED_FILES (950), core entry files tracked, and
 * .gitignore rules present so future commits cannot accidentally stage bloat.
 */
export function checkRepoHygiene(options?: {
  trackedFiles?: string[];
  gitignorePath?: string;
}): RepoHygieneResult {
  const errors: string[] = [];
  const files = options?.trackedFiles ?? getTrackedFiles();
  const gitignorePath = options?.gitignorePath ?? '.gitignore';

  const forbiddenHits = files.filter((file) =>
    FORBIDDEN_TRACKED_PREFIXES.some((prefix) => file === prefix || file.startsWith(prefix)),
  );
  if (forbiddenHits.length > 0) {
    const sample = forbiddenHits.slice(0, 8).join(', ');
    errors.push(
      `Found ${forbiddenHits.length} forbidden non-app tracked file(s): ${sample}${forbiddenHits.length > 8 ? ' ...' : ''}`,
    );
  }

  if (files.length > MAX_TRACKED_FILES) {
    errors.push(
      `Tracked file count (${files.length}) exceeds MAX_TRACKED_FILES (${MAX_TRACKED_FILES}) — keep repo under 1,000 files.`,
    );
  }

  const fileSet = new Set(files);
  for (const coreFile of REQUIRED_CORE_FILES) {
    if (!fileSet.has(coreFile)) {
      errors.push(`Core application file is not tracked in git: ${coreFile}`);
    }
  }

  if (!fs.existsSync(gitignorePath)) {
    errors.push(`${gitignorePath} not found`);
  } else {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    for (const pattern of REQUIRED_GITIGNORE_ENTRIES) {
      if (!gitignore.includes(pattern)) {
        errors.push(`${gitignorePath} must exclude ${pattern}`);
      }
    }
  }

  return { passed: errors.length === 0, trackedCount: files.length, errors };
}

if (process.argv[1] && process.argv[1].endsWith('check-repo-hygiene.ts')) {
  const res = checkRepoHygiene();
  console.log(`[REPO-HYGIENE] Tracked files: ${res.trackedCount} / ${MAX_TRACKED_FILES}`);
  if (!res.passed) {
    for (const err of res.errors) {
      console.error(`❌ ${err}`);
    }
    process.exit(1);
  }
  console.log('✅ Repository hygiene check passed (no tooling/cache bloat, core files intact).');
}
