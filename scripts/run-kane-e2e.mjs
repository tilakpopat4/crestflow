import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

/** Finds an available ephemeral TCP port on 127.0.0.1. */
function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 9222;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

/** Polls the IPv4 CDP endpoint until Chromium accepts DevTools connections. */
async function waitForCdp(endpoint, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${endpoint}/json/version`);
      if (res.ok) return;
    } catch {
      // Retry until Chromium opens the port.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for Chrome CDP at ${endpoint}`);
}

/** Resolves a usable Chrome/Chromium binary without requiring global Chrome. */
function resolveChromePath() {
  if (process.env.KANE_CLI_CHROME_PATH && fs.existsSync(process.env.KANE_CLI_CHROME_PATH)) {
    return process.env.KANE_CLI_CHROME_PATH;
  }
  const pwPath = chromium.executablePath();
  if (pwPath && fs.existsSync(pwPath)) return pwPath;

  const pwRoot = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  if (fs.existsSync(pwRoot)) {
    const dirs = fs.readdirSync(pwRoot).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const dir of dirs) {
      const candidate = path.join(pwRoot, dir, 'chrome-win64', 'chrome.exe');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  if (fs.existsSync(edge)) return edge;
  throw new Error('No Chromium, Chrome, or Edge binary found. Set KANE_CLI_CHROME_PATH.');
}

async function main() {
  const testFile = process.argv[2] || 'tests/e2e/landing_and_auth_smoke_test.md';
  const extraArgs = process.argv.slice(3);
  const chromePath = resolveChromePath();
  const port = await getFreePort();
  const cdpEndpoint = `http://127.0.0.1:${port}`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kane-cdp-'));

  const browserProc = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--remote-debugging-address=127.0.0.1',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    await waitForCdp(cdpEndpoint);
    const args = [
      'testmd',
      'run',
      testFile,
      '--url',
      process.env.KANE_E2E_URL || 'http://127.0.0.1:3000',
      '--cdp-endpoint',
      cdpEndpoint,
      '--headless',
      '--agent',
      '--timeout',
      '300',
      ...extraArgs,
    ];

    const cleanEnv = { ...process.env, KANE_CLI_CHROME_PATH: chromePath };
    cleanEnv.no_proxy = 'localhost,127.0.0.1';
    cleanEnv.NO_PROXY = 'localhost,127.0.0.1';

    const isWin = process.platform === 'win32';
    const cmd = isWin ? process.env.ComSpec || 'cmd.exe' : 'kane-cli';
    const spawnArgs = isWin ? ['/d', '/s', '/c', 'kane-cli', ...args] : args;
    const exitCode = await new Promise((resolve, reject) => {
      const proc = spawn(cmd, spawnArgs, {
        stdio: 'inherit',
        env: cleanEnv,
      });
      proc.on('close', (code) => resolve(code ?? 1));
      proc.on('error', reject);
    });
    process.exitCode = exitCode;
  } finally {
    browserProc.kill();
    await new Promise((r) => setTimeout(r, 300));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore transient Windows file locks on temp Chrome profile cleanup.
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
