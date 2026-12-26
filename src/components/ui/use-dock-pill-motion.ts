import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import {
  animate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';

export const DOCK_SPRING = {
  type: 'spring',
  stiffness: 360,
  damping: 32,
  mass: 0.65,
} as const;

export const HOVER_SPRING = { stiffness: 520, damping: 38, mass: 0.5 };
const EASE_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

/**
 * Measures an element's edges inside its track container in unscaled layout
 * pixels so initial mount springs (scale < 1) never corrupt clip-path coords.
 */
function measureRelativeEdges(box: HTMLDivElement, el: HTMLElement) {
  const boxWidth = box.offsetWidth;
  const boxHeight = box.offsetHeight;
  if (!boxWidth || !boxHeight) return null;

  const boxRect = box.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  const scaleX = boxRect.width ? boxRect.width / boxWidth : 1;
  const scaleY = boxRect.height ? boxRect.height / boxHeight : 1;

  const left = Math.max(0, (elRect.left - boxRect.left) / scaleX);
  const right = Math.max(0, (boxRect.right - elRect.right) / scaleX);
  const top = Math.max(0, (elRect.top - boxRect.top) / scaleY);
  const bottom = Math.max(0, (boxRect.bottom - elRect.bottom) / scaleY);

  return { left, right, top, bottom };
}

/**
 * Drives the dual-layer asymmetric clipPath active pill and continuous GPU
 * hover highlight pill across dock items without reload glitches or drift.
 */
export function useDockPillMotion<T extends string>(
  trackRef: RefObject<HTMLDivElement | null>,
  activeId: T,
  hoveredId: T | null,
  isCollapsed: boolean,
) {
  const reduced = useReducedMotion();

  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clipPath = useTransform(
    [l, r, t, b],
    ([left, right, top, bottom]) =>
      `inset(${top}px ${right}px ${bottom}px ${left}px round 999px)`,
  );
  const prevEdges = useRef<[number, number] | null>(null);

  const rawHx = useMotionValue(0);
  const rawHw = useMotionValue(0);
  const rawHo = useMotionValue(0);
  const hx = useSpring(rawHx, HOVER_SPRING);
  const hw = useSpring(rawHw, HOVER_SPRING);
  const ho = useSpring(rawHo, { stiffness: 420, damping: 34, mass: 0.45 });
  const hoverMountedRef = useRef(false);

  const placeActivePill = useCallback(
    (animated: boolean) => {
      const box = trackRef.current;
      if (!box) return;
      const el = activeId
        ? box.querySelector<HTMLElement>(`[data-dock-tab="${activeId}"]`)
        : null;
      if (!el || !el.offsetWidth) {
        op.stop();
        animate(op, 0, { duration: 0.14 });
        prevEdges.current = null;
        return;
      }

      const edges = measureRelativeEdges(box, el);
      if (!edges) return;

      t.set(edges.top);
      b.set(edges.bottom);

      const prev = prevEdges.current;
      prevEdges.current = [edges.left, edges.right];

      // Always stop in-flight tweens before snapping or retargeting so a stale
      // animation can never overwrite a fresh resize / font-load measurement.
      l.stop();
      r.stop();

      if (!animated || reduced || !prev) {
        l.set(edges.left);
        r.set(edges.right);
        op.stop();
        if (prev || !animated) {
          op.set(1);
        } else {
          animate(op, 1, { duration: 0.16 });
        }
        return;
      }

      op.stop();
      animate(op, 1, { duration: 0.14 });
      const movingRight = edges.left > prev[0];
      animate(l, edges.left, {
        duration: movingRight ? 0.38 : 0.24,
        ease: movingRight ? IN_OUT : EASE_EXPO,
      });
      animate(r, edges.right, {
        duration: movingRight ? 0.24 : 0.38,
        ease: movingRight ? EASE_EXPO : IN_OUT,
      });
    },
    [trackRef, activeId, reduced, l, r, t, b, op],
  );

  // Initial placement & tab changes.
  useLayoutEffect(() => {
    if (!isCollapsed) placeActivePill(true);
  }, [isCollapsed, placeActivePill]);

  // Re-measure cleanly after web fonts (Allo) finish loading, on resize, and
  // whenever the track or active button dimensions shift.
  useEffect(() => {
    const box = trackRef.current;
    if (!box || isCollapsed) return;

    let cancelled = false;
    let rafId = 0;

    const scheduleSnap = () => {
      if (cancelled) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!cancelled) placeActivePill(false);
      });
    };

    let isInitialObserve = true;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (isInitialObserve) {
              isInitialObserve = false;
              return;
            }
            scheduleSnap();
          })
        : null;
    if (ro) {
      ro.observe(box);
      const activeEl = activeId
        ? box.querySelector<HTMLElement>(`[data-dock-tab="${activeId}"]`)
        : null;
      if (activeEl) ro.observe(activeEl);
    }

    const needsFontSnap =
      typeof document !== 'undefined' &&
      Boolean(document.fonts?.ready) &&
      document.fonts.status !== 'loaded';
    if (needsFontSnap) {
      document.fonts.ready.then(scheduleSnap).catch(() => {});
    }
    window.addEventListener('resize', scheduleSnap);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', scheduleSnap);
    };
  }, [trackRef, activeId, isCollapsed, placeActivePill]);

  useLayoutEffect(() => {
    const box = trackRef.current;
    if (!box || isCollapsed || !hoveredId || hoveredId === activeId || reduced) {
      rawHo.set(0);
      hoverMountedRef.current = false;
      return;
    }
    const el = box.querySelector<HTMLElement>(`[data-dock-tab="${hoveredId}"]`);
    if (!el || !el.offsetWidth) {
      rawHo.set(0);
      return;
    }
    const edges = measureRelativeEdges(box, el);
    if (!edges) return;
    const targetX = edges.left;
    const targetW = Math.max(0, box.offsetWidth - edges.left - edges.right);
    if (!hoverMountedRef.current) {
      hx.jump(targetX);
      hw.jump(targetW);
      hoverMountedRef.current = true;
    }
    rawHx.set(targetX);
    rawHw.set(targetW);
    rawHo.set(1);
  }, [trackRef, hoveredId, activeId, isCollapsed, reduced, hx, hw, rawHx, rawHw, rawHo]);

  return { reduced, clipPath, op, hx, hw, ho };
}
