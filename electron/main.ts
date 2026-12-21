import path from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeTheme,
  safeStorage,
  session,
  shell,
  Tray,
} from 'electron';
import { spawn } from 'node:child_process';
import { buildOfflineHtml, buildSplashHtml } from './desktopChrome';
import { LicenseManager } from './licenseManager';
import {
  DEFAULT_UPDATE_POLICY,
  fetchAndDownloadSignedUpdate,
  verifyWindowsInstallerSignature,
} from './updater';

const CRESTFLOW_API_URL = process.env.CRESTFLOW_API_URL || 'https://crestflow.space';
const CRESTFLOW_DESKTOP_URL = process.env.CRESTFLOW_DESKTOP_URL || `${CRESTFLOW_API_URL}/dashboard`;
const SIGNING_PUBLISHER_NAME = process.env.SIGNING_PUBLISHER_NAME || 'Crestflow';
const DESKTOP_PARTITION = 'persist:crestflow';
const MIN_SPLASH_MS = 4500;
const TITLEBAR_HEIGHT = 36;

const ALLOWED_EXACT_ORIGINS = new Set([
  'https://crestflow.space',
  'https://www.crestflow.space',
  'https://admin.crestflow.space',
  'https://crestflow-14f4b.firebaseapp.com',
  'https://accounts.google.com',
  'https://checkout.razorpay.com',
  'https://api.razorpay.com',
]);

const ALLOWED_HOST_SUFFIXES = [
  '.crestflow.space',
  '.google.com',
  '.googleapis.com',
  '.gstatic.com',
  '.youtube.com',
  '.firebaseapp.com',
  '.razorpay.com',
];

const LOCAL_STRICT_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let licenseManager: LicenseManager;
let splashShownAt = 0;
let mainReadyToShow = false;
let revealScheduled = false;

function isAllowedNavigationUrl(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol === 'file:' || parsed.protocol === 'data:' || parsed.protocol === 'about:') {
      return true;
    }
    if (parsed.protocol !== 'https:') return false;
    if (ALLOWED_EXACT_ORIGINS.has(parsed.origin)) return true;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
  } catch {
    return false;
  }
}

function getIconPath(): string {
  return path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
}

