/**
 * Invisible Cloudflare Turnstile token executor with 0px layout impact.
 * Shares the deduplicated cf-turnstile-api-script tag and renders inside a hidden container
 * using Turnstile's valid appearance: 'interaction-only' + size: 'normal' parameters.
 */

interface InvisibleTurnstileOptions {
  sitekey: string;
  size?: 'normal' | 'compact' | 'flexible';
  appearance?: 'always' | 'execute' | 'interaction-only';
  execution?: 'render' | 'execute';
  callback: (token: string) => void;
  'error-callback'?: () => boolean | void;
  'expired-callback'?: () => void;
}

interface TurnstileRuntimeApi {
  render: (el: HTMLElement, opts: InvisibleTurnstileOptions) => string;
  execute?: (id: string) => void;
  remove: (id?: string) => void;
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-script';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<TurnstileRuntimeApi> | null = null;

function getWindowTurnstile(): TurnstileRuntimeApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { turnstile?: TurnstileRuntimeApi }).turnstile;
}

function isPreviewSandboxHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location?.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app');
}

function loadTurnstileApi(): Promise<TurnstileRuntimeApi> {
  const existingApi = getWindowTurnstile();
  if (existingApi) return Promise.resolve(existingApi);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TurnstileRuntimeApi>((resolve, reject) => {
    const waitForReady = () => {
      const api = getWindowTurnstile();
      if (api) {
        resolve(api);
        return;
      }
      let tries = 0;
      const timer = window.setInterval(() => {
        tries += 1;
        const ready = getWindowTurnstile();
        if (ready) {
          window.clearInterval(timer);
          resolve(ready);
        } else if (tries >= 50) {
          window.clearInterval(timer);
          scriptPromise = null;
          reject(new Error('Turnstile API timed out'));
        }
      }, 100);
    };

    const existingScript = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existingScript) {
      if (existingScript.dataset.loaded === 'true') {
        waitForReady();
        return;
      }
      existingScript.addEventListener('load', waitForReady, { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          scriptPromise = null;
          reject(new Error('Turnstile script failed to load'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      waitForReady();
    };
    script.onerror = () => {
      script.remove();
      scriptPromise = null;
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Resolves the configured Turnstile site key from Vite env (empty when disabled in local dev).
 */
export function resolveTurnstileSiteKey(): string {
  const raw = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Executes an invisible Cloudflare Turnstile challenge without rendering any visible widget or shifting layout.
 */
export async function executeInvisibleTurnstile(siteKey = resolveTurnstileSiteKey()): Promise<string> {
  const cleanKey = siteKey.trim();
  if (!cleanKey || typeof document === 'undefined') return '';
  if (isPreviewSandboxHost()) return '';

  try {
    const api = await loadTurnstileApi();
    return await new Promise<string>((resolve) => {
      const host = document.createElement('div');
      host.setAttribute('aria-hidden', 'true');
      host.style.position = 'fixed';
      host.style.width = '0px';
      host.style.height = '0px';
      host.style.overflow = 'hidden';
      host.style.opacity = '0';
      host.style.pointerEvents = 'none';
      document.body.appendChild(host);

      let widgetId: string | null = null;
      let settled = false;

      const cleanup = (token: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        if (widgetId) {
          try {
            api.remove(widgetId);
          } catch {}
        }
        host.remove();
        resolve(token);
      };

      const timeoutId = window.setTimeout(() => cleanup(''), 7000);

      try {
        widgetId = api.render(host, {
          sitekey: cleanKey,
          size: 'normal',
          appearance: 'interaction-only',
          execution: 'execute',
          callback: (token: string) => cleanup(token || ''),
          'error-callback': () => {
            cleanup('');
            return true;
          },
          'expired-callback': () => cleanup(''),
        });
        if (widgetId && typeof api.execute === 'function') {
          api.execute(widgetId);
        }
      } catch {
        cleanup('');
      }
    });
  } catch {
    return '';
  }
}
