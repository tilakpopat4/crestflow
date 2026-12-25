import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Play } from 'lucide-react';
import { useActiveInViewport } from '../../test-landing/animationCache';
import { isImageDecodedInCache } from '../portfolio/portfolioFrameCache';

export interface SwiperVideoItem {
  id: string;
  title: string;
  subtitle?: string;
  image: string;
  fallbackImage?: string;
  isPortrait?: boolean;
  hasTrailer?: boolean;
}

export interface VideoCoverflowScrollHandle {
  consumeWheel: (delta: number) => 'consumed' | 'next' | 'prev';
  canExit: (dir: 'next' | 'prev') => boolean;
  step: (dir: 1 | -1) => void;
}

export interface SwiperVideoCoverflowProps {
  items: SwiperVideoItem[];
  initialIndex?: number;
  dark?: boolean;
  kind?: 'video' | 'image';
  label?: string;
  /** Pauses the ticker cleanly while a full-screen buffer/loader overlay is visible. */
  paused?: boolean;
  /** Pauses the ticker cleanly while the parent full-viewport scene is offscreen. */
  activeScene?: boolean;
  /** When true, disables infinite looping, starts at index 0, and advances slowly via scroll only. */
  finite?: boolean;
  /** Fired (with cooldown) when the user advances forward after seeing every reel. */
  onReachedEnd?: () => void;
  /** Fired (with cooldown) when the user scrolls up/back from the initial reel state. */
  onReachedStart?: () => void;
  /** Optional lightweight notification when unique seen count increments. */
  onProgressChange?: (seen: number, total: number) => void;
  /** Optional imperative handle so the parent stage routes ALL wheel/key/swipe events through this coverflow. */
  controlRef?: React.MutableRefObject<VideoCoverflowScrollHandle | null>;
  className?: string;
  onOpen?: (item: SwiperVideoItem) => void;
  onWarm?: (item: SwiperVideoItem) => void;
  onOrientationDetected?: (id: string, isPortrait: boolean) => void;
}

const stackedCoverflowStyles = `
.cf-ring-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  height: 560px;
  font-family: "Allo", "Inter", ui-sans-serif, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  outline: none;
}
@media (max-width: 639px) {
  .cf-ring-wrap {
    height: 332px;
  }
}
.cf-ring-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  perspective: 1350px;
  transform-style: preserve-3d;
  touch-action: pan-y;
  user-select: none;
  cursor: default;
  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 5%, #000 95%, transparent 100%);
  mask-image: linear-gradient(to right, transparent 0%, #000 5%, #000 95%, transparent 100%);
}
.cf-ring-stage[data-finite="false"] {
  cursor: grab;
}
.cf-ring-stage[data-dragging="true"] {
  cursor: grabbing;
}
.cf-ring-card {
  position: absolute;
  top: 50%;
  left: 50%;
  padding: 0;
  border: 0;
  border-radius: 22px;
  overflow: hidden;
  background: #131318;
  contain: layout style paint;
  cursor: default;
  user-select: none;
  transform-origin: center center;
  backface-visibility: hidden;
  box-shadow: 0 22px 44px rgba(0, 0, 0, 0.28);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.cf-ring-stage[data-finite="false"] .cf-ring-card,
.cf-ring-card[data-active="true"] {
  cursor: pointer;
}
.cf-ring-card[data-active="true"] {
  box-shadow: 0 32px 68px rgba(0, 0, 0, 0.48);
}
.cf-ring-card:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 4px;
}
.cf-ring-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
  transition: opacity 0.26s cubic-bezier(0.23, 1, 0.32, 1), transform 0.36s cubic-bezier(0.23, 1, 0.32, 1);
}
@media (hover: hover) and (pointer: fine) {
  .cf-ring-card[data-active="true"]:hover .cf-ring-img {
    transform: scale(1.03);
  }
}
.cf-ring-card[data-active="true"]:active .cf-ring-img {
  transform: scale(0.985);
}
.cf-ring-shimmer {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, #18181f 25%, #25252f 45%, #18181f 65%);
  background-size: 200% 100%;
  animation: cf-ring-shimmer 1.35s ease-in-out infinite;
  pointer-events: none;
}
@keyframes cf-ring-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
.cf-ring-shade {
  position: absolute;
  inset: 0;
  background: #0B0B0E;
  pointer-events: none;
}
.cf-ring-watch {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
  border-radius: 9999px;
  padding: 8px 15px;
  background: rgba(11, 11, 14, 0.80);
  color: #F7F7F8;
  border: 1px solid rgba(255, 255, 255, 0.20);
  font-size: 11.5px;
  font-weight: 600;
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.2s cubic-bezier(0.23, 1, 0.32, 1),
    background-color 0.18s cubic-bezier(0.23, 1, 0.32, 1),
    color 0.18s cubic-bezier(0.23, 1, 0.32, 1);
}
.cf-ring-card[data-active="true"] .cf-ring-watch {
  opacity: 1;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
@media (hover: hover) and (pointer: fine) {
  .cf-ring-card[data-active="true"]:hover .cf-ring-watch {
    background: #F7F7F8;
    color: #0B0B0E;
    border-color: #F7F7F8;
  }
}
.cf-ring-footer {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding-top: 8px;
  overflow: hidden;
}
.cf-ring-title {
  margin: 0;
  text-align: center;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.025em;
}
@media (max-width: 639px) {
  .cf-ring-title {
    font-size: 16.5px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cf-ring-img,
  .cf-ring-watch {
    transition: none !important;
  }
  .cf-ring-shimmer {
    animation: none !important;
  }
}
`;

