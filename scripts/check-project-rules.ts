import fs from 'fs';
import path from 'path';
import { checkRepoHygiene } from './check-repo-hygiene.js';

export const REQUIRED_RULE_FILES = [
  'core-rules.md',
  'lessons.md',
  'mistakes.md',
  'project-rules.md',
  'security-rules.md',
];

export const SECRET_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'Private Key', regex: /-----BEGIN .*PRIVATE KEY-----/ },
  { name: 'Razorpay Live Key', regex: /rzp_live_[A-Za-z0-9]{10,}/ },
  { name: 'Stripe Live Secret Key', regex: /sk_live_[A-Za-z0-9]{10,}/ },
  { name: 'Webhook Secret', regex: /whsec_[A-Za-z0-9]{10,}/ },
  { name: 'Google Client Secret', regex: /GOCSPX-[A-Za-z0-9_-]{15,}/ },
];

/**
 * Verifies that required RULES/rules markdown files exist and are non-empty.
 */
export function checkRulesFiles(baseDir = path.join('RULES', 'rules')): { passed: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const file of REQUIRED_RULE_FILES) {
    const fullPath = path.join(baseDir, file);
    if (!fs.existsSync(fullPath)) {
      errors.push(`Missing rule file: ${fullPath}`);
    } else if (fs.statSync(fullPath).size === 0) {
      errors.push(`Rule file is empty: ${fullPath}`);
    }
  }
  return { passed: errors.length === 0, errors };
}

/**
 * Verifies that .gitignore includes .env and .dev.vars patterns.
 */
export function checkGitignore(gitignorePath = '.gitignore'): { passed: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!fs.existsSync(gitignorePath)) {
    return { passed: false, errors: [`${gitignorePath} not found`] };
  }
  const content = fs.readFileSync(gitignorePath, 'utf-8');
  if (!/\.env(\*|\b)/.test(content)) {
    errors.push(`${gitignorePath} is missing .env exclusion`);
  }
  if (!/\.dev\.vars\b/.test(content)) {
    errors.push(`${gitignorePath} is missing .dev.vars exclusion`);
  }
  return { passed: errors.length === 0, errors };
}

/**
 * Recursively collects file paths within target directories.
 */
function getFilesRecursively(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const res = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getFilesRecursively(res));
    } else if (entry.isFile()) {
      files.push(res);
    }
  }
  return files;
}

/**
 * Scans directories for secret patterns.
 */
export function scanSecretLeaks(dirs = ['src', 'worker', 'scripts', 'dist']): {
  passed: boolean;
  violations: { file: string; pattern: string; line: number }[];
} {
  const violations: { file: string; pattern: string; line: number }[] = [];
  for (const dir of dirs) {
    const files = getFilesRecursively(dir);
    for (const file of files) {
      if (file.endsWith('.map') || file.endsWith('check-project-rules.ts')) continue;
      const content = fs.readFileSync(file, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        for (const { name, regex } of SECRET_PATTERNS) {
          if (regex.test(lines[i])) {
            violations.push({ file, pattern: name, line: i + 1 });
          }
        }
      }
    }
  }
  return { passed: violations.length === 0, violations };
}

/**
 * Scans src and worker for unsafe dangerouslySetInnerHTML usage.
 */
export function scanDangerouslySetInnerHTML(dirs = ['src', 'worker']): {
  passed: boolean;
  violations: { file: string; line: number }[];
} {
  const violations: { file: string; line: number }[] = [];
  for (const dir of dirs) {
    const files = getFilesRecursively(dir);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('dangerouslySetInnerHTML') && !line.includes('sanitize') && !line.includes('DOMPurify')) {
          violations.push({ file, line: i + 1 });
        }
      }
    }
  }
  return { passed: violations.length === 0, violations };
}

/**
 * Orchestrates full project rules compliance check.
 */
export function checkAllProjectRules(): { passed: boolean; messages: string[] } {
  const messages: string[] = [];
  let allPassed = true;

  const rulesRes = checkRulesFiles();
  if (rulesRes.passed) messages.push('✅ Rule markdown files verified non-empty');
  else { allPassed = false; messages.push(...rulesRes.errors.map(e => `❌ ${e}`)); }

  const gitignoreRes = checkGitignore();
  if (gitignoreRes.passed) messages.push('✅ .gitignore includes .env and .dev.vars');
  else { allPassed = false; messages.push(...gitignoreRes.errors.map(e => `❌ ${e}`)); }

  const secretRes = scanSecretLeaks();
  if (secretRes.passed) messages.push('✅ No secret leaks found across scanned directories');
  else {
    allPassed = false;
    messages.push(...secretRes.violations.map(v => `❌ Secret leak [${v.pattern}] in ${v.file}:${v.line}`));
  }

  const innerHtmlRes = scanDangerouslySetInnerHTML();
  if (innerHtmlRes.passed) messages.push('✅ No unsafe dangerouslySetInnerHTML found in src/ or worker/');
  else {
    allPassed = false;
    messages.push(...innerHtmlRes.violations.map(v => `❌ Unsafe dangerouslySetInnerHTML in ${v.file}:${v.line}`));
  }

  const repoRes = checkRepoHygiene();
  if (repoRes.passed) messages.push(`✅ Repository hygiene verified (${repoRes.trackedCount} tracked files, zero forbidden tooling/cache bloat)`);
  else {
    allPassed = false;
    messages.push(...repoRes.errors.map(e => `❌ ${e}`));
  }

  return { passed: allPassed, messages };
}

if (process.argv[1] && process.argv[1].endsWith('check-project-rules.ts')) {
  console.log('='.repeat(70));
  console.log('[RULES] Running Project Rules & Security Compliance Check...');
  console.log('='.repeat(70));
  const res = checkAllProjectRules();
  res.messages.forEach(m => console.log(m));
  console.log('='.repeat(70));
  if (!res.passed) {
    console.error('[RULES] FAILED: Project rules compliance checks failed.');
    process.exit(1);
  }
  console.log('[RULES] PASSED: All project rules and security checks passed!');
}
