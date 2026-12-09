import path from 'node:path';
import { app, BrowserWindow, ipcMain, safeStorage, session, shell } from 'electron';
import { spawn } from 'node:child_process';
import { LicenseManager } from './licenseManager';
import {
  DEFAULT_UPDATE_POLICY,
  fetchAndDownloadSignedUpdate,
  verifyWindowsInstallerSignature,
} from './updater';

const CRESTFLOW_API_URL = process.env.CRESTFLOW_API_URL || 'https://crestflow.space';
const SIGNING_PUBLISHER_NAME = process.env.SIGNING_PUBLISHER_NAME || 'Crestflow';

const ALLOWED_EXTERNAL_ORIGINS = new Set([
  'https://crestflow.space',
  'https://www.crestflow.space',
  'https://accounts.google.com',
  'https://checkout.razorpay.com',
]);

const STRICT_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' https: data:",
  `connect-src 'self' ${CRESTFLOW_API_URL} https://*.googleapis.com https://*.firebaseio.com https://*.cloudfunctions.net`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

let mainWindow: BrowserWindow | null = null;
let licenseManager: LicenseManager;

function buildPaywallHtml(reason: string): string {
  const safeReason = reason.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';" />
<title>Crestflow — License Required</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0B0B0E; color: #F7F7F8; font-family: system-ui, -apple-system, sans-serif; }
  .card { max-width: 440px; width: 90%; background: #131318; border: 1px solid #2A2A33; border-radius: 12px; padding: 28px; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  p { margin: 0 0 18px; color: #A1A1AA; font-size: 14px; line-height: 1.5; }
  input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #2A2A33; background: #1B1B22; color: #F7F7F8; margin-bottom: 12px; }
  .row { display: flex; gap: 10px; }
  button { flex: 1; padding: 10px 14px; border-radius: 8px; border: 0; font-weight: 600; cursor: pointer; }
  .primary { background: #E0002B; color: #F7F7F8; }
  .secondary { background: #1B1B22; color: #F7F7F8; border: 1px solid #2A2A33; }
</style>
</head>
<body>
  <div class="card">
    <h1>Crestflow Desktop License Required</h1>
    <p>${safeReason}</p>
    <input id="tok" type="password" placeholder="Paste license token" />
    <div class="row">
      <button class="primary" onclick="activate()">Activate</button>
      <button class="secondary" onclick="window.crestflowDesktop.openExternalUrl('https://crestflow.space/pricing')">Get License</button>
    </div>
  </div>
  <script>
    async function activate() {
      const val = document.getElementById('tok').value;
      const res = await window.crestflowDesktop.submitLicenseToken(val);
      if (!res.valid) alert(res.reason);
    }
  </script>
</body>
</html>`;
}

function createWindow(licensed: boolean, reason: string): BrowserWindow {
  const isProd = app.isPackaged;
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'Crestflow',
    icon: path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    backgroundColor: '#0B0B0E',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !isProd,
    },
  });

  // Block DevTools shortcuts in production
  if (isProd) {
    win.webContents.on('before-input-event', (event, input) => {
      const key = input.key.toLowerCase();
      if (key === 'f12' || ((input.control || input.meta) && input.shift && (key === 'i' || key === 'j' || key === 'c'))) {
        event.preventDefault();
      }
    });
  }

  // Block navigation and new windows to unknown origins
  win.webContents.on('will-navigate', (event, targetUrl) => {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol === 'file:') return;
      if (ALLOWED_EXTERNAL_ORIGINS.has(parsed.origin)) return;
    } catch {
      // Invalid URL blocked below
    }
    event.preventDefault();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (ALLOWED_EXTERNAL_ORIGINS.has(parsed.origin)) {
        void shell.openExternal(url);
      }
    } catch {
      // Ignore invalid URL
    }
    return { action: 'deny' };
  });

  if (licensed) {
    const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
    void win.loadFile(distIndex);
  } else {
    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildPaywallHtml(reason))}`);
  }

  return win;
}

app.whenReady().then(async () => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [STRICT_CSP],
      },
    });
  });

  licenseManager = new LicenseManager({
    userDataDir: app.getPath('userData'),
    apiBaseUrl: CRESTFLOW_API_URL,
    encrypt: safeStorage.isEncryptionAvailable() ? (s) => safeStorage.encryptString(s) : undefined,
    decrypt: safeStorage.isEncryptionAvailable() ? (b) => safeStorage.decryptString(b) : undefined,
  });

  // Main-process license gate: no app window loads until license check passes
  const check = await licenseManager.verify();
  mainWindow = createWindow(check.valid, check.reason);

  const lockToPaywall = (reason: string) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      void mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildPaywallHtml(reason))}`);
    }
  };
  licenseManager.startRefreshTimer(lockToPaywall);

  ipcMain.handle('crestflow:get-version', () => app.getVersion());
  ipcMain.handle('crestflow:license-status', () => licenseManager.verify());
  ipcMain.handle('crestflow:submit-license', async (_e, token: string) => {
    licenseManager.saveToken(token);
    const res = await licenseManager.verify();
    if (res.valid && mainWindow) {
      const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
      await mainWindow.loadFile(distIndex);
    }
    return res;
  });

  ipcMain.handle('crestflow:open-external', async (_e, url: string) => {
    await licenseManager.requireLicense();
    try {
      const parsed = new URL(url);
      if (!ALLOWED_EXTERNAL_ORIGINS.has(parsed.origin)) return false;
      await shell.openExternal(url);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('crestflow:check-updates', async () => {
    const license = await licenseManager.requireLicense();
    const token = license.token || licenseManager.getStoredToken();
    if (!token) return { updateAvailable: false, error: 'License token required.' };
    try {
      const result = await fetchAndDownloadSignedUpdate({
        apiBaseUrl: CRESTFLOW_API_URL,
        licenseToken: token,
        currentVersion: app.getVersion(),
        downloadDir: path.join(app.getPath('userData'), 'updates'),
      });
      if (!result.updateAvailable || !result.installerPath) {
        return { updateAvailable: false, version: result.version };
      }
      // Verify Authenticode signature & publisher before applying any update
      const sigOk = await verifyWindowsInstallerSignature(result.installerPath, SIGNING_PUBLISHER_NAME);
      if (!sigOk) {
        return { updateAvailable: false, error: 'Update signature verification failed.' };
      }
      if (DEFAULT_UPDATE_POLICY.allowDowngrade === false) {
        const child = spawn(result.installerPath, ['/S'], { detached: true, stdio: 'ignore' });
        child.unref();
      }
      return { updateAvailable: true, version: result.version };
    } catch (err) {
      return { updateAvailable: false, error: err instanceof Error ? err.message : 'Update check failed.' };
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
