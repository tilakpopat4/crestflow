import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  checkRepoHygiene,
  MAX_TRACKED_FILES,
  REQUIRED_CORE_FILES,
} from '../scripts/check-repo-hygiene.js';

describe('CI/CD Repository Hygiene Guardrail Suite', () => {
  it('1. Live repository passes checkRepoHygiene with tracked files <= 950 and zero forbidden folders', () => {
    const res = checkRepoHygiene();
    assert.equal(res.passed, true, `Repo hygiene failed: ${res.errors.join('; ')}`);
    assert.ok(res.trackedCount <= MAX_TRACKED_FILES, `Expected <= ${MAX_TRACKED_FILES} tracked files, got ${res.trackedCount}`);
  });

  it('2. Flags forbidden non-app tooling and cache paths (graphify-out, .agents, .cursor, .claude, .codex, .github/skills)', () => {
    const mockFiles = [
      ...REQUIRED_CORE_FILES,
      'graphify-out/graph.json',
      '.agents/skills/ui/SKILL.md',
      '.cursor/skills/ui/SKILL.md',
      '.claude/settings.json',
      '.codex/skills/ui/SKILL.md',
      '.github/skills/impeccable/SKILL.md',
    ];
    const res = checkRepoHygiene({ trackedFiles: mockFiles });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.includes('forbidden non-app tracked file(s)')));
  });

  it('3. Fails when tracked file count exceeds MAX_TRACKED_FILES (950)', () => {
    const overflow = [
      ...REQUIRED_CORE_FILES,
      ...Array.from({ length: MAX_TRACKED_FILES }, (_, i) => `src/mock_${i}.ts`),
    ];
    const res = checkRepoHygiene({ trackedFiles: overflow });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => e.includes('exceeds MAX_TRACKED_FILES')));
  });

  it('4. Fails when .gitignore omits required tooling/cache exclusions', () => {
    const tmp = 'tests/mock_hygiene.gitignore';
    try {
      fs.writeFileSync(tmp, 'node_modules/\ndist/\n');
      const res = checkRepoHygiene({
        trackedFiles: [...REQUIRED_CORE_FILES],
        gitignorePath: tmp,
      });
      assert.equal(res.passed, false);
      assert.ok(res.errors.some((e) => e.includes('must exclude graphify-out/')));
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  });

  it('5. CI workflow and AGENTS/mistakes files enforce check:repo and keep script <= 150 lines', () => {
    const ciYaml = fs.readFileSync('.github/workflows/ci-cd.yml', 'utf8');
    const mistakesDoc = fs.readFileSync('RULES/rules/mistakes.md', 'utf8');
    const scriptLines = fs.readFileSync('scripts/check-repo-hygiene.ts', 'utf8').split(/\r?\n/).length;

    assert.ok(ciYaml.includes('npm run check:repo'), '.github/workflows/ci-cd.yml must execute npm run check:repo');
    assert.ok(mistakesDoc.includes('Mistake #1') && mistakesDoc.includes('1,442'), 'mistakes.md must record Mistake #1');
    assert.ok(scriptLines <= 150, `check-repo-hygiene.ts must be <= 150 lines, got ${scriptLines}`);
  });
});
