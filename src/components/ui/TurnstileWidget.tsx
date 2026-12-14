import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: 'light' | 'dark' | 'auto';
  callback: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
}

interface TurnstileApi {
  render: (el: HTMLElement, opts: TurnstileRenderOptions) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-script';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

/**
 * Loads the Cloudflare Turnstile explicit-render script once across the page.
 */
function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const waitForGlobal = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
        return;
      }
      let attempts = 0;
      const timer = window.setInterval(() => {
        attempts += 1;
        if (window.turnstile) {
          window.clearInterval(timer);
          resolve(window.turnstile);
        } else if (attempts >= 50) {
          window.clearInterval(timer);
          turnstileScriptPromise = null;
          reject(new Error('Turnstile API failed to initialize'));
        }
      }, 100);
    };

    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        waitForGlobal();
        return;
      }
      existing.addEventListener('load', waitForGlobal, { once: true });
      existing.addEventListener(
        'error',
        () => {
          turnstileScriptPromise = null;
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
      waitForGlobal();
    };
    script.onerror = () => {
      script.remove();
      turnstileScriptPromise = null;
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export interface TurnstileWidgetProps {
  siteKey?: string;
  theme?: 'light' | 'dark' | 'auto';
  resetNonce?: number;
  onTokenChange: (token: string) => void;
  className?: string;
}

/**
 * Reusable Cloudflare Turnstile widget with deduplicated script loading,
 * React StrictMode cleanup, expiry/error handling, and programmatic reset.
 */
export const TurnstileWidget: React.FC<TurnstileWidgetProps> = ({
  siteKey,
  theme = 'dark',
  resetNonce = 0,
  onTokenChange,
  className = '',
}) => {
  const cleanSiteKey = (siteKey || '').trim();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [loadError, setLoadError] = useState(false);

  onTokenChangeRef.current = onTokenChange;

  useEffect(() => {
    if (!cleanSiteKey || !containerRef.current) return;
    let cancelled = false;
    setLoadError(false);

    loadTurnstileScript()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        const id = api.render(containerRef.current, {
          sitekey: cleanSiteKey,
          theme,
          callback: (tok: string) => {
            setLoadError(false);
            onTokenChangeRef.current(tok);
          },
          'expired-callback': () => {
            onTokenChangeRef.current('');
          },
          'error-callback': () => {
            onTokenChangeRef.current('');
            setLoadError(true);
          },
        });
        widgetIdRef.current = id;
      })
      .catch(() => {
        if (!cancelled) {
          onTokenChangeRef.current('');
          setLoadError(true);
        }
      });

    return () => {
      cancelled = true;
      const id = widgetIdRef.current;
      widgetIdRef.current = null;
      if (id && window.turnstile) {
        try {
          window.turnstile.remove(id);
        } catch {}
      }
    };
  }, [cleanSiteKey, theme]);

  useEffect(() => {
    if (resetNonce <= 0) return;
    const id = widgetIdRef.current;
    onTokenChangeRef.current('');
    if (id && window.turnstile) {
      try {
        window.turnstile.reset(id);
      } catch {}
    }
  }, [resetNonce]);

  if (!cleanSiteKey) return null;

  return (
    <div className={className}>
      <div ref={containerRef} className="min-h-[65px]" />
      {loadError && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-accent-critical" role="alert">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Human verification failed to load. Please disable ad blockers or refresh the page.</span>
        </p>
      )}
    </div>
  );
};
