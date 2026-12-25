import React, { useEffect, useMemo, useRef, useState } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { useReducedMotion } from 'motion/react';
import { ProfileHoverCard } from './profile-hover-card';
import { BookmarkRibbon } from './bookmark-ribbon';

interface HeroPageFlipProps {
  name: string;
  image: string;
  dark?: boolean;
  /** Delays the automatic opening page-flip until any full-screen intro buffer finishes. */
  active?: boolean;
  /** Pauses background bookmark sway while Scene 1 is offscreen or a modal covers it. */
  swayActive?: boolean;
  className?: string;
}

interface Point2D {
  x: number;
  y: number;
}

interface PageFlipInstance {
  render?: Record<string, any>;
  flipController?: Record<string, any>;
  pages?: { getPages?: () => any[] };
  ui?: { getDistElement?: () => HTMLElement | null };
  getCurrentPageIndex?: () => number;
  turnToNextPage?: () => void;
  turnToPrevPage?: () => void;
  flipNext?: (corner?: 'top' | 'bottom') => void;
  destroy?: () => void;
  updateState?: (state: string) => void;
  getSettings?: () => { startZIndex: number; maxShadowOpacity: number };
  getRender?: () => any;
  getFlipController?: () => any;
  getPageCollection?: () => any;
  getUI?: () => any;
}

const FlipPage = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, className = '', style, ...rest }, ref) => (
    <div ref={ref} className={`w-full h-full ${className}`} style={style} {...rest}>
      {children}
    </div>
  ),
);
FlipPage.displayName = 'FlipPage';

function rotatePoint(pt: Point2D, origin: Point2D, angle: number): Point2D {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: pt.x * cos + pt.y * sin + origin.x,
    y: pt.y * cos - pt.x * sin + origin.y,
  };
}

/**
 * Evaluates a cubic-bezier(x1, y1, x2, y2) curve cleanly via Newton-Raphson refinement
 * so page turns lift gently, glide smoothly across the arc, and settle without slamming.
 */
function sampleCubicBezier(t: number, x1: number, y1: number, x2: number, y2: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let u = t;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u - t;
    const dx = 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(dx) < 1e-5) break;
    u = Math.max(0, Math.min(1, u - x / dx));
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
}

const FULL_FLIP_DURATION_MS = 1040;
const PEEK_FLIP_DURATION_MS = 260;

const ORIG_RENDER_METHODS = new WeakMap<object, { origDrawFrame: () => void; origUpdate: () => void; origFold: (pt: Point2D) => void; origStopMove: () => void; origFinishAnimation?: () => void }>();
const ORIG_PAGE_METHODS = new WeakMap<object, { origDrawSoft?: any; origSimpleDraw?: any; origNewTemp?: any }>();

/**
 * Surgically optimizes a live Nodlik `StPageFlip` instance in place (no node_modules fork):
 * 1. Replaces `style.cssText` overwrites with targeted typed style writes (preserves cover styling + avoids style recalc thrash).
 * 2. Caches shadow `linear-gradient` strings once per direction and animates GPU `opacity` instead of regenerating bitmaps every frame.
 * 3. Replaces dead-linear straight-line frame stepping with a curved `performance.now()` cubic-bezier arc.
 * 4. Stops the idle infinite `requestAnimationFrame` loop (draws on-demand only while flipping, dragging, peeking, or resizing).
 * 5. Promotes `will-change` only during active motion and clears it on settle.
 */
