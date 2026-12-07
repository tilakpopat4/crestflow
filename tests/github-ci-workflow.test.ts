import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

interface WorkflowStep {
  name?: string;
  uses?: string;
  run?: string;
  with?: Record<string, string>;
  env?: Record<string, string>;
}

interface WorkflowJob {
  name?: string;
  needs?: string;
  if?: string;
  'runs-on'?: string;
  steps: WorkflowStep[];
}

interface ParsedWorkflow {
  topLevelKeys: Set<string>;
  onTriggers: Record<string, string[]>;
  jobs: Record<string, WorkflowJob>;
}

const WORKFLOW_PATH = path.join(process.cwd(), '.github/workflows/ci-cd.yml');
const TEST_PATH = path.join(process.cwd(), 'tests/github-ci-workflow.test.ts');

/**
 * Strips matching surrounding single or double quotes from a YAML scalar.
 */
function stripMatchingQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Validates basic YAML structural rules (no tabs, consistent indentation,
 * valid key-value/sequence syntax) and extracts workflow triggers, jobs, and steps.
 */
function parseAndValidateWorkflowYaml(raw: string): ParsedWorkflow {
  const lines = raw.split(/\r?\n/);
  const topLevelKeys = new Set<string>();
  const onTriggers: Record<string, string[]> = {};
  const jobs: Record<string, WorkflowJob> = {};

  let section: 'root' | 'on' | 'jobs' | 'other' = 'root';
  let currentTrigger = '';
  let inBranches = false;
  let currentJob = '';
  let inSteps = false;
  let currentStep: WorkflowStep | null = null;
  let stepSubMap: 'with' | 'env' | null = null;
  let blockScalarIndent: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    if (line.trim() === '' || line.trimStart().startsWith('#')) {
      continue;
    }

    assert.ok(!/^\t/.test(line), `Line ${lineNum} uses tab indentation, which is invalid YAML`);
    const indent = line.search(/\S/);
    const trimmed = line.trim();

    if (blockScalarIndent !== null) {
      if (indent >= blockScalarIndent) {
        if (currentStep && currentStep.run !== undefined) {
          currentStep.run += `${trimmed}\n`;
        }
        continue;
      }
      blockScalarIndent = null;
    }

    if (indent === 0) {
      const match = trimmed.match(/^([a-zA-Z0-9_-]+):(?:\s*(.*))?$/);
      assert.ok(match, `Line ${lineNum} is not a valid top-level YAML key: "${trimmed}"`);
      const key = match[1];
      topLevelKeys.add(key);
      inBranches = false;
      inSteps = false;
      currentStep = null;
      stepSubMap = null;
      section = key === 'on' ? 'on' : key === 'jobs' ? 'jobs' : 'other';
      continue;
    }

    if (section === 'on') {
      if (indent === 2 && trimmed.endsWith(':')) {
        currentTrigger = trimmed.slice(0, -1);
        onTriggers[currentTrigger] = [];
        inBranches = false;
      } else if (indent === 4 && trimmed === 'branches:') {
        inBranches = true;
      } else if (indent === 6 && inBranches && trimmed.startsWith('- ')) {
        onTriggers[currentTrigger].push(trimmed.slice(2).trim());
      }
      continue;
    }

    if (section === 'jobs') {
      if (indent === 2 && trimmed.endsWith(':')) {
        currentJob = trimmed.slice(0, -1);
        jobs[currentJob] = { steps: [] };
        inSteps = false;
        currentStep = null;
        stepSubMap = null;
      } else if (indent === 4 && currentJob) {
        const kv = trimmed.match(/^([a-zA-Z0-9_-]+):(?:\s*(.*))?$/);
        assert.ok(kv, `Line ${lineNum} has invalid job property: "${trimmed}"`);
        const [, key, val = ''] = kv;
        if (key === 'steps') {
          inSteps = true;
        } else if (key === 'name' || key === 'needs' || key === 'if' || key === 'runs-on') {
          jobs[currentJob][key] = stripMatchingQuotes(val);
        }
      } else if (indent === 6 && inSteps && trimmed.startsWith('- ')) {
        currentStep = {};
        stepSubMap = null;
        jobs[currentJob].steps.push(currentStep);
        const rest = trimmed.slice(2).trim();
        const kv = rest.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
        assert.ok(kv, `Line ${lineNum} has invalid step entry: "${trimmed}"`);
        assignStepField(currentStep, kv[1], kv[2]);
      } else if (indent === 8 && inSteps && currentStep) {
        const kv = trimmed.match(/^([a-zA-Z0-9_-]+):(?:\s*(.*))?$/);
        assert.ok(kv, `Line ${lineNum} has invalid step property: "${trimmed}"`);
        const [, key, val = ''] = kv;
        if (key === 'with' || key === 'env') {
          stepSubMap = key;
          currentStep[key] = currentStep[key] ?? {};
        } else {
          stepSubMap = null;
          if (val === '|' || val === '>') {
            currentStep.run = '';
            blockScalarIndent = 10;
          } else {
            assignStepField(currentStep, key, val);
          }
        }
      } else if (indent === 10 && inSteps && currentStep && stepSubMap) {
        const kv = trimmed.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
        assert.ok(kv, `Line ${lineNum} has invalid ${stepSubMap} entry: "${trimmed}"`);
        currentStep[stepSubMap]![kv[1]] = stripMatchingQuotes(kv[2]);
      }
    }
  }

  return { topLevelKeys, onTriggers, jobs };
}

