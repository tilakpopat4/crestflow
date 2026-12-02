import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PipelineRunner, type CommandExecutor } from './cicd-runner.ts';

export interface CicdServerConfig {
  port: number;
  webhookSecret?: string;
  adminToken?: string;
  branch: string;
  enableDeploy: boolean;
  cwd: string;
  executor?: CommandExecutor;
}

const MAX_BODY_BYTES = 1024 * 1024;

/**
 * Loads CI/CD server configuration from environment variables with defaults.
 */
export function loadConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env
): CicdServerConfig {
  const parsedPort = Number.parseInt(env.CICD_PORT ?? '4100', 10);
  return {
    port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 4100,
    webhookSecret: env.CICD_WEBHOOK_SECRET || undefined,
    adminToken: env.CICD_ADMIN_TOKEN || undefined,
    branch: env.CICD_BRANCH || 'main',
    enableDeploy: env.CICD_ENABLE_DEPLOY === 'true',
    cwd: process.cwd(),
  };
}

/**
 * Verifies a GitHub X-Hub-Signature-256 header against the raw request body.
 */
export function verifyGitHubSignature(
  payload: Buffer | string,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) {
    return false;
  }

  const expected = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex')}`;

  const actualBuf = Buffer.from(signatureHeader, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Verifies an Authorization: Bearer <token> header using constant-time comparison.
 */
export function verifyBearerToken(
  authHeader: string | undefined,
  expectedToken: string | undefined
): boolean {
  if (!authHeader || !expectedToken) {
    return false;
  }

  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) {
    return false;
  }

  const providedBuf = Buffer.from(authHeader.slice(prefix.length), 'utf8');
  const expectedBuf = Buffer.from(expectedToken, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Reads the full request body into a Buffer up to MAX_BODY_BYTES.
 */
function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * Sends a JSON HTTP response with the given status code.
 */
function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

/**
 * Handles POST /webhook requests from GitHub.
 */
async function handleWebhook(
  req: IncomingMessage,
  res: ServerResponse,
  config: CicdServerConfig,
  runner: PipelineRunner
): Promise<void> {
  let rawBody: Buffer;
  try {
    rawBody = await readRawBody(req);
  } catch {
    sendJson(res, 413, { error: 'Payload too large' });
    return;
  }

  if (config.webhookSecret) {
    const sigHeader = req.headers['x-hub-signature-256'];
    const signature = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
    if (!verifyGitHubSignature(rawBody, signature, config.webhookSecret)) {
      sendJson(res, 401, { error: 'Invalid or missing webhook signature' });
      return;
    }
  }

  let payload: Record<string, unknown>;
  try {
    const text = rawBody.toString('utf8').trim();
    payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON payload' });
    return;
  }

  const eventHeader = req.headers['x-github-event'];
  const event = Array.isArray(eventHeader) ? eventHeader[0] : eventHeader;
  if (event === 'ping') {
    sendJson(res, 200, { ok: true, ignored: true, reason: 'ping' });
    return;
  }

  const expectedRef = `refs/heads/${config.branch}`;
  if (payload.ref !== expectedRef) {
    sendJson(res, 200, {
      ok: true,
      ignored: true,
      reason: `Ignored branch ref: ${String(payload.ref ?? 'none')}`,
    });
    return;
  }

  const { run } = runner.enqueue('webhook', config.branch);
  sendJson(res, 202, { ok: true, queued: true, runId: run.id, branch: run.branch });
}

/**
 * Creates the CI/CD HTTP server and its associated sequential PipelineRunner.
 */
export function createCicdServer(config: CicdServerConfig): {
  server: http.Server;
  runner: PipelineRunner;
} {
  const runner = new PipelineRunner({
    branch: config.branch,
    enableDeploy: config.enableDeploy,
    cwd: config.cwd,
    executor: config.executor,
  });

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;

    if (method === 'GET' && pathname === '/health') {
      const status = runner.getStatus();
      sendJson(res, 200, {
        ok: true,
        running: status.running,
        lastRun: status.lastRun,
      });
      return;
    }

    if (method === 'GET' && pathname === '/status') {
      sendJson(res, 200, runner.getStatus());
      return;
    }

    if (method === 'POST' && pathname === '/webhook') {
      await handleWebhook(req, res, config, runner);
      return;
    }

    if (method === 'POST' && pathname === '/trigger') {
      if (!verifyBearerToken(req.headers.authorization, config.adminToken)) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return;
      }
      const { run } = runner.enqueue('manual', config.branch);
      sendJson(res, 202, { ok: true, queued: true, runId: run.id, branch: run.branch });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });

  return { server, runner };
}

const isMainEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainEntry) {
  const config = loadConfigFromEnv();
  const { server } = createCicdServer(config);
  server.listen(config.port, () => {
    console.log(`[cicd-server] Listening on port ${config.port} (branch=${config.branch}, deploy=${config.enableDeploy})`);
  });
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
