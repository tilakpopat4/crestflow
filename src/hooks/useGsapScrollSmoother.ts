import { useLayoutEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { registerScrollResetter, resetAllScrollPositions } from '../lib/scrollReset';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

export interface UseGsapScrollSmootherOptions {
  smooth?: number;
  resetKey?: unknown;
}

/**
 * Mounts GSAP ScrollSmoother on `#smooth-wrapper` + `#smooth-content` with dynamic
 * ResizeObserver height syncing, reduced-motion bypass, and route-change scroll resets.
 */
export function useGsapScrollSmoother(
  wrapperRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  { smooth = 0.55, resetKey }: UseGsapScrollSmootherOptions = {},
): void {
  const smootherRef = useRef<ScrollSmoother | null>(null);

  useLayoutEffect(() => {
    if (typeof window === 'undefined' || !wrapperRef.current || !contentRef.current) return;

    resetAllScrollPositions();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    let timerId = 0;
    const scheduleRefresh = () => {
      if (timerId) window.clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
      timerId = window.setTimeout(() => {
        timerId = 0;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          ScrollTrigger.refresh();
        });
      }, 0);
    };

    const ctx = gsap.context(() => {
      smootherRef.current = ScrollSmoother.create({
        wrapper: wrapperRef.current!,
        content: contentRef.current!,
        smooth,
        effects: true,
        smoothTouch: false,
        normalizeScroll: false,
        ignoreMobileResize: true,
        autoResize: false,
      });
      smootherRef.current.scrollTop(0);
    }, wrapperRef);

    const unregisterResetter = registerScrollResetter(() => {
      smootherRef.current?.scrollTop(0);
    });

    let lastHeight = Math.round(contentRef.current.getBoundingClientRect().height);
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const nextHeight = Math.round(
              entries[0]?.contentRect.height ?? contentRef.current?.getBoundingClientRect().height ?? 0,
            );
            if (nextHeight === lastHeight) return;
            lastHeight = nextHeight;
            scheduleRefresh();
          })
        : null;
    ro?.observe(contentRef.current);

    void document.fonts?.ready.then(() => {
      scheduleRefresh();
    });

    return () => {
      if (timerId) window.clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      unregisterResetter();
      smootherRef.current?.scrollTop(0);
      smootherRef.current = null;
      ctx.revert();
      resetAllScrollPositions();
    };
  }, [wrapperRef, contentRef, smooth]);

  useLayoutEffect(() => {
    smootherRef.current?.scrollTop(0);
    if (typeof window === 'undefined') return;
    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(rafId);
  }, [resetKey]);
}