function optimizePageFlipInstance(api: PageFlipInstance): () => void {
  const render = api.getRender?.() ?? api.render;
  const ctrl = api.getFlipController?.() ?? api.flipController;
  const pagesColl = api.getPageCollection?.() ?? api.pages;
  if (!render || !ctrl || !pagesColl) return () => {};

  let orig = ORIG_RENDER_METHODS.get(api);
  if (!orig) {
    orig = {
      origDrawFrame: render.drawFrame.bind(render),
      origUpdate: render.update.bind(render),
      origFold: ctrl.fold.bind(ctrl),
      origStopMove: ctrl.stopMove.bind(ctrl),
      origFinishAnimation: render.finishAnimation?.bind(render),
    };
    ORIG_RENDER_METHODS.set(api, orig);
  }
  const { origDrawFrame, origUpdate, origFold, origStopMove, origFinishAnimation } = orig;

  let disposed = false;
  let flipRaf = 0;
  let dirtyRaf = 0;
  let dirty = true;
  let isActivelyMoving = false;
  const patchedPages = new WeakSet<object>();

  const cancelFlipRaf = () => {
    if (flipRaf) {
      window.cancelAnimationFrame(flipRaf);
      flipRaf = 0;
    }
  };

  const setActivePromotion = (active: boolean) => {
    if (isActivelyMoving === active) return;
    isActivelyMoving = active;
    const wc = active ? 'transform, clip-path' : 'auto';
    if (render.outerShadow) render.outerShadow.style.willChange = active ? 'transform, opacity, clip-path' : 'auto';
    if (render.innerShadow) render.innerShadow.style.willChange = active ? 'transform, opacity, clip-path' : 'auto';
    const pages: any[] = pagesColl.getPages?.() ?? [];
    for (const p of pages) {
      const el: HTMLElement | undefined = p?.getElement?.();
      if (el) el.style.willChange = wc;
      const tmpEl: HTMLElement | undefined = p?.getTemporaryCopy?.()?.getElement?.();
      if (tmpEl) tmpEl.style.willChange = wc;
    }
  };

  const scheduleSingleDraw = () => {
    if (disposed) return;
    dirty = true;
    if (!dirtyRaf) {
      dirtyRaf = window.requestAnimationFrame(() => {
        dirtyRaf = 0;
        if (disposed || !dirty) return;
        dirty = false;
        origDrawFrame();
      });
    }
  };

  const formatPoly = (pts: Array<Point2D | null>, origin: Point2D, dir: number, angle: number, pos: Point2D) => {
    let out = 'polygon(';
    let added = 0;
    for (const pt of pts) {
      if (!pt) continue;
      const rel: Point2D = dir === 1 ? { x: -pt.x + pos.x, y: pt.y - pos.y } : { x: pt.x - pos.x, y: pt.y - pos.y };
      const r = rotatePoint(rel, origin, angle);
      out += `${added ? ', ' : ''}${r.x.toFixed(2)}px ${r.y.toFixed(2)}px`;
      added++;
    }
    return added >= 3 ? `${out})` : 'none';
  };

  const patchPageInstance = (page: any) => {
    if (!page || patchedPages.has(page)) return;
    patchedPages.add(page);

    let pOrig = ORIG_PAGE_METHODS.get(page);
    if (!pOrig) {
      pOrig = {
        origDrawSoft: page.drawSoft,
        origSimpleDraw: page.simpleDraw,
        origNewTemp: page.newTemporaryCopy,
      };
      ORIG_PAGE_METHODS.set(page, pOrig);
    }

    if (typeof pOrig.origDrawSoft === 'function') {
      page.drawSoft = function (globalPos: Point2D) {
        const el: HTMLElement = this.element;
        const rect = this.render.getRect();
        const dir = this.render.getDirection();
        const angle = this.state.angle;
        const poly = formatPoly(this.state.area, { x: 0, y: 0 }, dir, angle, this.state.position);
        const s = el.style;

        s.display = 'block';
        s.position = 'absolute';
        s.left = '0px';
        s.top = '0px';
        s.width = `${rect.pageWidth}px`;
        s.height = `${rect.height}px`;
        s.transformOrigin = '0 0';
        s.clipPath = poly;
        (s as any).webkitClipPath = poly;
        s.backfaceVisibility = 'hidden';
        (s as any).webkitBackfaceVisibility = 'hidden';
        s.transform =
          this.render.isSafari() && angle === 0
            ? `translate(${globalPos.x.toFixed(2)}px, ${globalPos.y.toFixed(2)}px)`
            : `translate3d(${globalPos.x.toFixed(2)}px, ${globalPos.y.toFixed(2)}px, 0) rotate(${angle.toFixed(5)}rad)`;
        s.willChange = isActivelyMoving ? 'transform, clip-path' : 'auto';
      };
    }

    if (typeof pOrig.origSimpleDraw === 'function') {
      page.simpleDraw = function (side: number) {
        const el: HTMLElement = this.element;
        const rect = this.render.getRect();
        const left = side === 1 ? rect.left + rect.pageWidth : rect.left;
        const s = el.style;
        el.classList.add('--simple');

        s.position = 'absolute';
        s.display = 'block';
        s.width = `${rect.pageWidth}px`;
        s.height = `${rect.height}px`;
        s.left = `${left}px`;
        s.top = `${rect.top}px`;
        s.zIndex = String(this.render.getSettings().startZIndex + 1);
        s.clipPath = 'none';
        (s as any).webkitClipPath = 'none';
        s.transform = 'translate3d(0, 0, 0)';
        s.transformOrigin = '0 0';
        s.willChange = 'auto';
      };
    }

    const origNewTemp = pOrig.origNewTemp;
    if (typeof origNewTemp === 'function') {
      page.newTemporaryCopy = function () {
        const copy = origNewTemp.call(this);
        if (copy && copy !== this) {
          patchPageInstance(copy);
          const copyEl: HTMLElement | undefined = copy.getElement?.();
          if (copyEl) copyEl.style.pointerEvents = 'none';
        }
        return copy;
      };
    }
  };

  for (const page of pagesColl.getPages?.() ?? []) {
    patchPageInstance(page);
  }

  // Replace `clear()` cssText write with conditional `display = 'none'`.
  render.clear = function () {
    const pages: any[] = this.app.getPageCollection().getPages();
    for (const p of pages) {
      patchPageInstance(p);
      if (
        p !== this.leftPage &&
        p !== this.rightPage &&
        p !== this.flippingPage &&
        p !== this.bottomPage
      ) {
        const el: HTMLElement = p.getElement();
        if (el.style.display !== 'none') {
          el.style.display = 'none';
          el.style.willChange = 'auto';
        }
      }
      if (p.getTemporaryCopy() !== this.flippingPage) {
        p.hideTemporaryCopy();
      }
    }
  };

  render.clearShadow = function () {
    this.shadow = null;
    for (const key of ['outerShadow', 'innerShadow', 'hardShadow', 'hardInnerShadow'] as const) {
      const el: HTMLElement | null = this[key];
      if (el && el.style.display !== 'none') {
        el.style.display = 'none';
        el.style.opacity = '0';
        el.style.willChange = 'auto';
      }
    }
  };

  // Pre-build shadow gradients ONCE per direction and animate GPU `opacity`.
  render.drawInnerShadow = function () {
    const el: HTMLElement | null = this.innerShadow;
    if (!el || !this.shadow || !this.pageRect) return;
    const rect = this.getRect();
    const dir = this.getDirection();
    const w = (3 * this.shadow.width) / 4;
    const originX = dir === 0 ? w : 0;
    const gradDir = dir === 0 ? 'to left' : 'to right';
    const globalPos = this.convertToGlobal(this.shadow.pos);
    const angle = this.shadow.angle + (3 * Math.PI) / 2;
    const corners: Point2D[] = [
      this.pageRect.topLeft,
      this.pageRect.topRight,
      this.pageRect.bottomRight,
      this.pageRect.bottomLeft,
    ];
    const poly = formatPoly(corners, { x: originX, y: 100 }, dir, angle, this.shadow.pos);
    const s = el.style;

    if (el.dataset.dir !== String(dir)) {
      el.dataset.dir = String(dir);
      s.background = `linear-gradient(${gradDir}, rgba(0, 0, 0, 0.92) 4%, rgba(0, 0, 0, 0.08) 18%, rgba(0, 0, 0, 0.72) 42%, rgba(0, 0, 0, 0) 100%)`;
    }
    s.pointerEvents = 'none';
    s.display = 'block';
    s.zIndex = String(this.getSettings().startZIndex + 10);
    s.width = `${w.toFixed(2)}px`;
    s.height = `${(2 * rect.height).toFixed(2)}px`;
    s.opacity = String(Math.max(0, Math.min(1, this.shadow.opacity)));
    s.transformOrigin = `${originX.toFixed(2)}px 100px`;
    s.transform = `translate3d(${(globalPos.x - originX).toFixed(2)}px, ${(globalPos.y - 100).toFixed(2)}px, 0) rotate(${angle.toFixed(5)}rad)`;
    s.clipPath = poly;
    (s as any).webkitClipPath = poly;
  };

  render.drawOuterShadow = function () {
    const el: HTMLElement | null = this.outerShadow;
    if (!el || !this.shadow) return;
    const rect = this.getRect();
    const dir = this.getDirection();
    const globalPos = this.convertToGlobal(this.shadow.pos);
    const angle = this.shadow.angle + (3 * Math.PI) / 2;
    const originX = dir === 1 ? this.shadow.width : 0;
    const gradDir = dir === 0 ? 'to right' : 'to left';
    const corners: Point2D[] = [
      { x: 0, y: 0 },
      { x: rect.pageWidth, y: 0 },
      { x: rect.pageWidth, y: rect.height },
      { x: 0, y: rect.height },
    ];
    const poly = formatPoly(corners, { x: originX, y: 100 }, dir, angle, this.shadow.pos);
    const s = el.style;

    if (el.dataset.dir !== String(dir)) {
      el.dataset.dir = String(dir);
      s.background = `linear-gradient(${gradDir}, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0) 100%)`;
    }
    s.pointerEvents = 'none';
    s.display = 'block';
    s.zIndex = String(this.getSettings().startZIndex + 10);
    s.width = `${this.shadow.width.toFixed(2)}px`;
    s.height = `${(2 * rect.height).toFixed(2)}px`;
    s.opacity = String(Math.max(0, Math.min(1, this.shadow.opacity)));
    s.transformOrigin = `${originX.toFixed(2)}px 100px`;
    s.transform = `translate3d(${(globalPos.x - originX).toFixed(2)}px, ${(globalPos.y - 100).toFixed(2)}px, 0) rotate(${angle.toFixed(5)}rad)`;
    s.clipPath = poly;
    (s as any).webkitClipPath = poly;
  };

  // Always fill the exact HeroPageFlip container in single-page portrait mode (prevents
  // StPageFlip from letterboxing the portrait on mobile/wide breakpoints and keeps
  // the decoupled BookmarkRibbon glued to the portrait's top-right edge).
  render.calculateBoundsRect = function () {
    const w = Math.max(1, this.getBlockWidth());
    const h = Math.max(1, this.getBlockHeight());
    this.boundsRect = {
      left: -w,
      top: 0,
      width: 2 * w,
      height: h,
      pageWidth: w,
    };
    return 'portrait';
  };

  // Stop the library's forever-running idle rAF loop; redraw strictly on demand.
  render.render = () => {};
  render.drawFrame = () => {
    if (!disposed) scheduleSingleDraw();
  };

  render.update = function () {
    origUpdate();
    if (!disposed) scheduleSingleDraw();
  };

  // Re-sync full-bleed bounds immediately when container size shifts (responsive/orientation).
  const distEl: HTMLElement | null = api.getUI?.()?.getDistElement?.() ?? null;
  let ro: ResizeObserver | null = null;
  if (distEl && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      if (!disposed) {
        origUpdate();
        scheduleSingleDraw();
      }
    });
    ro.observe(distEl);
  }

  // Keep pointer drags responsive at 1:1 with coalesced rAF draws (zero wasted frames).
  ctrl.fold = function (pt: Point2D) {
    cancelFlipRaf();
    setActivePromotion(true);
    origFold(pt);
    scheduleSingleDraw();
  };

  ctrl.stopMove = function () {
    origStopMove();
  };

  render.finishAnimation = function () {
    cancelFlipRaf();
    if (origFinishAnimation) origFinishAnimation();
  };

  // Replace linear `GetCordsFromTwoPoint` animation with a silky curved cubic-bezier tween.
  ctrl.animateFlippingTo = function (from: Point2D, to: Point2D, isTurned: boolean, needReset = true) {
    cancelFlipRaf();
    if (disposed || !this.calc) return;

    const rect = this.getBoundsRect();
    const isPeek = !needReset;
    const isBottom = this.calc.getCorner() === 'bottom';
    // Eliminate StPageFlip's frame-1 corner pop when launching a full flip from rest.
    const startPt: Point2D =
      !isPeek && isTurned && from.x > rect.pageWidth * 0.72
        ? { x: rect.pageWidth - 6, y: isBottom ? rect.height - 6 : 6 }
        : from;
    const distance = Math.hypot(to.x - startPt.x, to.y - startPt.y);
    const fullDist = Math.max(1, rect.pageWidth * 1.9);
    const duration = isPeek
      ? PEEK_FLIP_DURATION_MS
      : distance < rect.pageWidth * 0.35
        ? 220
        : Math.max(420, Math.min(FULL_FLIP_DURATION_MS, FULL_FLIP_DURATION_MS * Math.pow(distance / fullDist, 0.55)));
    const arcAmp =
      isPeek || distance < rect.pageWidth * 0.65
        ? 0
        : (isBottom ? -1 : 1) * Math.min(36, rect.height * 0.085);

    const startTime = performance.now();
    setActivePromotion(true);

    const step = (now: number) => {
      if (disposed || !this.calc) {
        flipRaf = 0;
        return;
      }
      const raw = Math.min(1, (now - startTime) / duration);
      // Gentle weighted pickup & long silky deceleration (feels like real paper turning over).
      const eased = isPeek
        ? sampleCubicBezier(raw, 0.22, 1, 0.36, 1)
        : sampleCubicBezier(raw, 0.25, 0.82, 0.24, 1);

      const x = startPt.x + (to.x - startPt.x) * eased;
      const baseY = startPt.y + (to.y - startPt.y) * eased;
      const arcY = arcAmp !== 0 ? Math.sin(eased * Math.PI) * arcAmp : 0;
      const y =
        raw >= 1
          ? to.y
          : Math.max(1, Math.min(rect.height - 1, baseY + arcY));

      this.do({ x, y });
      origDrawFrame();

      if (raw < 1) {
        flipRaf = window.requestAnimationFrame(step);
        return;
      }

      flipRaf = 0;
      if (this.calc) {
        if (isTurned) {
          if (this.calc.getDirection() === 1) this.app.turnToPrevPage();
          else this.app.turnToNextPage();
        }
        if (needReset) {
          render.setBottomPage(null);
          render.setFlippingPage(null);
          render.clearShadow();
          this.setState('read');
          this.reset();
          setActivePromotion(false);
        }
        origDrawFrame();
      }
    };

    flipRaf = window.requestAnimationFrame(step);
  };

  // Paint initial resting frame synchronously with full-bleed bounds.
  origUpdate();
  origDrawFrame();

  return () => {
    disposed = true;
    ro?.disconnect();
    ro = null;
    cancelFlipRaf();
    if (dirtyRaf) {
      window.cancelAnimationFrame(dirtyRaf);
      dirtyRaf = 0;
    }
    setActivePromotion(false);
    // Neutralize any orphaned library rAF loop after unmount.
    render.render = () => {};
    render.drawFrame = () => {};
  };
}