const smoothstep = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/**
 * 3D stacked coverflow powered by sleep-on-settle GSAP `gsap.ticker`.
 * Supports both finite scroll-only mode (starting at index 0, clamping `[0, n - 1]`)
 * and optional looped mode. Defers pointer capture until real horizontal drag starts
 * and guarantees drag/cursor state resets cleanly on cancel, lost capture, or blur.
 */
export const SwiperVideoCoverflow: React.FC<SwiperVideoCoverflowProps> = ({
  items,
  initialIndex = 0,
  dark = false,
  kind = 'video',
  label = 'Video showcase carousel',
  paused = false,
  activeScene = true,
  finite = false,
  onReachedEnd,
  onReachedStart,
  onProgressChange,
  controlRef,
  className = '',
  onOpen,
  onWarm,
  onOrientationDetected,
}) => {
  const hasControlRef = Boolean(controlRef);
  const reducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const shadeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lastSizeRef = useRef<Array<{ w: number; h: number }>>([]);
  const lastStyleRef = useRef<
    Array<{ z: string; op: string; pe: string; sh: string; tf: string }>
  >([]);
  const stageSizeRef = useRef({ w: 1200, h: 516 });
  const dirtyRef = useRef(true);
  const activeInView = useActiveInViewport(stageRef, '180px');

  const clampedInitial = finite
    ? 0
    : items.length > 0
      ? Math.min(Math.max(0, initialIndex), items.length - 1)
      : 0;

  const [activeIndex, setActiveIndex] = useState(clampedInitial);
  const [dragging, setDragging] = useState(false);
  const [usedFallback, setUsedFallback] = useState<Record<string, boolean>>({});
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const item of items) {
      if (isImageDecodedInCache(item.image)) initial[item.image] = true;
    }
    return initial;
  });
  const [detectedOrientations, setDetectedOrientations] = useState<
    Record<string, 'portrait' | 'landscape'>
  >({});

  // Continuous slot-space camera (in slide index units) for zero-re-render 60–120fps stacked motion.
  const camRef = useRef({ pos: clampedInitial, target: clampedInitial });
  const activeRef = useRef(clampedInitial);
  const snapTimerRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startPos: number;
    lastX: number;
    lastT: number;
    vx: number;
    moved: boolean;
    stepPx: number;
  }>({
    active: false,
    startX: 0,
    startPos: clampedInitial,
    lastX: 0,
    lastT: 0,
    vx: 0,
    moved: false,
    stepPx: 260,
  });

  // Track which items are portrait vs landscape without re-running the ticker effect.
  const orientationFlags = useMemo(
    () =>
      items.map((item) => {
        const detected = detectedOrientations[item.id];
        if (detected) return detected === 'portrait';
        return Boolean(item.isPortrait);
      }),
    [items, detectedOrientations],
  );
  const orientationRef = useRef<boolean[]>(orientationFlags);
  orientationRef.current = orientationFlags;
  dirtyRef.current = true;

  const itemCountRef = useRef(items.length);
  itemCountRef.current = items.length;
  const finiteRef = useRef(finite);
  finiteRef.current = finite;

  const visitedRef = useRef<Set<number>>(new Set([clampedInitial]));
  const lastBoundaryAtRef = useRef(0);
  const startWheelAccumRef = useRef(0);
  const endWheelAccumRef = useRef(0);
  const wheelAccumResetRef = useRef(0);
  const wakeTickRef = useRef<(() => void) | null>(null);
  const onReachedEndRef = useRef(onReachedEnd);
  const onReachedStartRef = useRef(onReachedStart);
  const onProgressChangeRef = useRef(onProgressChange);
  onReachedEndRef.current = onReachedEnd;
  onReachedStartRef.current = onReachedStart;
  onProgressChangeRef.current = onProgressChange;

  const recordVisited = useCallback((idx: number) => {
    const n = itemCountRef.current;
    if (n <= 0) return;
    const prevSize = visitedRef.current.size;
    if (finiteRef.current) {
      // Sequential finite deck: reaching index `idx` means every earlier slot has been passed.
      const limit = Math.min(n - 1, Math.max(0, idx));
      for (let k = 0; k <= limit; k++) visitedRef.current.add(k);
    } else {
      visitedRef.current.add(idx);
    }
    if (visitedRef.current.size !== prevSize) {
      onProgressChangeRef.current?.(visitedRef.current.size, n);
    }
  }, []);

  const tryEmitBoundary = useCallback((kind: 'end' | 'start') => {
    const cb = kind === 'end' ? onReachedEndRef.current : onReachedStartRef.current;
    if (!cb) return false;
    const now = performance.now();
    if (now - lastBoundaryAtRef.current < 520) return false;
    lastBoundaryAtRef.current = now;
    endWheelAccumRef.current = 0;
    startWheelAccumRef.current = 0;
    cb();
    return true;
  }, []);

  useEffect(() => {
    visitedRef.current = new Set([clampedInitial]);
    onProgressChangeRef.current?.(items.length > 0 ? 1 : 0, items.length);
  }, [items.length, clampedInitial]);

  useEffect(() => {
    recordVisited(activeIndex);
  }, [activeIndex, recordVisited]);

  const wrapIndex = useCallback((raw: number) => {
    const n = itemCountRef.current;
    if (n <= 0) return 0;
    if (finiteRef.current) return Math.min(Math.max(0, Math.round(raw)), n - 1);
    return ((Math.round(raw) % n) + n) % n;
  }, []);

  const scheduleSnap = useCallback(
    (delayMs = 210) => {
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(() => {
        const n = itemCountRef.current;
        const raw = Math.round(camRef.current.target);
        const snapped = finiteRef.current && n > 0 ? Math.min(Math.max(0, raw), n - 1) : raw;
        camRef.current.target = snapped;
        const idx = wrapIndex(snapped);
        if (activeRef.current !== idx) {
          activeRef.current = idx;
          setActiveIndex(idx);
        }
      }, delayMs);
    },
    [wrapIndex],
  );

  const stepBy = useCallback(
    (delta: number) => {
      const n = itemCountRef.current;
      if (n === 0) return;
      if (finiteRef.current) {
        const cur = Math.round(camRef.current.target);
        if (delta > 0 && cur >= n - 1 && onReachedEndRef.current) {
          tryEmitBoundary('end');
          return;
        }
        if (delta < 0 && cur <= 0 && onReachedStartRef.current) {
          tryEmitBoundary('start');
          return;
        }
        if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
        const next = Math.min(Math.max(0, cur + delta), n - 1);
        camRef.current.target = next;
        activeRef.current = next;
        recordVisited(next);
        setActiveIndex(next);
        wakeTickRef.current?.();
        return;
      }
      if (delta > 0 && visitedRef.current.size >= n && onReachedEndRef.current) {
        tryEmitBoundary('end');
        return;
      }
      if (delta < 0 && visitedRef.current.size <= 1 && Math.round(camRef.current.target) <= clampedInitial && onReachedStartRef.current) {
        tryEmitBoundary('start');
        return;
      }
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
      const next = Math.round(camRef.current.target) + delta;
      camRef.current.target = next;
      const idx = wrapIndex(next);
      activeRef.current = idx;
      recordVisited(idx);
      setActiveIndex(idx);
      wakeTickRef.current?.();
    },
    [wrapIndex, clampedInitial, recordVisited, tryEmitBoundary],
  );

  const focusIndex = useCallback((idx: number) => {
    const n = itemCountRef.current;
    if (n === 0 || idx < 0 || idx >= n) return;
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    if (finiteRef.current) {
      camRef.current.target = idx;
      activeRef.current = idx;
      recordVisited(idx);
      setActiveIndex(idx);
      wakeTickRef.current?.();
      return;
    }
    const current = Math.round(camRef.current.pos);
    const shortest = gsap.utils.wrap(-n / 2, n / 2, idx - current);
    camRef.current.target = current + Math.round(shortest);
    activeRef.current = idx;
    setActiveIndex(idx);
    wakeTickRef.current?.();
  }, [recordVisited]);

  // Main 60–120fps GSAP ticker loop: cached ResizeObserver dims, sleep-on-settle, zero redundant writes.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stageSizeRef.current = {
      w: stage.clientWidth || 1200,
      h: stage.clientHeight || 516,
    };
    dirtyRef.current = true;

    let ticking = false;

    const stopTick = () => {
      if (!ticking) return;
      ticking = false;
      gsap.ticker.remove(tick);
    };

    const wakeTick = () => {
      if (!activeInView || paused || !activeScene || ticking) return;
      ticking = true;
      gsap.ticker.add(tick);
    };
    wakeTickRef.current = wakeTick;

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      stageSizeRef.current = { w: rect.width, h: rect.height };
      dirtyRef.current = true;
      wakeTick();
    });
    ro.observe(stage);

    const tick = () => {
      if (!activeInView || paused || !activeScene) {
        stopTick();
        return;
      }

      const n = itemCountRef.current;
      if (!n) {
        stopTick();
        return;
      }

      const diff = camRef.current.target - camRef.current.pos;
      const isMoving = Math.abs(diff) >= 0.0008;
      if (!isMoving && !dragRef.current.active && !dirtyRef.current) {
        stopTick();
        return;
      }

      const isFiniteMode = finiteRef.current;
      const lerp = reduced ? 1 : dragRef.current.active ? 0.34 : isFiniteMode ? 0.068 : 0.135;
      camRef.current.pos += isMoving ? diff * lerp : diff;
      if (isFiniteMode) {
        camRef.current.pos = Math.min(Math.max(0, camRef.current.pos), Math.max(0, n - 1));
      }
      dirtyRef.current = false;

      const { w: stageW, h: stageH } = stageSizeRef.current;
      const isNarrow = stageW < 640;

      // Responsive 5-card 3D stacked coverflow: desktop (>= 640px) completely untouched; phone (< 640px) balanced for both portrait & 16:9.
      const wingW = isNarrow
        ? Math.round(Math.min(138, Math.max(108, stageW * 0.35), (stageH - 44) / 1.48))
        : Math.round(Math.min(288, Math.max(150, stageW * 0.24), (stageH - 48) / 1.5));
      const wingH = Math.round(wingW * 1.48);

      const portraitActiveW = isNarrow
        ? Math.round(Math.min(194, stageW * 0.55, (stageH - 20) / 1.5))
        : Math.round(Math.min(wingW * 1.12, (stageH - 22) / 1.5));
      const portraitActiveH = Math.round(
        Math.min(portraitActiveW * 1.5, stageH - (isNarrow ? 16 : 18)),
      );

      const landActiveW = isNarrow
        ? Math.round(Math.min(256, stageW * 0.72, (stageH - 32) * (16 / 9)))
        : Math.round(Math.min(680, stageW * 0.58, (stageH - 40) * (16 / 9)));
      const landActiveH = Math.round(landActiveW / (16 / 9));

      // Blend step1 smoothly by how landscape the currently centered card is.
      const pos = camRef.current.pos;
      let centerLandBlend = 0;
      for (let i = 0; i < n; i++) {
        const d = isFiniteMode ? i - pos : gsap.utils.wrap(-n / 2, n / 2, i - pos);
        const absD = Math.abs(d);
        if (absD < 1 && !orientationRef.current[i]) {
          centerLandBlend = Math.max(centerLandBlend, smoothstep(1 - absD));
        }
      }

      // On phones, taper wing height smoothly to match a centered 16:9 video so wings never poke out above/below it.
      const phoneWingH =
        wingH + (Math.round(landActiveH * 0.96) - wingH) * centerLandBlend;
      const effWingH = isNarrow ? phoneWingH : wingH;

      const activeHalfW =
        portraitActiveW / 2 + (landActiveW / 2 - portraitActiveW / 2) * centerLandBlend;
      // Tuck inner ±1 and outer ±2 wings snugly behind center so all 5 stacked cards show cleanly on both desktop & phone.
      const step1 = isNarrow
        ? Math.max(wingW * 0.58, activeHalfW * (centerLandBlend > 0.3 ? 0.80 : 0.78))
        : activeHalfW + wingW * (centerLandBlend > 0.3 ? 0.14 : 0.24);
      const step2 = isNarrow
        ? wingW * (centerLandBlend > 0.3 ? 0.24 : 0.32)
        : wingW * (centerLandBlend > 0.3 ? 0.52 : 0.58);
      dragRef.current.stepPx = isNarrow ? Math.max(92, step1) : step1;

      const halfN = n / 2;
      let closestIdx = activeRef.current;
      let closestAbs = Infinity;

      for (let i = 0; i < n; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const d = isFiniteMode ? i - pos : gsap.utils.wrap(-halfN, halfN, i - pos);
        const absD = Math.abs(d);
        const sign = d < 0 ? -1 : 1;

        if (absD < closestAbs) {
          closestAbs = absD;
          closestIdx = i;
        }

        // Non-linear stacked X fan: ±1 tucked behind center, ±2 stacked behind ±1.
        const x =
          absD <= 1 ? d * step1 : sign * (step1 + (absD - 1) * step2);

        const isPortrait = orientationRef.current[i];
        const activeBlend = absD < 1 ? smoothstep(1 - absD) : 0;

        const targetW = isPortrait
          ? wingW + (portraitActiveW - wingW) * activeBlend
          : wingW + (landActiveW - wingW) * activeBlend;
        const targetH = isPortrait
          ? effWingH + (portraitActiveH - effWingH) * activeBlend
          : effWingH + (landActiveH - effWingH) * activeBlend;

        const prevSize = lastSizeRef.current[i];
        if (!prevSize || Math.abs(prevSize.w - targetW) > 1 || Math.abs(prevSize.h - targetH) > 1) {
          lastSizeRef.current[i] = { w: targetW, h: targetH };
          el.style.width = `${targetW.toFixed(1)}px`;
          el.style.height = `${targetH.toFixed(1)}px`;
        }

        const clampedD = Math.min(absD, 3);
        const z = -clampedD * (isNarrow ? 108 : 118);
        const rotY = -gsap.utils.clamp(-30, 30, d * 21);
        const scale = 1 - Math.min(absD, 2.5) * (isNarrow ? 0.115 : 0.085);
        const liftY = activeBlend * -4;

        // Show up to 2–3 stacked wings cleanly; in finite mode show up to 3 upcoming right cards on desktop.
        const maxVisible = isFiniteMode ? (isNarrow ? 2.1 : 3.2) : Math.min(2, halfN - 0.15);
        const wingFade =
          absD <= maxVisible
            ? 1
            : Math.max(0, 1 - (absD - maxVisible) / 0.55);
        const opacity = (1 - Math.min(absD, 2) * 0.06) * wingFade;

        const nextTf = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${liftY.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        const nextOp = opacity.toFixed(3);
        const nextZ = String(100 - Math.round(absD * 20));
        const nextPe = opacity < 0.1 ? 'none' : 'auto';
        const nextSh = (Math.min(absD, 2.2) * 0.2).toFixed(3);

        const prevStyle = lastStyleRef.current[i];
        if (!prevStyle || prevStyle.tf !== nextTf) {
          el.style.transform = nextTf;
        }
        if (!prevStyle || prevStyle.op !== nextOp) {
          el.style.opacity = nextOp;
        }
        if (!prevStyle || prevStyle.z !== nextZ) {
          el.style.zIndex = nextZ;
        }
        if (!prevStyle || prevStyle.pe !== nextPe) {
          el.style.pointerEvents = nextPe;
        }

        const shade = shadeRefs.current[i];
        if (shade && (!prevStyle || prevStyle.sh !== nextSh)) {
          shade.style.opacity = nextSh;
        }

        lastStyleRef.current[i] = {
          tf: nextTf,
          op: nextOp,
          z: nextZ,
          pe: nextPe,
          sh: nextSh,
        };
      }

      if (closestIdx !== activeRef.current && !dragRef.current.active && Math.abs(diff) < 0.35) {
        activeRef.current = closestIdx;
        recordVisited(closestIdx);
        setActiveIndex(closestIdx);
      }
    };

    // Always paint initial card positions once, then sleep until user input or resize.
    tick();
    const shouldTick = activeInView && !paused && activeScene;
    if (shouldTick && Math.abs(camRef.current.target - camRef.current.pos) >= 0.0008) {
      wakeTick();
    }

    return () => {
      stopTick();
      wakeTickRef.current = null;
      ro.disconnect();
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    };
  }, [activeInView, paused, activeScene, recordVisited]);

  // Unified wheel / stage-gating controller: ensures scrolling anywhere on the scene walks
  // through every video before unlocking Scene 3 (or returning to Scene 1).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || items.length < 1) return;

    const resetAccumSoon = () => {
      if (wheelAccumResetRef.current) window.clearTimeout(wheelAccumResetRef.current);
      wheelAccumResetRef.current = window.setTimeout(() => {
        endWheelAccumRef.current = 0;
        startWheelAccumRef.current = 0;
        wheelAccumResetRef.current = 0;
      }, 260);
    };

    const isAtEnd = () => {
      const n = items.length;
      if (n <= 1) return true;
      if (finiteRef.current) {
        // Key directly off settled position so fast scrolling past a middle card can never deadlock the last reel.
        return camRef.current.target >= n - 1 - 0.08 && camRef.current.pos >= n - 1 - 0.35;
      }
      return visitedRef.current.size >= n;
    };

    const isAtStart = () => {
      const n = items.length;
      if (n <= 1) return true;
      if (finiteRef.current) {
        return camRef.current.target <= 0.08 && camRef.current.pos <= 0.35;
      }
      return visitedRef.current.size <= 1 && Math.round(camRef.current.target) <= clampedInitial;
    };

    const consumeWheel = (rawDelta: number): 'consumed' | 'next' | 'prev' => {
      if (Math.abs(rawDelta) < 1) return 'consumed';
      const delta = Math.max(-190, Math.min(190, rawDelta));

      if (finiteRef.current) {
        if (delta > 0 && isAtEnd()) {
          endWheelAccumRef.current += delta;
          resetAccumSoon();
          if (endWheelAccumRef.current >= 64) {
            endWheelAccumRef.current = 0;
            return 'next';
          }
          return 'consumed';
        }
        if (delta < 0 && isAtStart()) {
          startWheelAccumRef.current += delta;
          resetAccumSoon();
          if (startWheelAccumRef.current <= -64) {
            startWheelAccumRef.current = 0;
            return 'prev';
          }
          return 'consumed';
        }
        if (items.length < 2) return 'consumed';
        endWheelAccumRef.current = 0;
        startWheelAccumRef.current = 0;
        if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
        // Slow, weighted left-to-right progression strictly within [0, items.length - 1].
        camRef.current.target = Math.min(
          Math.max(0, camRef.current.target + delta / 380),
          items.length - 1,
        );
        wakeTickRef.current?.();
        scheduleSnap(220);
        return 'consumed';
      }

      if (delta > 0 && isAtEnd()) {
        endWheelAccumRef.current += delta;
        resetAccumSoon();
        if (endWheelAccumRef.current >= 80) {
          endWheelAccumRef.current = 0;
          return 'next';
        }
        return 'consumed';
      }
      if (delta < 0 && isAtStart()) {
        startWheelAccumRef.current += delta;
        resetAccumSoon();
        if (startWheelAccumRef.current <= -90) {
          startWheelAccumRef.current = 0;
          return 'prev';
        }
        return 'consumed';
      }
      if (items.length < 2) return 'consumed';
      endWheelAccumRef.current = 0;
      startWheelAccumRef.current = 0;
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
      camRef.current.target += delta / 220;
      wakeTickRef.current?.();
      scheduleSnap(190);
      return 'consumed';
    };

    if (controlRef) {
      controlRef.current = {
        consumeWheel,
        canExit: (dir) => (dir === 'next' ? isAtEnd() : isAtStart()),
        step: (dir) => stepBy(dir),
      };
    }

    const handleWheel = (event: WheelEvent) => {
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      const rawDelta = absX > absY ? event.deltaX : event.deltaY;
      if (Math.abs(rawDelta) < 1) return;
      event.preventDefault();
      event.stopPropagation();
      const res = consumeWheel(rawDelta);
      if (res === 'next' && onReachedEndRef.current) tryEmitBoundary('end');
      else if (res === 'prev' && onReachedStartRef.current) tryEmitBoundary('start');
    };

    if (!hasControlRef) {
      stage.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      if (controlRef) controlRef.current = null;
      if (!hasControlRef) stage.removeEventListener('wheel', handleWheel);
      if (wheelAccumResetRef.current) window.clearTimeout(wheelAccumResetRef.current);
    };
  }, [items.length, scheduleSnap, clampedInitial, tryEmitBoundary, stepBy, controlRef, hasControlRef]);

  const resetDragState = useCallback(() => {
    dragRef.current.active = false;
    dragRef.current.moved = false;
    setDragging(false);
  }, []);

  // Ensure drag/grabbing cursor can never get stuck on tab blur or scene deactivation.
  useEffect(() => {
    if (!activeScene || paused) resetDragState();
  }, [activeScene, paused, resetDragState]);

  useEffect(() => {
    window.addEventListener('blur', resetDragState);
    return () => window.removeEventListener('blur', resetDragState);
  }, [resetDragState]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startPos: camRef.current.target,
      lastX: event.clientX,
      lastT: performance.now(),
      vx: 0,
      moved: false,
      stepPx: dragRef.current.stepPx || 260,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = event.clientX - d.startX;
    if (!d.moved) {
      if (Math.abs(dx) <= 6) return;
      d.moved = true;
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if capture is unavailable.
      }
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.vx = (event.clientX - d.lastX) / dt;
    d.lastX = event.clientX;
    d.lastT = now;
    const nextTarget = d.startPos - dx / Math.max(160, d.stepPx);
    camRef.current.target = finiteRef.current
      ? Math.min(Math.max(0, nextTarget), Math.max(0, itemCountRef.current - 1))
      : nextTarget;
    wakeTickRef.current?.();
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    setDragging(false);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors.
    }
    if (d.moved) {
      suppressClickUntilRef.current = performance.now() + 260;
      const momentumSlots = gsap.utils.clamp(-1.8, 1.8, (-d.vx * 240) / Math.max(160, d.stepPx));
      if (finiteRef.current) {
        const atEnd = camRef.current.target >= itemCountRef.current - 1 - 0.15;
        if (momentumSlots > 0.45 && atEnd && onReachedEndRef.current) {
          tryEmitBoundary('end');
          return;
        }
        const clamped = Math.min(
          Math.max(0, Math.round(camRef.current.target + momentumSlots)),
          Math.max(0, itemCountRef.current - 1),
        );
        camRef.current.target = clamped;
        activeRef.current = clamped;
        recordVisited(clamped);
        setActiveIndex(clamped);
        wakeTickRef.current?.();
        return;
      }
      if (momentumSlots > 0.45 && visitedRef.current.size >= itemCountRef.current && onReachedEndRef.current) {
        tryEmitBoundary('end');
        return;
      }
      const snapped = Math.round(camRef.current.target + momentumSlots);
      camRef.current.target = snapped;
      const idx = wrapIndex(snapped);
      activeRef.current = idx;
      recordVisited(idx);
      setActiveIndex(idx);
      wakeTickRef.current?.();
    }
  };

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const activeItem = items[safeIndex];
  if (!activeItem) return null;

  const titleColor = dark ? '#F7F7F8' : '#111111';

  return (
    <section
      className={`cf-ring-wrap ${className}`}
      aria-label={label}
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepBy(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepBy(-1);
        }
      }}
    >
      <style>{stackedCoverflowStyles}</style>

      <div
        ref={stageRef}
        className="cf-ring-stage"
        data-finite={finite ? 'true' : 'false'}
        data-dragging={dragging ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={resetDragState}
      >
        {items.map((item, idx) => {
          const src =
            usedFallback[item.id] && item.fallbackImage ? item.fallbackImage : item.image;
          const isLoaded = Boolean(loadedMap[src]);
          const isActive = idx === safeIndex;

          return (
            <button
              key={item.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              type="button"
              data-active={isActive ? 'true' : 'false'}
              className="cf-ring-card"
              aria-label={
                isActive
                  ? kind === 'video'
                    ? item.hasTrailer
                      ? `Watch ${item.title}`
                      : `Preview ${item.title}`
                    : `View ${item.title}`
                  : `Focus ${item.title}`
              }
              aria-current={isActive ? 'true' : undefined}
              onPointerEnter={() => onWarm?.(item)}
              onTouchStart={() => onWarm?.(item)}
              onClick={() => {
                if (performance.now() < suppressClickUntilRef.current) return;
                if (isActive) onOpen?.(item);
                else if (!finite) focusIndex(idx);
              }}
            >
              {!isLoaded && <span className="cf-ring-shimmer" aria-hidden="true" />}
              <img
                src={src}
                alt={item.title}
                referrerPolicy="no-referrer"
                draggable={false}
                loading="eager"
                decoding="async"
                fetchPriority={isActive ? 'high' : 'auto'}
                className="cf-ring-img"
                style={{ opacity: isLoaded ? 1 : 0 }}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                    const detectedPortrait = img.naturalHeight > img.naturalWidth;
                    const nextOri = detectedPortrait ? 'portrait' : 'landscape';
                    setDetectedOrientations((prev) =>
                      prev[item.id] === nextOri ? prev : { ...prev, [item.id]: nextOri },
                    );
                    onOrientationDetected?.(item.id, detectedPortrait);
                  }
                  setLoadedMap((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
                }}
                onError={() => {
                  if (!usedFallback[item.id] && item.fallbackImage && item.fallbackImage !== src) {
                    setUsedFallback((prev) => ({ ...prev, [item.id]: true }));
                  } else {
                    setLoadedMap((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
                  }
                }}
              />
              <span
                ref={(el) => {
                  shadeRefs.current[idx] = el;
                }}
                className="cf-ring-shade"
                aria-hidden="true"
              />
              {kind === 'video' && (
                <span className="cf-ring-watch" aria-hidden="true">
                  <Play size={11} fill="currentColor" strokeWidth={0} />
                  Watch reel
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="cf-ring-footer">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.h2
            key={activeItem.id}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translate3d(0, 6px, 0)' }
            }
            animate={{ opacity: 1, transform: 'translate3d(0, 0, 0)' }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translate3d(0, -6px, 0)' }
            }
            transition={
              reducedMotion
                ? { duration: 0.01 }
                : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
            }
            className="cf-ring-title"
            style={{ color: titleColor }}
          >
            {activeItem.title}
          </motion.h2>
        </AnimatePresence>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {`${activeItem.title}. ${safeIndex + 1} of ${items.length}.`}
      </p>
    </section>
  );
};

export default SwiperVideoCoverflow;
