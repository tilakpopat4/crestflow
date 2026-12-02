import { describe, it } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  createCicdServer,
  verifyBearerToken,
  verifyGitHubSignature,
} from '../scripts/cicd-server.ts';
import { PipelineRunner, type CommandExecutor } from '../scripts/cicd-runner.ts';

function signPayload(body: string, secret: string): string {
  return `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
}

async function withTestServer(
  options: {
    webhookSecret?: string;
    adminToken?: string;
    branch?: string;
    enableDeploy?: boolean;
    executor?: CommandExecutor;
  },
  fn: (baseUrl: string, runner: PipelineRunner) => Promise<void>
): Promise<void> {
  const { server, runner } = createCicdServer({
    port: 0,
    webhookSecret: options.webhookSecret,
    adminToken: options.adminToken,
    branch: options.branch ?? 'main',
    enableDeploy: options.enableDeploy ?? false,
    cwd: process.cwd(),
    executor: options.executor,
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`, runner);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

describe('CI/CD Signature & Token Verification', () => {
  it('validates GitHub X-Hub-Signature-256 with timingSafeEqual', () => {
    const secret = 'super-secret-key';
    const body = JSON.stringify({ ref: 'refs/heads/main' });
    const validSig = signPayload(body, secret);

    assert.strictEqual(verifyGitHubSignature(body, validSig, secret), true);
    assert.strictEqual(verifyGitHubSignature(body, 'sha256=deadbeef', secret), false);
    assert.strictEqual(verifyGitHubSignature(body, undefined, secret), false);
    assert.strictEqual(verifyGitHubSignature(body, validSig, ''), false);
  });

  it('validates Bearer admin tokens', () => {
    assert.strictEqual(verifyBearerToken('Bearer tok-123', 'tok-123'), true);
    assert.strictEqual(verifyBearerToken('Bearer wrong', 'tok-123'), false);
    assert.strictEqual(verifyBearerToken('Basic tok-123', 'tok-123'), false);
    assert.strictEqual(verifyBearerToken('Bearer tok-123', undefined), false);
  });
});