/**
 * Hero portrait powered by Nodlik's `react-pageflip` (`StPageFlip`) with the exact diagonal
 * soft-paper corner-curl physics — surgically optimized for 60–120fps with zero idle CPU burn,
 * cached GPU shadow opacity, curved cubic-bezier motion, and a decoupled Verlet BookmarkRibbon.
 */
export const HeroPageFlip: React.FC<HeroPageFlipProps> = ({
  name,
  image,
  dark = true,
  active = true,
  swayActive = true,
  className = '',
}) => {
  const reduced = Boolean(useReducedMotion());
  const bookRef = useRef<{ pageFlip?: () => PageFlipInstance | undefined } | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [currentPage, setCurrentPage] = useState(reduced ? 1 : 0);
  const [isTurning, setIsTurning] = useState(false);
  const hasAutoFlippedRef = useRef(reduced);

  const initials = useMemo(
    () =>
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join(''),
    [name],
  );

  // Memoize pages so HTMLFlipBook never resets DOM on state updates (e.g. bookmark/sway toggles).
  const bookPages = useMemo(
    () => [
      <FlipPage key="cover" className="select-none">
        <div
          className="w-full h-full flex flex-col items-center justify-center p-8 text-[#F7F7F8] select-none"
          style={{
            borderRadius: 'inherit',
            backgroundColor: '#131318',
            border: '1px solid #2A2A33',
            borderLeft: 'none',
            boxShadow: 'inset 18px 0 28px -18px rgba(0, 0, 0, 0.72)',
          }}
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <span
              className="text-4xl sm:text-5xl tracking-tight text-[#F7F7F8]/92"
              style={{ fontFamily: '"DM Serif Display", Georgia, serif' }}
            >
              {initials || name.charAt(0).toUpperCase()}
            </span>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#A1A1AA]">
              Portfolio
            </span>
          </div>
        </div>
      </FlipPage>,
      <FlipPage key="portrait" className="w-full h-full">
        <ProfileHoverCard
          name={name}
          image={image}
          dark={dark}
          photoOnly
          flushLeft
          showBookmark={false}
          enableCrop={false}
          className="h-full w-full"
        />
      </FlipPage>,
    ],
    [initials, name, image, dark],
  );

  // Detach listeners & stop loop on unmount without calling `block.remove()` (keeps React StrictMode safe).
  useEffect(() => {
    if (!initialized) return;
    const api = bookRef.current?.pageFlip?.();
    if (!api) return;
    api.getUI?.()?.removeHandlers?.();
    api.getUI?.()?.setHandlers?.();
    if (!cleanupRef.current) {
      cleanupRef.current = optimizePageFlipInstance(api);
    }
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      api.getUI?.()?.removeHandlers?.();
    };
  }, [initialized]);

  // Trigger the opening corner-curl flip once the hero slide-in animation settles (no main-thread collision).
  useEffect(() => {
    if (reduced) {
      hasAutoFlippedRef.current = true;
      setCurrentPage(1);
      return;
    }
    if (!active || !initialized || hasAutoFlippedRef.current) return;

    const timer = window.setTimeout(() => {
      const api = bookRef.current?.pageFlip?.();
      if (api && typeof api.flipNext === 'function') {
        hasAutoFlippedRef.current = true;
        api.flipNext('top');
      }
    }, 520);

    return () => window.clearTimeout(timer);
  }, [active, initialized, reduced]);

  const showRibbon = currentPage === 1 && !isTurning;

  return (
    <div className={`cf-hero-pageflip relative w-full overflow-hidden ${className}`}>
      <HTMLFlipBook
        ref={bookRef}
        width={472}
        height={560}
        size="stretch"
        minWidth={240}
        maxWidth={520}
        minHeight={240}
        maxHeight={620}
        maxShadowOpacity={0.44}
        drawShadow
        flippingTime={FULL_FLIP_DURATION_MS}
        usePortrait
        startZIndex={1}
        autoSize
        showCover={false}
        mobileScrollSupport
        clickEventForward
        useMouseEvents
        swipeDistance={30}
        showPageCorners
        disableFlipByClick={false}
        renderOnlyPageLengthChange
        startPage={reduced ? 1 : 0}
        className="w-full h-full"
        style={{}}
        onInit={() => {
          const api = bookRef.current?.pageFlip?.();
          if (api && !cleanupRef.current) {
            cleanupRef.current = optimizePageFlipInstance(api);
          }
          setInitialized(true);
        }}
        onChangeState={(e: { data?: string }) => {
          const st = e?.data;
          setIsTurning(st === 'flipping' || st === 'user_fold');
        }}
        onFlip={(e: { data?: number }) => {
          if (typeof e?.data === 'number') {
            setCurrentPage(e.data);
          }
        }}
      >
        {bookPages}
      </HTMLFlipBook>

      {/* Decoupled Verlet satin ribbon sits cleanly above the settled portrait so SVG blur never re-clips mid-flip. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-5 sm:right-6 z-20 transition-opacity duration-150 ease-out"
        style={{
          opacity: showRibbon ? 1 : 0,
          visibility: currentPage === 1 ? 'visible' : 'hidden',
        }}
      >
        <BookmarkRibbon
          active={currentPage === 1}
          swayActive={swayActive && showRibbon}
          className="relative"
        />
      </div>
    </div>
  );
};
