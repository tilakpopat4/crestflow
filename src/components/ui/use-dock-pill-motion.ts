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
 * Drives the dual-layer asymmetric clipPath active pill and continuous GPU
 * hover highlight pill across dock items without cross-sibling unmount snaps.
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
        animate(op, 0, { duration: 0.14 });
        prevEdges.current = null;
        return;
      }

      const width = box.scrollWidth;
      const height = box.offsetHeight;
      const leftEdge = el.offsetLeft;
      const rightEdge = width - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(height - (el.offsetTop + el.offsetHeight));

      const prev = prevEdges.current;
      prevEdges.current = [leftEdge, rightEdge];

      if (!animated || reduced || !prev) {
        l.set(leftEdge);
        r.set(rightEdge);
        animate(op, 1, { duration: prev || !animated ? 0 : 0.18 });
        return;
      }

      animate(op, 1, { duration: 0.14 });
      const movingRight = leftEdge > prev[0];
      animate(l, leftEdge, {
        duration: movingRight ? 0.38 : 0.24,
        ease: movingRight ? IN_OUT : EASE_EXPO,
      });
      animate(r, rightEdge, {
        duration: movingRight ? 0.24 : 0.38,
        ease: movingRight ? EASE_EXPO : IN_OUT,
      });
    },
    [trackRef, activeId, reduced, l, r, t, b, op],
  );

  useLayoutEffect(() => {
    if (!isCollapsed) placeActivePill(true);
  }, [isCollapsed, placeActivePill]);

  useEffect(() => {
    const box = trackRef.current;
    if (!box || isCollapsed || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        placeActivePill(false);
      });
    });
    ro.observe(box);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [trackRef, isCollapsed, placeActivePill]);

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
    if (!hoverMountedRef.current) {
      hx.jump(el.offsetLeft);
      hw.jump(el.offsetWidth);
      hoverMountedRef.current = true;
    }
    rawHx.set(el.offsetLeft);
    rawHw.set(el.offsetWidth);
    rawHo.set(1);
  }, [trackRef, hoveredId, activeId, isCollapsed, reduced, hx, hw, rawHx, rawHw, rawHo]);

  return { reduced, clipPath, op, hx, hw, ho };
}
