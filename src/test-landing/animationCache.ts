import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'cf_lt_anim_cache_v1';
const playedSet = new Set<string>();
let storageHydrated = false;
let fontsReadyPromise: Promise<void> | null = null;

function hydrateCache(): void {
  if (storageHydrated || typeof window === 'undefined') return;
  storageHydrated = true;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (typeof item === 'string') playedSet.add(item);
      }
    }
  } catch {
    // Ignore storage access errors in restricted/private contexts.
  }
}

/**
 * Returns whether a keyed one-shot entrance animation has already played this session.
 */
export function hasPlayedAnimation(key?: string): boolean {
  if (!key) return false;
  hydrateCache();
  return playedSet.has(key);
}

/**
 * Marks a one-shot animation key as completed so future mounts skip re-playing it.
 */
export function markAnimationPlayed(key?: string): void {
  if (!key) return;
  hydrateCache();
  if (playedSet.has(key)) return;
  playedSet.add(key);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...playedSet]));
  } catch {
    // Ignore storage quota/access errors.
  }
}

/**
 * Resolves once web fonts finish loading so layout measurements stay jitter-free.
 */
export function waitForFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return Promise.resolve();
  }
  if (!fontsReadyPromise) {
    fontsReadyPromise = document.fonts.ready.then(() => undefined).catch(() => undefined);
  }
  return fontsReadyPromise;
}

export interface CachedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Measures and caches child element rects inside a relative container once after
 * fonts settle and on resize, avoiding synchronous reflow during hover/transitions.
 */
export function useCachedChildRects(
  containerRef: React.RefObject<HTMLElement | null>,
  itemCount: number
) {
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const [rects, setRects] = useState<CachedRect[]>([]);

  const measureAll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const parentBox = container.getBoundingClientRect();
    const next: CachedRect[] = [];
    for (let i = 0; i < itemCount; i += 1) {
      const el = itemRefs.current[i];
      if (!el) continue;
      const box = el.getBoundingClientRect();
      next[i] = {
        x: Math.round((box.left - parentBox.left) * 10) / 10,
        y: Math.round((box.top - parentBox.top) * 10) / 10,
        width: Math.round(box.width * 10) / 10,
        height: Math.round(box.height * 10) / 10,
      };
    }
    setRects(next);
  }, [containerRef, itemCount]);

  useEffect(() => {
    let active = true;
    waitForFontsReady().then(() => {
      if (active) requestAnimationFrame(measureAll);
    });

    const container = containerRef.current;
    let resizeRaf = 0;
    const scheduleMeasure = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (active) measureAll();
      });
    };
    const observer =
      typeof ResizeObserver !== 'undefined' && container
        ? new ResizeObserver(scheduleMeasure)
        : null;
    if (observer && container) observer.observe(container);
    window.addEventListener('resize', scheduleMeasure);

    return () => {
      active = false;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [containerRef, measureAll]);

  const setItemRef = useCallback(
    (index: number) => (el: HTMLElement | null) => {
      itemRefs.current[index] = el;
    },
    []
  );

  return { rects, setItemRef };
}

/**
 * Tracks whether a target section is visible in viewport and tab is active so
 * offscreen animations pause cleanly and free frame budget for active sections.
 */
export function useActiveInViewport(
  ref: React.RefObject<HTMLElement | null>,
  rootMargin = '0px'
): boolean {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible'
  );

  useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView && tabVisible;
}
