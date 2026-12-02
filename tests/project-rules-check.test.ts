import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import {
  checkRulesFiles,
  checkGitignore,
  scanSecretLeaks,
  scanDangerouslySetInnerHTML,
  checkAllProjectRules,
  SECRET_PATTERNS,
} from '../scripts/check-project-rules.js';

describe('Project Rules & Security Verification Suite', () => {
  it('1. checkRulesFiles: passes on actual RULES/rules and fails on missing directory', () => {
    const valid = checkRulesFiles();
    assert.equal(valid.passed, true, 'RULES/rules files must all exist and be non-empty');
    assert.equal(valid.errors.length, 0);

    const invalid = checkRulesFiles('non_existent_rules_dir');
    assert.equal(invalid.passed, false);
    assert.ok(invalid.errors.length > 0);
  });

  it('2. checkGitignore: passes on actual .gitignore and flags missing patterns', () => {
    const valid = checkGitignore('.gitignore');
    assert.equal(valid.passed, true, '.gitignore must include .env and .dev.vars');

    const tmpPath = path.join('tests', 'mock_temp.gitignore');
    try {
      fs.writeFileSync(tmpPath, 'node_modules/\ndist/\n');
      const missing = checkGitignore(tmpPath);
      assert.equal(missing.passed, false);
      assert.equal(missing.errors.length, 2);
    } finally {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
  });

  it('3. scanSecretLeaks: returns passed true on project codebase and detects test secrets', () => {
    const cleanScan = scanSecretLeaks(['src', 'worker', 'scripts']);
    assert.equal(cleanScan.passed, true, 'No secret leaks allowed in src, worker, scripts');
    assert.equal(cleanScan.violations.length, 0);

    const testCases = [
      { pattern: 'rzp_live_1234567890abc', name: 'Razorpay Live Key' },
      { pattern: 'sk_live_1234567890abc', name: 'Stripe Live Secret Key' },
      { pattern: 'whsec_1234567890abc', name: 'Webhook Secret' },
      { pattern: 'GOCSPX-1234567890abcdef', name: 'Google Client Secret' },
    ];
    for (const { pattern, name } of testCases) {
      const match = SECRET_PATTERNS.find(p => p.name === name);
      assert.ok(match?.regex.test(pattern), `Pattern for ${name} must match ${pattern}`);
    }
  });

  it('4. scanDangerouslySetInnerHTML: passes on src and worker', () => {
    const htmlScan = scanDangerouslySetInnerHTML(['src', 'worker']);
    assert.equal(htmlScan.passed, true, 'No unsafe dangerouslySetInnerHTML permitted');
  });

  it('5. checkAllProjectRules: passes full workspace compliance check', () => {
    const all = checkAllProjectRules();
    assert.equal(all.passed, true, 'Overall project rules checks must pass');
    assert.ok(all.messages.some(m => m.includes('Rule markdown files verified')));
    assert.ok(all.messages.some(m => m.includes('.gitignore includes .env and .dev.vars')));
  });

  it('6. AGENTS.md Limits: check-project-rules.ts <= 200 lines and test <= 150 lines', () => {
    const scriptLines = fs.readFileSync('scripts/check-project-rules.ts', 'utf-8').split('\n').length;
    const testLines = fs.readFileSync('tests/project-rules-check.test.ts', 'utf-8').split('\n').length;
    assert.ok(scriptLines <= 200, `scripts/check-project-rules.ts must be <= 200 lines, got ${scriptLines}`);
    assert.ok(testLines <= 150, `tests/project-rules-check.test.ts must be <= 150 lines, got ${testLines}`);
  });
});
