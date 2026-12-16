const DEVICE_ID_KEY = 'crestflow_device_id';
const DEVICE_COOKIE_KEY = 'cf_device_id';
const TRIAL_CLAIMED_KEY = 'crestflow_device_trial_claimed';
const TRIAL_COOKIE_KEY = 'cf_trial_claimed';
const IDB_NAME = 'crestflow_device_store';
const IDB_STORE = 'kv';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string, maxAgeSec = 31536000): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function readIdb(key: string): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(key);
          getReq.onsuccess = () => resolve(typeof getReq.result === 'string' ? getReq.result : null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

function writeIdb(key: string, value: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onerror = () => resolve();
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      };
    } catch {
      resolve();
    }
  });
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Returns a persistent per-browser device token mirrored across localStorage,
 * IndexedDB, and a first-party SameSite=Lax cookie.
 */
export async function getOrCreateDeviceToken(): Promise<string> {
  if (typeof window === 'undefined') return '';
  let existing: string | null = null;
  try {
    existing = window.localStorage.getItem(DEVICE_ID_KEY);
  } catch {
    // Ignore storage access errors
  }
  if (!existing) existing = readCookie(DEVICE_COOKIE_KEY);
  if (!existing) existing = await readIdb(DEVICE_ID_KEY);

  const token = existing && existing.trim().length >= 16 ? existing.trim() : generateUuid();
  try {
    window.localStorage.setItem(DEVICE_ID_KEY, token);
  } catch {
    // Ignore
  }
  writeCookie(DEVICE_COOKIE_KEY, token);
  void writeIdb(DEVICE_ID_KEY, token);
  return token;
}

function getCanvasSignal(): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-2d';
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillStyle = '#111111';
    ctx.fillText('CrestFlow-Device-Signal-v1', 4, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(140, 12, 60, 18);
    return canvas.toDataURL().slice(-64);
  } catch {
    return 'no-canvas';
  }
}

function getWebglSignal(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl || !('getParameter' in gl)) return 'no-gl';
    const webgl = gl as WebGLRenderingContext;
    const dbg = webgl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return String(webgl.getParameter(webgl.RENDERER) || 'gl');
    return `${webgl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)}|${webgl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)}`;
  } catch {
    return 'no-gl';
  }
}

/**
 * Computes a deterministic SHA-256 hardware/browser fingerprint that remains
 * consistent across normal and incognito sessions on the same device/browser.
 */
export async function computeDeviceFingerprint(): Promise<string> {
  if (typeof window === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) return '';
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  })();

  const raw = [
    navigator.userAgent || '',
    navigator.language || '',
    tz,
    `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    String(window.devicePixelRatio || 1),
    String(navigator.hardwareConcurrency || 0),
    String((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0),
    String(navigator.maxTouchPoints || 0),
    getCanvasSignal(),
    getWebglSignal(),
  ].join('|');

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hasLocalDeviceTrialClaimed(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(TRIAL_CLAIMED_KEY) === '1') return true;
  } catch {
    // Ignore
  }
  if (readCookie(TRIAL_COOKIE_KEY) === '1') return true;
  return (await readIdb(TRIAL_CLAIMED_KEY)) === '1';
}

export function markLocalDeviceTrialClaimed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRIAL_CLAIMED_KEY, '1');
  } catch {
    // Ignore
  }
  writeCookie(TRIAL_COOKIE_KEY, '1');
  void writeIdb(TRIAL_CLAIMED_KEY, '1');
}

export async function getDeviceTrialSignals(): Promise<{
  deviceToken: string;
  deviceFingerprint: string;
}> {
  const [deviceToken, deviceFingerprint] = await Promise.all([
    getOrCreateDeviceToken().catch(() => ''),
    computeDeviceFingerprint().catch(() => ''),
  ]);
  return { deviceToken, deviceFingerprint };
}
