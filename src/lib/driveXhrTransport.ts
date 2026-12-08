export interface RawXhrOutcome {
  status: number;
  responseText: string;
  rangeHeader: string | null;
  networkError: boolean;
  timedOut: boolean;
}

const MAX_OFFLINE_WAIT_MS = 45_000;

/**
 * Extracts a clean Google API error message from JSON or raw text responses.
 */
export function parseDriveErrorDetail(responseText: string): string {
  if (!responseText) return '';
  try {
    const parsed = JSON.parse(responseText);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    // Keep raw text when response is not JSON
  }
  return responseText.trim();
}

/**
 * Parses Google Drive's `Range: bytes=0-<lastByte>` header and returns the next byte offset.
 */
export function parseNextOffsetFromRange(rangeHeader: string | null): number | null {
  if (!rangeHeader) return null;
  const match = rangeHeader.match(/bytes=\d+-(\d+)/i);
  if (!match || !match[1]) return null;
  const lastByte = Number(match[1]);
  return Number.isFinite(lastByte) && lastByte >= 0 ? lastByte + 1 : null;
}

/**
 * Returns an exponential backoff delay with small jitter for transient upload retries.
 */
export function defaultRetryDelay(attempt: number): number {
  const base = Math.min(16_000, 1_000 * Math.pow(2, attempt - 1));
  return base + Math.round(Math.random() * 400);
}

/**
 * Resolves after `ms` milliseconds.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Pauses retry loops while the browser reports offline, resolving once connectivity returns or timeout elapses.
 */
export function waitForBrowserOnline(maxWaitMs = MAX_OFFLINE_WAIT_MS): Promise<void> {
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    return Promise.resolve();
  }
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return sleep(1500);
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.removeEventListener('online', onOnline);
      resolve();
    }, maxWaitMs);

    const onOnline = () => {
      clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      resolve();
    };
    window.addEventListener('online', onOnline);
  });
}

/**
 * Sends a single PUT chunk (or empty status probe) via XMLHttpRequest with progress-reset stall detection.
 */
export function sendXhrPut(
  uploadUrl: string,
  body: Blob | null,
  headers: Record<string, string>,
  stallTimeoutMs: number,
  onLoadedBytes?: (loaded: number) => void
): Promise<RawXhrOutcome> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (outcome: RawXhrOutcome) => {
      if (settled) return;
      settled = true;
      if (stallTimer) clearTimeout(stallTimer);
      resolve(outcome);
    };

    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      if (stallTimeoutMs > 0) {
        stallTimer = setTimeout(() => {
          try {
            xhr.abort();
          } catch {
            // Ignore abort errors
          }
          finish({ status: 0, responseText: '', rangeHeader: null, networkError: true, timedOut: true });
        }, stallTimeoutMs);
      }
    };

    xhr.open('PUT', uploadUrl, true);
    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }

    if (xhr.upload) {
      xhr.upload.onprogress = (event) => {
        resetStallTimer();
        if (onLoadedBytes && event.lengthComputable) {
          onLoadedBytes(event.loaded);
        }
      };
    }

    xhr.onload = () => {
      let rangeHeader: string | null = null;
      try {
        rangeHeader = xhr.getResponseHeader('Range');
      } catch {
        rangeHeader = null;
      }
      finish({
        status: xhr.status,
        responseText: xhr.responseText || '',
        rangeHeader,
        networkError: false,
        timedOut: false,
      });
    };

    xhr.onerror = () =>
      finish({ status: 0, responseText: '', rangeHeader: null, networkError: true, timedOut: false });
    xhr.ontimeout = () =>
      finish({ status: 0, responseText: '', rangeHeader: null, networkError: true, timedOut: true });
    xhr.onabort = () =>
      finish({ status: 0, responseText: '', rangeHeader: null, networkError: true, timedOut: true });

    resetStallTimer();
    xhr.send(body);
  });
}
