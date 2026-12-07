import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { hasPlayedAnimation, markAnimationPlayed } from './animationCache';
import { preloadAndDecodeImage, warmLandingAssets, warmNextRouteResources } from './assetPreloader';
import crestflowWordmarkUrl from './crestflow-wordmark.png';

const INTRO_CACHE_KEY = 'lt-intro-loader';
const DUMMY_WORDS = ['patience', 'craft', 'love'] as const;
const MIN_HOLD_MS = 2020;
const ASSET_MAX_WAIT_MS = 3200;
const CURTAIN_EXIT_MS = 860;

export interface IntroLoaderProps {
  /** Fires when the curtains start parting or immediately if intro is skipped. */
  onPartStart?: () => void;
  /** Fires once the overlay finishes parting and unmounts. */
  onComplete?: () => void;
}

/**
 * Returns whether the first-visit intro loader should play for this navigation.
 */
export function shouldShowIntro(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('intro') === '0') return false;
  if (params.get('intro') === '1') return true;
  if (typeof navigator !== 'undefined') {
    if (navigator.webdriver) return false;
    const ua = navigator.userAgent || '';
    if (/Googlebot|Google-InspectionTool|HeadlessChrome|Lighthouse|bot|crawler|spider/i.test(ua)) return false;
  }
  return !hasPlayedAnimation(INTRO_CACHE_KEY);
}

/**
 * Pure GPU-composited first-visit intro loader that pre-warms landing images,
 * fonts, and downstream chunks behind opaque curtains before parting.
 */
export const IntroLoader: React.FC<IntroLoaderProps> = ({ onPartStart, onComplete }) => {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(() => shouldShowIntro());
  const [armed, setArmed] = useState(false);
  const [parting, setParting] = useState(false);
  const callbacksRef = useRef({ onPartStart, onComplete });
  callbacksRef.current = { onPartStart, onComplete };

  useEffect(() => {
    if (!visible || prefersReduced) {
      if (prefersReduced) {
        markAnimationPlayed(INTRO_CACHE_KEY);
        setVisible(false);
      }
      void warmLandingAssets(2400).then(() => warmNextRouteResources());
      callbacksRef.current.onPartStart?.();
      callbacksRef.current.onComplete?.();
      return;
    }

    let cancelled = false;
    let unmountTimer = 0;

    // Start warming all next-screen images & fonts immediately in parallel.
    const assetsReadyPromise = warmLandingAssets(ASSET_MAX_WAIT_MS);

    // Decode only the loader's own wordmark first (350ms cap) so slow 3G never shows a blank screen.
    preloadAndDecodeImage(crestflowWordmarkUrl, 350).then(() => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return;
          setArmed(true);

          // Hold curtains closed for the full Phase 1 ticker duration AFTER armed starts.
          const minHoldPromise = new Promise<void>((resolve) => {
            window.setTimeout(resolve, MIN_HOLD_MS);
          });

          Promise.all([minHoldPromise, assetsReadyPromise]).then(() => {
            if (cancelled) return;
            setParting(true);
            callbacksRef.current.onPartStart?.();
            unmountTimer = window.setTimeout(() => {
              if (cancelled) return;
              markAnimationPlayed(INTRO_CACHE_KEY);
              setVisible(false);
              callbacksRef.current.onComplete?.();
              warmNextRouteResources();
            }, CURTAIN_EXIT_MS);
          });
        });
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(unmountTimer);
    };
  }, [visible, prefersReduced]);

  if (!visible || prefersReduced) return null;

  const stateClass = parting
    ? 'lt-intro-armed lt-intro-parting pointer-events-none'
    : armed
      ? 'lt-intro-armed pointer-events-auto'
      : 'pointer-events-auto';

  return (
    <div
      role="status"
      aria-label="Loading CrestFlow"
      style={{ contain: 'strict' }}
      className={`fixed inset-0 z-50 overflow-hidden ${stateClass}`}
    >
      {/* Left curtain */}
      <div
        style={{ willChange: 'transform', backfaceVisibility: 'hidden', contain: 'strict' }}
        className="lt-intro-curtain-left absolute inset-y-0 left-0 w-1/2 bg-[#FFFFFF]"
      >
        <span className="absolute top-8 left-8 h-1 w-1 rounded-full bg-[#A1A1AA]" aria-hidden="true" />
        <span className="absolute bottom-8 left-8 h-1 w-1 rounded-full bg-[#A1A1AA]" aria-hidden="true" />
      </div>

      {/* Right curtain */}
      <div
        style={{ willChange: 'transform', backfaceVisibility: 'hidden', contain: 'strict' }}
        className="lt-intro-curtain-right absolute inset-y-0 right-0 w-1/2 bg-[#FFFFFF]"
      >
        <span className="absolute top-8 right-8 h-1 w-1 rounded-full bg-[#A1A1AA]" aria-hidden="true" />
        <span className="absolute bottom-8 right-8 h-1 w-1 rounded-full bg-[#A1A1AA]" aria-hidden="true" />
      </div>

      {/* Split vertical hairline above & below center stage so it NEVER cuts the "t" */}
      <div
        aria-hidden="true"
        style={{ willChange: 'transform, opacity', transformOrigin: 'bottom center' }}
        className="lt-intro-hairline pointer-events-none absolute top-0 bottom-[calc(50%+88px)] left-1/2 w-px -translate-x-1/2 bg-[#E4E4E7] opacity-0"
      />
      <div
        aria-hidden="true"
        style={{ willChange: 'transform, opacity', transformOrigin: 'top center' }}
        className="lt-intro-hairline pointer-events-none absolute top-[calc(50%+88px)] bottom-0 left-1/2 w-px -translate-x-1/2 bg-[#E4E4E7] opacity-0"
      />

      {/* Centered intact wordmark + Snapblocks-inspired dummy ticker */}
      <div
        style={{ willChange: 'transform, opacity' }}
        className="lt-intro-wordmark pointer-events-none relative z-10 flex h-full w-full flex-col items-center justify-center px-6 opacity-0"
      >
        <img
          src={crestflowWordmarkUrl}
          alt="CrestFlow"
          className="h-auto w-[240px] sm:w-[320px] lg:w-[360px] select-none"
        />

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[14px] sm:text-[15px] tracking-[-0.01em] text-[#717173] lt-font-sub">
          <span>Made with</span>
          <span className="relative inline-block h-[22px] overflow-hidden align-middle font-medium text-[#111111]">
            <span
              className="lt-intro-dummy-track flex flex-col"
              style={{ willChange: 'transform' }}
            >
              {DUMMY_WORDS.map((word) => (
                <span key={word} className="flex h-[22px] items-center">
                  {word}
                </span>
              ))}
            </span>
          </span>
        </div>

        <div className="mt-3 h-px w-28 overflow-hidden bg-[#E4E4E7]" aria-hidden="true">
          <div
            className="lt-intro-progress h-full w-full origin-left bg-[#111111]"
            style={{ willChange: 'transform' }}
          />
        </div>
      </div>
    </div>
  );
};