function createSplashWindow(): BrowserWindow {
  splashShownAt = Date.now();
  const splash = new BrowserWindow({
    width: 708,
    height: 386,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    icon: getIconPath(),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: false,
    },
  });
  void splash.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildSplashHtml())}`);
  return splash;
}

function revealMainWindowNow(): void {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
    splashWindow = null;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
    mainWindow.focus();
  }
}

function scheduleSplashReveal(): void {
  if (revealScheduled) return;
  revealScheduled = true;
  const elapsed = Date.now() - splashShownAt;
  const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
  setTimeout(revealMainWindowNow, remaining);
}

const WINDOWS_CHROME_SCRIPT = `(() => {
  try {
    if (document.getElementById('cf-win-titlebar')) return;
    const style = document.createElement('style');
    style.id = 'cf-win-chrome-style';
    style.textContent = \`
      html, body {
        scroll-padding-top: ${TITLEBAR_HEIGHT}px;
      }
      #cf-win-titlebar {
        position: sticky;
        top: 0;
        left: 0;
        right: 0;
        width: 100%;
        height: ${TITLEBAR_HEIGHT}px;
        z-index: 2147483647;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 148px 0 14px;
        background: rgba(11, 11, 14, 0.96);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid #2A2A33;
        -webkit-app-region: drag;
        user-select: none;
        font-family: 'Segoe UI', Inter, system-ui, sans-serif;
      }
      #cf-win-titlebar .cf-tb-brand {
        display: flex;
        align-items: center;
        gap: 8px;
        color: #F7F7F8;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: -0.01em;
      }
      #cf-win-titlebar .cf-tb-pill {
        font-size: 10px;
        font-weight: 600;
        color: #A1A1AA;
        background: #1B1B22;
        border: 1px solid #2A2A33;
        border-radius: 999px;
        padding: 1px 7px;
      }
      ::-webkit-scrollbar { width: 8px; height: 8px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: rgba(161, 161, 170, 0.28); border-radius: 999px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(161, 161, 170, 0.48); }
    \`;
    document.head.appendChild(style);
    const bar = document.createElement('div');
    bar.id = 'cf-win-titlebar';
    bar.innerHTML = \`
      <div class="cf-tb-brand">
        <svg width="16" height="16" viewBox="0 0 1000 1000" fill="none" aria-hidden="true">
          <rect width="1000" height="1000" rx="220" fill="#E0002B" />
          <g transform="translate(144 155.5)" fill="#FFFFFF">
            <path d="M 630.2 171.5 L 297.0 171.5 L 280.0 173.0 L 267.2 176.0 L 258.5 179.0 L 249.5 183.2 L 241.5 188.0 L 234.5 193.0 L 225.2 201.0 L 84.2 344.0 L 79.0 351.8 L 75.0 360.0 L 72.0 370.2 L 71.0 376.8 L 71.0 389.2 L 72.0 396.0 L 76.0 409.0 L 80.0 417.0 L 86.2 425.8 L 176.0 515.5 L 181.5 519.8 L 189.2 523.8 L 200.5 527.5 L 212.2 529.5 L 237.5 529.8 L 256.0 527.2 L 272.5 527.0 L 285.0 525.5 L 300.8 521.8 L 314.0 516.8 L 326.0 510.5 L 336.5 503.8 L 346.5 495.8 L 357.8 484.8 L 407.5 413.2 L 404.0 412.0 L 367.5 404.5 L 358.5 405.0 L 346.8 408.0 L 332.8 415.0 L 321.8 424.0 L 289.0 462.5 L 282.2 469.0 L 276.8 472.0 L 270.0 474.0 L 261.5 474.2 L 253.8 473.0 L 247.2 470.8 L 240.2 467.0 L 233.2 461.8 L 194.8 424.8 L 191.0 419.0 L 188.0 411.2 L 186.8 405.2 L 185.8 395.2 L 186.0 389.2 L 188.0 376.5 L 190.8 368.5 L 195.0 360.8 L 278.5 277.2 L 290.8 267.8 L 301.0 262.0 L 315.8 256.8 L 334.0 254.0 L 552.2 253.5 L 560.2 253.5 L 568.0 250.8 L 575.5 247.5 L 583.2 242.8 L 590.2 237.0 L 596.8 230.0 L 602.5 222.0 L 629.5 174.0 Z" />
            <path d="M 267.2 428.8 L 281.0 413.5 L 302.5 393.0 L 310.5 386.8 L 321.5 379.8 L 326.8 377.0 L 336.5 373.8 L 351.5 372.5 L 375.5 372.5 L 537.8 372.5 L 549.8 372.5 L 562.2 365.8 L 574.8 357.8 L 581.2 352.5 L 590.8 343.2 L 599.0 334.2 L 610.8 319.0 L 620.8 304.0 L 630.0 286.5 L 379.8 286.5 L 368.5 286.5 L 355.2 291.0 L 342.2 298.0 L 330.8 307.0 L 321.8 316.8 L 313.2 328.8 L 305.2 342.5 L 293.0 367.5 Z" />
          </g>
        </svg>
        <span>CrestFlow</span>
        <span class="cf-tb-pill">Desktop</span>
      </div>
    \`;
    document.body.prepend(bar);
  } catch {}
})();`;

function createWindow(): BrowserWindow {
  const isProd = app.isPackaged;
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'CrestFlow',
    icon: getIconPath(),
    backgroundColor: '#0B0B0E',
    autoHideMenuBar: true,
    ...(process.platform === 'win32'
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: '#0B0B0E',
            symbolColor: '#F7F7F8',
            height: TITLEBAR_HEIGHT,
          },
        }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: DESKTOP_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !isProd,
    },
  });

  if (isProd) {
    win.webContents.on('before-input-event', (event, input) => {
      const key = input.key.toLowerCase();
      if (key === 'f12' || ((input.control || input.meta) && input.shift && (key === 'i' || key === 'j' || key === 'c'))) {
        event.preventDefault();
      }
    });
  }

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigationUrl(targetUrl)) {
      event.preventDefault();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedNavigationUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#0B0B0E',
          icon: getIconPath(),
          webPreferences: {
            partition: DESKTOP_PARTITION,
            contextIsolation: true,
            nodeIntegration: false,
            devTools: !isProd,
          },
        },
      };
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        void shell.openExternal(url);
      }
    } catch {
      // Ignore invalid URL
    }
    return { action: 'deny' };
  });

  win.webContents.on('did-create-window', (childWin) => {
    childWin.webContents.on('will-navigate', (event, targetUrl) => {
      if (!isAllowedNavigationUrl(targetUrl)) {
        event.preventDefault();
      }
    });
  });

  win.webContents.on('did-finish-load', () => {
    const url = win.webContents.getURL();
    if (url.startsWith('https://crestflow.space') || url.startsWith('https://www.crestflow.space')) {
      void win.webContents.executeJavaScript(WINDOWS_CHROME_SCRIPT).catch(() => {});
    }
  });

  win.once('ready-to-show', () => {
    mainReadyToShow = true;
    scheduleSplashReveal();
  });

  win.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL.startsWith('data:')) return;
    mainReadyToShow = true;
    scheduleSplashReveal();
    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildOfflineHtml(CRESTFLOW_DESKTOP_URL))}`);
  });

  void win.loadURL(CRESTFLOW_DESKTOP_URL);
  setTimeout(() => {
    if (!mainReadyToShow) {
      scheduleSplashReveal();
    }
  }, 9000);

  return win;
}

function createSystemTray(): void {
  if (tray) return;
  try {
    tray = new Tray(getIconPath());
    tray.setToolTip('CrestFlow');
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open CrestFlow',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: 'Dashboard',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            void mainWindow.loadURL(`${CRESTFLOW_API_URL}/dashboard`);
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: 'Billing & Plans',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            void mainWindow.loadURL(`${CRESTFLOW_API_URL}/pricing`);
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Quit CrestFlow',
        click: () => app.quit(),
      },
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch {
    // Non-fatal if tray icon initialization is unsupported
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  nativeTheme.themeSource = 'dark';

  // Strip Electron/Crestflow tokens so Google OAuth recognizes a standard Chromium desktop browser
  app.userAgentFallback = app.userAgentFallback
    .replace(/\sElectron\/[^\s]+/gi, '')
    .replace(/\sCrestflow\/[^\s]+/gi, '');

  const appSession = session.fromPartition(DESKTOP_PARTITION);
  appSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.url.startsWith('file://') || details.url.startsWith('data:')) {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [LOCAL_STRICT_CSP],
        },
      });
      return;
    }
    callback({ responseHeaders: details.responseHeaders });
  });

  licenseManager = new LicenseManager({
    userDataDir: app.getPath('userData'),
    apiBaseUrl: CRESTFLOW_API_URL,
    encrypt: safeStorage.isEncryptionAvailable() ? (s) => safeStorage.encryptString(s) : undefined,
    decrypt: safeStorage.isEncryptionAvailable() ? (b) => safeStorage.decryptString(b) : undefined,
  });

  splashWindow = createSplashWindow();
  mainWindow = createWindow();
  createSystemTray();

  ipcMain.handle('crestflow:get-version', () => app.getVersion());
  ipcMain.handle('crestflow:license-status', () => licenseManager.verify());
  ipcMain.handle('crestflow:submit-license', async (_e, token: string) => {
    licenseManager.saveToken(token);
    return licenseManager.verify();
  });

  ipcMain.handle('crestflow:open-external', async (_e, url: string) => {
    await licenseManager.requireLicense();
    try {
      const parsed = new URL(url);
      if (!isAllowedNavigationUrl(parsed.href)) return false;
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
