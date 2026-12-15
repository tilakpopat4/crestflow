/**
 * Centralized instant scroll-to-top utility ensuring every page open, redirect,
 * reload, hash navigation, and browser Back/Forward transition starts at (0, 0).
 */

type CustomScrollResetter = () => void;

const customResetters = new Set<CustomScrollResetter>();
let scrollRestorationInitialized = false;

/**
 * Registers a custom scroll reset callback (such as GSAP ScrollSmoother) so
 * route transitions reset smooth scrollers without pulling GSAP into the main bundle.
 */
export function registerScrollResetter(resetter: CustomScrollResetter): () => void {
  customResetters.add(resetter);
  return () => {
    customResetters.delete(resetter);
  };
}

/**
 * Immediately resets window, document, custom smooth scrollers, and marked
 * primary scrollable page containers to the very top (0, 0) without animation.
 */
export function resetAllScrollPositions(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  } catch {
    window.scrollTo(0, 0);
  }

  document.documentElement.scrollTop = 0;
  document.documentElement.scrollLeft = 0;
  if (document.body) {
    document.body.scrollTop = 0;
    document.body.scrollLeft = 0;
  }

  customResetters.forEach((resetter) => {
    try {
      resetter();
    } catch {
      // Ignore detached scroller cleanup errors
    }
  });

  const scrollRoots = document.querySelectorAll<HTMLElement>('[data-scroll-root="true"]');
  scrollRoots.forEach((el) => {
    el.scrollTop = 0;
    el.scrollLeft = 0;
  });
}

/**
 * Runs an immediate scroll reset plus a post-paint animation-frame pass to
 * catch lazy-loaded views, Suspense reveals, and browser Back/Forward offsets.
 */
export function scheduleScrollReset(): void {
  resetAllScrollPositions();
  if (typeof window === 'undefined') return;
  window.requestAnimationFrame(() => {
    resetAllScrollPositions();
  });
}

/**
 * Locks browser history scroll restoration to manual and resets scroll on
 * bfcache/pageshow restores so reloaded or Back/Forward pages always start at top.
 */
export function initStrictScrollTopPolicy(): void {
  if (typeof window === 'undefined' || scrollRestorationInitialized) return;
  scrollRestorationInitialized = true;

  try {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  } catch {
    // Ignore history API errors in restricted environments
  }

  resetAllScrollPositions();

  window.addEventListener('pageshow', () => {
    scheduleScrollReset();
  });
}

/**
 * Smoothly scrolls the active workspace scroll container (and window fallback) to the top
 * editing space after state updates paint, and optionally focuses the editor element.
 */
export function scrollToEditTop(focusElementId?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const run = () => {
    const scrollRoots = document.querySelectorAll<HTMLElement>('[data-scroll-root="true"]');
    scrollRoots.forEach((el) => {
      try {
        el.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      } catch {
        el.scrollTop = 0;
      }
    });
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
    if (focusElementId) {
      document.getElementById(focusElementId)?.focus({ preventScroll: true });
    }
  };

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(run);
  });
}
