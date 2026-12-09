import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { hasPlayedAnimation, markAnimationPlayed } from './animationCache';
import { warmLandingAssets, warmNextRouteResources } from './assetPreloader';
import { siteConfig } from '../config/site';

const INTRO_CACHE_KEY = 'lt-intro-video-v2';
const ASSET_MAX_WAIT_MS = 3200;
const START_TIMEOUT_MS = 6000;
const MAX_PLAYBACK_MS = 15000;
const EXIT_FADE_MS = 420;

/** Canonical URL for the pre-landing intro MP4 video (UploadThing CDN, env-overridable). */
export const INTRO_VIDEO_SRC = siteConfig.introVideoMp4;

export interface IntroLoaderProps {
  /** Optional override URL for the intro MP4 video. Defaults to siteConfig.introVideoMp4. */
  videoSrc?: string;
  /** Fires when the intro begins fading out or immediately if skipped. */
  onPartStart?: () => void;
  /** Fires once the intro overlay finishes exiting and unmounts. */
  onComplete?: () => void;
}

/**
 * Returns whether the once-per-session video intro should play for this navigation.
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
 * Full-viewport, zero-chrome MP4 video intro overlay that plays automatically once
 * per browser session while pre-warming landing fonts, images, and downstream chunks.
 */
export const IntroLoader: React.FC<IntroLoaderProps> = ({
  videoSrc = INTRO_VIDEO_SRC,
  onPartStart,
  onComplete,
}) => {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(() => shouldShowIntro());
  const [exiting, setExiting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const callbacksRef = useRef({ onPartStart, onComplete });
  callbacksRef.current = { onPartStart, onComplete };

  const playedRef = useRef(false);
  const exitingRef = useRef(false);
  const startTimerRef = useRef<number>(0);
  const maxTimerRef = useRef<number>(0);
  const exitTimerRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    window.clearTimeout(startTimerRef.current);
    window.clearTimeout(maxTimerRef.current);
    window.clearTimeout(exitTimerRef.current);
  }, []);

  const finishIntro = useCallback(
    (immediate = false) => {
      if (exitingRef.current) return;
      exitingRef.current = true;
      clearTimers();

      const finalize = () => {
        if (playedRef.current) {
          markAnimationPlayed(INTRO_CACHE_KEY);
        }
        setVisible(false);
        callbacksRef.current.onComplete?.();
        warmNextRouteResources();
      };

      callbacksRef.current.onPartStart?.();

      if (immediate) {
        finalize();
        return;
      }

      setExiting(true);
      exitTimerRef.current = window.setTimeout(finalize, EXIT_FADE_MS);
    },
    [clearTimers]
  );

  const attemptPlay = useCallback(
    (isCancelled?: () => boolean) => {
      const video = videoRef.current;
      if (!video || exitingRef.current) return;
      video.defaultMuted = true;
      video.muted = true;
      if (!video.paused) return;
      const playAttempt = video.play();
      if (playAttempt && typeof playAttempt.catch === 'function') {
        playAttempt.catch((err: unknown) => {
          if (isCancelled?.()) return;
          const errName = err instanceof Error ? err.name : '';
          // Only abort immediately on explicit browser autoplay block; ignore StrictMode AbortError.
          if (errName === 'NotAllowedError') {
            finishIntro(true);
          }
        });
      }
    },
    [finishIntro]
  );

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
    exitingRef.current = false;

    // Warm landing fonts & images in parallel while the MP4 intro plays.
    void warmLandingAssets(ASSET_MAX_WAIT_MS);

    // Safety guard: if the remote video never starts playing, reveal hero cleanly.
    startTimerRef.current = window.setTimeout(() => {
      if (!cancelled && !playedRef.current) {
        finishIntro(true);
      }
    }, START_TIMEOUT_MS);

    maxTimerRef.current = window.setTimeout(() => {
      if (!cancelled) {
        finishIntro(false);
      }
    }, MAX_PLAYBACK_MS);

    attemptPlay(() => cancelled);

    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [visible, prefersReduced, finishIntro, clearTimers, attemptPlay]);

  const handleCanPlay = useCallback(() => {
    attemptPlay();
  }, [attemptPlay]);

  const handlePlaying = useCallback(() => {
    playedRef.current = true;
    window.clearTimeout(startTimerRef.current);

    const durationSec = videoRef.current?.duration;
    if (typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0) {
      window.clearTimeout(maxTimerRef.current);
      const boundedMs = Math.min(MAX_PLAYBACK_MS, Math.ceil(durationSec * 1000) + 3000);
      maxTimerRef.current = window.setTimeout(() => finishIntro(false), boundedMs);
    }
  }, [finishIntro]);

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (video && video.currentTime > 0 && !playedRef.current) {
      playedRef.current = true;
      window.clearTimeout(startTimerRef.current);
    }
  }, []);

  const handleEnded = useCallback(() => {
    playedRef.current = true;
    finishIntro(false);
  }, [finishIntro]);

  const handleError = useCallback(() => {
    finishIntro(!playedRef.current);
  }, [finishIntro]);

  if (!visible || prefersReduced) return null;

  const overlayClass = exiting
    ? 'lt-intro-overlay lt-intro-exiting pointer-events-none'
    : 'lt-intro-overlay pointer-events-auto';

  return (
    <div
      role="presentation"
      aria-label="CrestFlow intro animation"
      className={`${overlayClass} fixed inset-0 z-50 overflow-hidden bg-[#FFFFFF]`}
    >
      <video
        ref={videoRef}
        src={videoSrc}
        autoPlay
        muted
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        aria-hidden="true"
        onCanPlay={handleCanPlay}
        onPlaying={handlePlaying}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={handleError}
        className="lt-intro-video h-full w-full object-cover select-none pointer-events-none"
      />
    </div>
  );
};