describe('CI/CD HTTP Endpoints', () => {
  it('GET /health and GET /status return expected JSON state', async () => {
    const executed: string[] = [];
    await withTestServer(
      {
        executor: async (cmd) => {
          executed.push(cmd);
          return { stdout: 'ok', stderr: '' };
        },
      },
      async (baseUrl) => {
        const healthRes = await fetch(`${baseUrl}/health`);
        assert.strictEqual(healthRes.status, 200);
        const health = (await healthRes.json()) as Record<string, unknown>;
        assert.strictEqual(health.ok, true);
        assert.strictEqual(health.running, false);
        assert.strictEqual(health.lastRun, null);

        const statusRes = await fetch(`${baseUrl}/status`);
        assert.strictEqual(statusRes.status, 200);
        const status = (await statusRes.json()) as Record<string, unknown>;
        assert.strictEqual(status.running, false);
        assert.strictEqual(status.queueLength, 0);
        assert.deepStrictEqual(status.history, []);
        assert.strictEqual(executed.length, 0);
      }
    );
  });

  it('POST /webhook rejects missing or invalid signatures with 401', async () => {
    const executed: string[] = [];
    await withTestServer(
      {
        webhookSecret: 'webhook-secret',
        executor: async (cmd) => {
          executed.push(cmd);
          return { stdout: '', stderr: '' };
        },
      },
      async (baseUrl) => {
        const body = JSON.stringify({ ref: 'refs/heads/main' });

        const missingRes = await fetch(`${baseUrl}/webhook`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        });
        assert.strictEqual(missingRes.status, 401);

        const badRes = await fetch(`${baseUrl}/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Hub-Signature-256': signPayload(body, 'wrong-secret'),
          },
          body,
        });
        assert.strictEqual(badRes.status, 401);
        assert.strictEqual(executed.length, 0);
      }
    );
  });

  it('POST /webhook ignores non-main branch pushes and runs main pushes', async () => {
    const executed: string[] = [];
    const secret = 'webhook-secret';
    await withTestServer(
      {
        webhookSecret: secret,
        branch: 'main',
        executor: async (cmd) => {
          executed.push(cmd);
          return { stdout: 'done', stderr: '' };
        },
      },
      async (baseUrl, runner) => {
        const featureBody = JSON.stringify({ ref: 'refs/heads/feature/test' });
        const ignoreRes = await fetch(`${baseUrl}/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Hub-Signature-256': signPayload(featureBody, secret),
          },
          body: featureBody,
        });
        assert.strictEqual(ignoreRes.status, 200);
        const ignoreJson = (await ignoreRes.json()) as Record<string, unknown>;
        assert.strictEqual(ignoreJson.ignored, true);
        assert.strictEqual(executed.length, 0);

        const mainBody = JSON.stringify({ ref: 'refs/heads/main' });
        const runRes = await fetch(`${baseUrl}/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Hub-Signature-256': signPayload(mainBody, secret),
          },
          body: mainBody,
        });
        assert.strictEqual(runRes.status, 202);

        await new Promise((r) => setTimeout(r, 30));
        const status = runner.getStatus();
        assert.strictEqual(status.lastRun?.status, 'succeeded');
        assert.deepStrictEqual(executed, [
          'git pull origin main',
          'npm run lint',
          'npm test',
          'npm run build',
          'npm run check:rules',
        ]);
      }
    );
  });

  it('POST /trigger enforces Bearer token and enqueues manual run', async () => {
    const executed: string[] = [];
    await withTestServer(
      {
        adminToken: 'admin-secret',
        executor: async (cmd) => {
          executed.push(cmd);
          return { stdout: '', stderr: '' };
        },
      },
      async (baseUrl, runner) => {
        const unauthRes = await fetch(`${baseUrl}/trigger`, { method: 'POST' });
        assert.strictEqual(unauthRes.status, 401);

        const okRes = await fetch(`${baseUrl}/trigger`, {
          method: 'POST',
          headers: { Authorization: 'Bearer admin-secret' },
        });
        assert.strictEqual(okRes.status, 202);

        await new Promise((r) => setTimeout(r, 30));
        assert.strictEqual(runner.getStatus().lastRun?.trigger, 'manual');
        assert.strictEqual(executed.length, 5);
      }
    );
  });
});

describe('PipelineRunner Sequential Execution & Deploy Steps', () => {
  it('runs deploy steps when enableDeploy is true and prevents overlapping runs', async () => {
    let activeCount = 0;
    let maxConcurrent = 0;
    const commands: string[] = [];

    const runner = new PipelineRunner({
      branch: 'main',
      enableDeploy: true,
      cwd: process.cwd(),
      executor: async (cmd) => {
        activeCount += 1;
        maxConcurrent = Math.max(maxConcurrent, activeCount);
        commands.push(cmd);
        await new Promise((r) => setTimeout(r, 5));
        activeCount -= 1;
        return { stdout: `ran ${cmd}`, stderr: '' };
      },
    });

    const first = runner.enqueue('webhook');
    const second = runner.enqueue('manual');
    const [run1, run2] = await Promise.all([first.completion, second.completion]);

    assert.strictEqual(maxConcurrent, 1);
    assert.strictEqual(run1.status, 'succeeded');
    assert.strictEqual(run2.status, 'succeeded');
    assert.strictEqual(commands.length, 14);
    assert.deepStrictEqual(commands.slice(0, 7), [
      'git pull origin main',
      'npm run lint',
      'npm test',
      'npm run build',
      'npm run check:rules',
      'npx wrangler deploy',
      'npx firebase-tools deploy --only firestore:rules,storage',
    ]);
  });

  it('stops on first failing step and records failure logs', async () => {
    const commands: string[] = [];
    const runner = new PipelineRunner({
      branch: 'main',
      enableDeploy: false,
      cwd: process.cwd(),
      executor: async (cmd) => {
        commands.push(cmd);
        if (cmd === 'npm test') {
          throw new Error('Test suite failed');
        }
        return { stdout: 'ok', stderr: '' };
      },
    });

    const { completion } = runner.enqueue('manual');
    const result = await completion;

    assert.strictEqual(result.status, 'failed');
    assert.match(result.error ?? '', /Step "test" failed/);
    assert.deepStrictEqual(commands, ['git pull origin main', 'npm run lint', 'npm test']);
    assert.strictEqual(runner.getStatus().history.length, 1);
  });
});
