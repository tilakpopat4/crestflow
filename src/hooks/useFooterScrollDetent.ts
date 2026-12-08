import React, { useCallback, useEffect, useRef, useState } from 'react';

interface UseFooterScrollDetentOptions {
  /** Resets scroll position and re-locks the footer whenever this key changes (e.g. active route). */
  resetKey?: string;
  /** Respects prefers-reduced-motion when smoothly revealing or scrolling to top. */
  reducedMotion?: boolean;
  /** Cumulative excess downward wheel delta (px) required at bottom before revealing the footer. */
  wheelUnlockThreshold?: number;
  /** Upward touch pull distance (px) at bottom required before revealing the footer. */
  touchUnlockThreshold?: number;
}

const INERTIA_PAUSE_MS = 160;
const LANDING_SETTLE_MS = 280;
const EXCESS_DECAY_MS = 450;

/**
 * Checks whether an element between the event target and scroll root can still scroll downward.
 */
function hasScrollableVerticalAncestor(target: EventTarget | null, stopAt: HTMLElement): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== stopAt) {
    if (node.scrollHeight > node.clientHeight + 2) {
      const style = window.getComputedStyle(node);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        const remaining = node.scrollHeight - node.clientHeight - node.scrollTop;
        if (remaining > 2) return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Adds a tactile scroll detent at the bottom of main page content so normal scrolling
 * and trackpad inertia stop cleanly at the page end; only intentional excess downward
 * scrolling unlocks and smoothly reveals the sticky curtain footer.
 */
export function useFooterScrollDetent({
  resetKey,
  reducedMotion = false,
  wheelUnlockThreshold = 160,
  touchUnlockThreshold = 65,
}: UseFooterScrollDetentOptions = {}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [footerRevealed, setFooterRevealed] = useState(false);

  const revealedRef = useRef(false);
  const hasEnteredFooterRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const lastScrollMoveAtRef = useRef(0);
  const lastWheelAtRef = useRef(0);
  const prevWheelDeltaRef = useRef(0);
  const blockedByInertiaRef = useRef(false);
  const excessWheelRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const startedTouchAtBottomRef = useRef(false);

  useEffect(() => {
    revealedRef.current = footerRevealed;
  }, [footerRevealed]);

  // Reset scroll position and re-arm the bottom detent on route change
  useEffect(() => {
    setFooterRevealed(false);
    revealedRef.current = false;
    hasEnteredFooterRef.current = false;
    excessWheelRef.current = 0;
    blockedByInertiaRef.current = false;
    lastScrollTopRef.current = 0;
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  const getContentEnd = useCallback(() => {
    const container = scrollContainerRef.current;
    const content = contentRef.current;
    if (!container || !content) return 0;
    return Math.max(0, content.offsetHeight - container.clientHeight);
  }, []);

  // Once unlocked, smoothly glide the content curtain up to uncover the sticky footer
  useEffect(() => {
    if (!footerRevealed) return;
    hasEnteredFooterRef.current = false;
    const frameId = requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const targetTop = Math.max(0, container.scrollHeight - container.clientHeight);
      container.scrollTo({
        top: targetTop,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frameId);
  }, [footerRevealed, reducedMotion]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const unlockFooter = () => {
      excessWheelRef.current = 0;
      blockedByInertiaRef.current = false;
      revealedRef.current = true;
      setFooterRevealed(true);
    };

    const handleScroll = () => {
      const now = performance.now();
      const top = container.scrollTop;
      const contentEnd = getContentEnd();

      if (Math.abs(top - lastScrollTopRef.current) > 0.5) {
        lastScrollMoveAtRef.current = now;
        // Landing at the bottom from higher up arms the inertia guard
        if (!revealedRef.current && top >= contentEnd - 2 && lastScrollTopRef.current < contentEnd - 2) {
          blockedByInertiaRef.current = true;
          excessWheelRef.current = 0;
        }
        lastScrollTopRef.current = top;
      }

      if (revealedRef.current) {
        if (top > contentEnd + 12) {
          hasEnteredFooterRef.current = true;
        } else if (hasEnteredFooterRef.current && top <= contentEnd + 2) {
          // Curtain closed back over footer — quietly re-arm the detent with zero jump
          hasEnteredFooterRef.current = false;
          revealedRef.current = false;
          excessWheelRef.current = 0;
          setFooterRevealed(false);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      const deltaPx =
        e.deltaMode === 1
          ? e.deltaY * 32
          : e.deltaMode === 2
          ? e.deltaY * container.clientHeight
          : e.deltaY;

      if (revealedRef.current) {
        // If user scrolls upward while opening, allow immediate re-lock once back at contentEnd
        if (deltaPx < 0) hasEnteredFooterRef.current = true;
        return;
      }
      if (deltaPx <= 0) {
        excessWheelRef.current = 0;
        blockedByInertiaRef.current = false;
        return;
      }
      if (hasScrollableVerticalAncestor(e.target, container)) return;

      const contentEnd = getContentEnd();
      const isAtBottom = container.scrollTop >= contentEnd - 2;
      if (!isAtBottom) {
        excessWheelRef.current = 0;
        return;
      }

      const now = performance.now();
      const sinceLastWheel = now - lastWheelAtRef.current;
      const sinceLastMove = now - lastScrollMoveAtRef.current;
      const prevDelta = prevWheelDeltaRef.current;

      lastWheelAtRef.current = now;
      prevWheelDeltaRef.current = deltaPx;

      // Absorb trailing trackpad momentum right after hitting the page bottom
      if (blockedByInertiaRef.current) {
        const pausedAfterLanding = sinceLastWheel >= INERTIA_PAUSE_MS && sinceLastMove >= LANDING_SETTLE_MS;
        const freshStrongPush = sinceLastMove >= 140 && deltaPx > prevDelta * 1.35 && deltaPx >= 24;
        const sustainedManualWheel = sinceLastMove >= 320 && deltaPx >= 60 && deltaPx >= prevDelta * 0.9;
        if (!pausedAfterLanding && !freshStrongPush && !sustainedManualWheel) return;
        blockedByInertiaRef.current = false;
      }

      // Reset stale micro-scrolls after a short idle pause
      if (sinceLastWheel > EXCESS_DECAY_MS) {
        excessWheelRef.current = 0;
      }

      excessWheelRef.current += deltaPx;
      if (excessWheelRef.current >= wheelUnlockThreshold) {
        unlockFooter();
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (revealedRef.current || e.touches.length !== 1) {
        touchStartYRef.current = null;
        return;
      }
      const contentEnd = getContentEnd();
      startedTouchAtBottomRef.current = container.scrollTop >= contentEnd - 2;
      touchStartYRef.current = e.touches[0].clientY;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (revealedRef.current || !startedTouchAtBottomRef.current || touchStartYRef.current === null || e.touches.length !== 1) {
        return;
      }
      const pullUpDistance = touchStartYRef.current - e.touches[0].clientY;
      if (pullUpDistance >= touchUnlockThreshold) {
        touchStartYRef.current = null;
        startedTouchAtBottomRef.current = false;
        unlockFooter();
      }
    };

    const handleTouchEnd = () => {
      touchStartYRef.current = null;
      startedTouchAtBottomRef.current = false;
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    container.addEventListener('wheel', handleWheel, { passive: true });
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: true });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener('scroll', handleScroll);
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [getContentEnd, touchUnlockThreshold, wheelUnlockThreshold]);

  const handleScrollTop = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      hasEnteredFooterRef.current = true;
      scrollContainerRef.current?.scrollTo({
        top: 0,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion],
  );

  return {
    scrollContainerRef,
    contentRef,
    footerRevealed,
    handleScrollTop,
  };
}
