import crestflowIconUrl from './crestflow-icon.png';
import crestflowLockupCreamUrl from './brand-assets/crestflow-lockup-cream-transparent.png';
import crestflowWordmarkUrl from './crestflow-wordmark.png';
import iconCardsUrl from './icons/icon-cards.png';
import iconDriveUrl from './icons/icon-drive.png';
import iconGmailUrl from './icons/icon-gmail.png';
import iconQrUrl from './icons/icon-qr.png';

/** Keep decoded Image objects alive so Chromium retains GPU-ready bitmaps until reveal. */
const decodedImageCache = new Map<string, HTMLImageElement>();
let warmPromise: Promise<void> | null = null;

export const LANDING_PRELOAD_IMAGES = [
  crestflowWordmarkUrl,
  crestflowIconUrl,
  crestflowLockupCreamUrl,
  iconDriveUrl,
  iconGmailUrl,
  iconQrUrl,
  iconCardsUrl,
] as const;

const CRITICAL_FONTS = [
  '400 1em "DM Serif Display"',
  '400 1em Inter',
  '500 1em Inter',
  '600 1em Inter',
  'italic 400 1em Spectral',
  'italic 600 1em Spectral',
] as const;

interface NetworkInfoLike {
  effectiveType?: string;
  saveData?: boolean;
}

/**
 * Detects slow connections (2G/3G or Save-Data) so heavy visual passes like blur
 * filters can gracefully degrade to pure transform + opacity compositing.
 */
export function isConstrainedNetwork(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: NetworkInfoLike }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g';
}

/**
 * Fetches and decodes an image into RAM/GPU texture memory, capped by timeoutMs so
 * stalled requests never block the loader indefinitely.
 */
export function preloadAndDecodeImage(url: string, timeoutMs = 2600): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const cached = decodedImageCache.get(url);
  if (cached?.complete && cached.naturalWidth > 0) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };

    const timer = window.setTimeout(finish, timeoutMs);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    decodedImageCache.set(url, img);

    if (typeof img.decode === 'function') {
      img.decode().then(finish).catch(() => {
        if (img.complete) finish();
      });
    }
    img.onload = finish;
    img.onerror = finish;
  });
}

/**
 * Actively requests and awaits the critical hero/bento font faces, capped by timeoutMs
 * so slow or blocked Google Fonts never stall first reveal.
 */
export function preloadLandingFonts(timeoutMs = 2400): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return Promise.resolve();
  }
  const loadFaces = Promise.allSettled(
    CRITICAL_FONTS.map((face) => document.fonts.load(face))
  ).then(() => undefined);

  const cap = new Promise<void>((resolve) => {
    window.setTimeout(resolve, timeoutMs);
  });

  return Promise.race([loadFaces, cap]);
}

/**
 * Preloads and decodes all landing images + critical fonts in parallel while the
 * IntroLoader plays, ensuring zero pop-in or layout shift when curtains part.
 */
export function warmLandingAssets(maxWaitMs = 2800): Promise<void> {
  if (warmPromise) return warmPromise;

  const work = Promise.allSettled([
    ...LANDING_PRELOAD_IMAGES.map((src) => preloadAndDecodeImage(src, maxWaitMs)),
    preloadLandingFonts(maxWaitMs),
  ]).then(() => undefined);

  const safetyCap = new Promise<void>((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    window.setTimeout(resolve, maxWaitMs);
  });

  warmPromise = Promise.race([work, safetyCap]);
  return warmPromise;
}

/**
 * Prefetches downstream app route/UI chunks during idle time once the hero is ready,
 * without competing with entrance animation frame budgets.
 */
export function warmNextRouteResources(): void {
  if (typeof window === 'undefined' || isConstrainedNetwork()) return;
  const run = () => {
    void import('../App').catch(() => undefined);
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 2000 });
  } else {
    window.setTimeout(run, 1200);
  }
}