/**
 * Assigns a parsed scalar field onto a workflow step object.
 */
function assignStepField(step: WorkflowStep, key: string, rawVal: string): void {
  const val = stripMatchingQuotes(rawVal);
  if (key === 'name' || key === 'uses' || key === 'run') {
    step[key] = val;
  }
}

describe('GitHub Actions CI/CD Workflow Verification', () => {
  test('1. .github/workflows/ci-cd.yml exists and has valid YAML structure', () => {
    assert.ok(fs.existsSync(WORKFLOW_PATH), '.github/workflows/ci-cd.yml must exist');
    const content = fs.readFileSync(WORKFLOW_PATH, 'utf-8');
    const parsed = parseAndValidateWorkflowYaml(content);

    assert.ok(parsed.topLevelKeys.has('name'), 'Workflow must define name');
    assert.ok(parsed.topLevelKeys.has('on'), 'Workflow must define on triggers');
    assert.ok(parsed.topLevelKeys.has('jobs'), 'Workflow must define jobs');
    assert.ok(Object.keys(parsed.jobs).length >= 2, 'Workflow must define ci and deploy jobs');
  });

  test('2. Triggers on push and pull_request to main and MASTER', () => {
    const parsed = parseAndValidateWorkflowYaml(fs.readFileSync(WORKFLOW_PATH, 'utf-8'));
    assert.deepEqual(parsed.onTriggers.push, ['main', 'MASTER'], 'Must trigger on push to main and MASTER');
    assert.deepEqual(parsed.onTriggers.pull_request, ['main', 'MASTER'], 'Must trigger on pull_request to main and MASTER');
  });

  test('3. CI job runs lint, test, and build on Node 22', () => {
    const parsed = parseAndValidateWorkflowYaml(fs.readFileSync(WORKFLOW_PATH, 'utf-8'));
    const ciJob = parsed.jobs.ci;
    assert.ok(ciJob, 'Workflow must define a ci job');

    const nodeSetup = ciJob.steps.find((s) => s.uses?.startsWith('actions/setup-node@'));
    assert.ok(nodeSetup, 'CI job must use actions/setup-node');
    assert.equal(nodeSetup.with?.['node-version'], '22', 'CI job must run on Node 22');

    const runCommands = ciJob.steps.map((s) => s.run ?? '');
    assert.ok(runCommands.some((cmd) => cmd.includes('npm run lint')), 'Must run npm run lint');
    assert.ok(runCommands.some((cmd) => cmd.includes('npm test')), 'Must run npm test');
    const buildIdx = runCommands.findIndex((cmd) => cmd.includes('npm run build'));
    const rulesIdx = runCommands.findIndex((cmd) => cmd.includes('npm run check:rules'));
    assert.ok(buildIdx !== -1, 'Must run npm run build');
    assert.ok(rulesIdx !== -1, 'Must run npm run check:rules');
    assert.ok(rulesIdx > buildIdx, 'Must run npm run check:rules after npm run build');
  });

  test('4. Deploy job runs only on push to main and deploys Cloudflare Workers and Firebase rules', () => {
    const parsed = parseAndValidateWorkflowYaml(fs.readFileSync(WORKFLOW_PATH, 'utf-8'));
    const deployJob = parsed.jobs.deploy;
    assert.ok(deployJob, 'Workflow must define a deploy job');
    assert.equal(deployJob.needs, 'ci', 'Deploy job must depend on ci job');
    assert.ok(
      deployJob.if?.includes("github.event_name == 'push'") &&
        deployJob.if?.includes("github.ref == 'refs/heads/main'"),
      'Deploy job must run only on push to main (not PR)'
    );

    const wranglerStep = deployJob.steps.find((s) => (s.run ?? '').includes('npx wrangler deploy'));
    assert.ok(wranglerStep, 'Deploy job must include npx wrangler deploy step');
    assert.ok(
      wranglerStep.env?.CLOUDFLARE_API_TOKEN?.includes('secrets.CLOUDFLARE_API_TOKEN'),
      'Wrangler step must reference CLOUDFLARE_API_TOKEN secret'
    );
    assert.ok(
      wranglerStep.env?.CLOUDFLARE_ACCOUNT_ID?.includes('secrets.CLOUDFLARE_ACCOUNT_ID'),
      'Wrangler step must reference CLOUDFLARE_ACCOUNT_ID secret'
    );
    assert.ok(
      wranglerStep.run?.includes('::notice::'),
      'Wrangler step must emit a notice and skip gracefully when secrets are missing'
    );

    const firebaseStep = deployJob.steps.find((s) =>
      (s.run ?? '').includes('firebase-tools deploy') &&
      (s.run ?? '').includes('firestore:rules') &&
      (s.run ?? '').includes('storage')
    );
    assert.ok(firebaseStep, 'Deploy job must include Firebase rules deploy step for firestore and storage');
    assert.ok(
      firebaseStep.run?.includes('::notice::'),
      'Firebase rules step must emit a notice and skip gracefully when secrets are missing'
    );
  });

  test('5. AGENTS.md line count compliance (<= 300 lines)', () => {
    for (const filePath of [WORKFLOW_PATH, TEST_PATH]) {
      const lineCount = fs.readFileSync(filePath, 'utf-8').split(/\r?\n/).length;
      assert.ok(lineCount <= 300, `${filePath} has ${lineCount} lines, exceeding 300-line limit`);
    }
  });
});
