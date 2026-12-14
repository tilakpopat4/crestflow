import { useEffect, useLayoutEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import {
  applyItemPose, resolveRevealMode, scrollListItemIntoView, stepIndicatorSpring,
  type ItemState, type RevealMode, type SpringState,
} from './animatedListSpring';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface AnimatedListSettings<T> {
  items: T[];
  onItemSelect?: (item: T, index: number) => void;
  selected: number;
  selectOnHover: boolean;
  enableArrowNavigation: boolean;
  loop: boolean;
  animation: 'pop' | 'slide' | 'fade' | 'none';
  animateOnce: boolean;
  stagger: number;
  showGradients: boolean;
  fadeSize: number;
}

export interface AnimatedListEngineParams<T> {
  rootRef: RefObject<HTMLDivElement | null>;
  viewportRef: RefObject<HTMLDivElement | null>;
  trackRef: RefObject<HTMLDivElement | null>;
  indicatorRef: RefObject<HTMLSpanElement | null>;
  ringRef: RefObject<HTMLSpanElement | null>;
  itemRefs: RefObject<(HTMLDivElement | null)[]>;
  settings: AnimatedListSettings<T>;
  setSelected: Dispatch<SetStateAction<number>>;
  maxHeight: number | string;
  gap: number;
}

/**
 * Spring indicator, scroll fade masks, reveal transitions, and keyboard/pointer navigation
 * for AnimatedList.
 */
export function useAnimatedListEngine<T>({
  rootRef, viewportRef, trackRef, indicatorRef, ringRef,
  itemRefs, settings, setSelected, maxHeight, gap,
}: AnimatedListEngineParams<T>) {
  const engineRef = useRef<{
    place: (snap: boolean) => void;
    syncRing: () => void;
    updateFades: () => void;
    sync: () => void;
  } | null>(null);
  const keyboardRef = useRef(false);
  const navigatingRef = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const indicator = indicatorRef.current;
    const ring = ringRef.current;
    if (!root || !viewport || !track || !indicator || !ring) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const transition = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 150ms ease';
    const motion: SpringState = { y: 0, h: 0, vy: 0, vh: 0, ty: 0, th: 0, ready: false };
    const fades = { top: '', bottom: '' };
    let boxes: ([number, number] | null)[] = [];
    let current: RevealMode | null = null;
    let engaged = false;
    let pointer = [0, 0];
    let raf = 0;
    let last = 0;

    const mode = () => resolveRevealMode(settingsRef.current.animation, reduced);
    const apply = (el: HTMLElement, state: ItemState) => applyItemPose(el, current, state);

    const syncRing = () => {
      const item = itemRefs.current[settingsRef.current.selected];
      if (!item) return;
      const st = (item.dataset.state as ItemState) || 'in';
      if (st === ring.dataset.state) return;
      ring.style.transitionDelay = item.style.transitionDelay;
      apply(ring, st);
    };

    const write = () => {
      indicator.style.transform = `translate3d(0, ${motion.y.toFixed(2)}px, 0)`;
      indicator.style.height = `${motion.h.toFixed(2)}px`;
    };

    const frameLoop = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const moving = stepIndicatorSpring(motion, dt);
      write();
      if (moving) raf = requestAnimationFrame(frameLoop);
    };

    const place = (snap: boolean) => {
      const item = itemRefs.current[settingsRef.current.selected];
      if (!item) {
        indicator.style.opacity = '0';
        motion.ready = false;
        return;
      }
      indicator.style.opacity = '1';
      motion.ty = item.offsetTop;
      motion.th = item.offsetHeight;
      if (snap || reduced || !motion.ready) {
        motion.y = motion.ty;
        motion.h = motion.th;
        motion.vy = motion.vh = 0;
        motion.ready = true;
        write();
        return;
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frameLoop);
      }
    };

    const updateFades = () => {
      const s = settingsRef.current;
      const span = Math.max(1, s.fadeSize);
      const { scrollTop, scrollHeight, clientHeight } = viewport;
      const top = s.showGradients ? Math.min(span, Math.max(0, scrollTop)) : 0;
      const bottom = s.showGradients ? Math.min(span, Math.max(0, scrollHeight - clientHeight - scrollTop)) : 0;
      const nextTop = `${top.toFixed(1)}px`;
      const nextBottom = `${bottom.toFixed(1)}px`;
      if (nextTop !== fades.top) {
        fades.top = nextTop;
        viewport.style.setProperty('--al-fade-top', nextTop);
      }
      if (nextBottom !== fades.bottom) {
        fades.bottom = nextBottom;
        viewport.style.setProperty('--al-fade-bottom', nextBottom);
      }
    };

    const measure = () => {
      const offset = track.offsetTop;
      boxes = itemRefs.current.map((item) => (item ? [offset + item.offsetTop, item.offsetHeight] : null));
    };

    const reveal = (entrance: boolean) => {
      const s = settingsRef.current;
      const top = viewport.scrollTop;
      const view = viewport.clientHeight;
      let order = 0;
      itemRefs.current.forEach((item, index) => {
        const box = boxes[index];
        if (!item || !box) return;
        const start = box[0] - top;
        const overlap = Math.min(view, start + box[1]) - Math.max(0, start);
        const hidden = current !== 'none' && overlap < Math.min(box[1], view) * 0.5 && !(s.animateOnce && item.dataset.seen);
        const state: 'above' | 'below' | 'in' = hidden ? (start + box[1] / 2 < view / 2 ? 'above' : 'below') : 'in';
        if (state === item.dataset.state) return;
        const delay = entrance && !hidden ? (order++ * Math.max(0, s.stagger)).toFixed(3) : 0;
        item.style.transitionDelay = delay ? `${delay}s, ${delay}s, 0s` : '';
        if (!hidden) item.dataset.seen = 'true';
        apply(item, state);
      });
      syncRing();
    };

    const sync = () => {
      const s = settingsRef.current;
      itemRefs.current.length = s.items.length;
      const itemsList = itemRefs.current.filter((x): x is HTMLDivElement => Boolean(x));
      const next = mode();
      const changed = next !== current;
      const restyle = changed ? itemsList : itemsList.filter((item) => !item.dataset.state);
      current = next;
      if (restyle.length) {
        const els = changed ? [...restyle, ring] : restyle;
        for (const el of els) el.style.transition = 'none';
        for (const item of restyle) apply(item, current === 'none' ? 'in' : (item.dataset.state as 'above' | 'below' | 'in') || 'below');
        if (changed) apply(ring, (itemRefs.current[s.selected]?.dataset.state as 'above' | 'below' | 'in') || 'in');
        void root.offsetHeight;
        for (const el of els) el.style.transition = transition;
      }
      measure();
      reveal(restyle.length > 0);
    };

    sync();

    let resizeRaf = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        place(true);
        updateFades();
        measure();
        reveal(false);
      });
    });
    resizeObserver.observe(viewport);
    resizeObserver.observe(track);

    const onScroll = () => {
      updateFades();
      reveal(false);
    };

    const onKey = (event: KeyboardEvent) => {
      const s = settingsRef.current;
      if (!s.enableArrowNavigation || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const active = document.activeElement;
      const focused = active === viewport;
      const idle = !active || active === document.body || active === document.documentElement;
      if (!focused && !(engaged && idle)) return;
      const count = s.items.length;
      if (!count) return;
      const idx = s.selected;
      let next: number | null = null;
      if (event.key === 'ArrowDown') next = idx < 0 ? 0 : idx + 1;
      else if (event.key === 'ArrowUp') next = idx < 0 ? count - 1 : idx - 1;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = count - 1;
      else if ((event.key === 'Enter' || (focused && event.key === ' ')) && idx >= 0 && idx < count) {
        event.preventDefault();
        s.onItemSelect?.(s.items[idx], idx);
        return;
      }
      if (next === null) return;
      event.preventDefault();
      next = s.loop ? (next + count) % count : Math.min(count - 1, Math.max(0, next));
      keyboardRef.current = true;
      navigatingRef.current = true;
      setSelected(next);
    };

    const onPointerMove = (event: PointerEvent) => {
      const moved = event.clientX !== pointer[0] || event.clientY !== pointer[1];
      pointer = [event.clientX, event.clientY];
      if (!navigatingRef.current || !moved) return;
      navigatingRef.current = false;
      const item = event.target instanceof Element ? event.target.closest('[data-index]') : null;
      if (item instanceof HTMLElement && root.contains(item) && settingsRef.current.selectOnHover) {
        setSelected(Number(item.dataset.index));
      }
    };

    const onEnter = () => { engaged = true; };
    const onLeave = () => { engaged = false; setSelected(-1); };

    viewport.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    root.addEventListener('pointerenter', onEnter);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('pointermove', onPointerMove);

    updateFades();
    place(true);
    syncRing();

    engineRef.current = { place, syncRing, updateFades, sync };
    return () => {
      cancelAnimationFrame(raf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeObserver.disconnect();
      viewport.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('pointermove', onPointerMove);
      engineRef.current = null;
    };
  }, [rootRef, viewportRef, trackRef, indicatorRef, ringRef, itemRefs, setSelected]);

  useIsomorphicLayoutEffect(() => { engineRef.current?.sync(); }, [settings.items, settings.animation]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.place(false);
    engine.syncRing();
    if (!keyboardRef.current) return;
    keyboardRef.current = false;
    scrollListItemIntoView(
      viewportRef.current,
      trackRef.current,
      itemRefs.current[settings.selected],
      settings.showGradients,
      settings.fadeSize,
    );
  }, [settings.selected, settings.fadeSize, settings.showGradients, viewportRef, trackRef, itemRefs]);

  useEffect(() => { engineRef.current?.updateFades(); }, [settings.showGradients, settings.fadeSize, maxHeight, gap]);

  return { navigatingRef };
}
