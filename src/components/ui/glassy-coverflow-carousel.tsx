import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Maximize2,
  Pause,
  Play,
  X,
} from 'lucide-react';

const glassyCarouselStyles = `
.gc-shell{
  color-scheme:light;
  --gc-background:transparent;
  --gc-foreground:var(--carousel-foreground, var(--cf-vid-ink, #111111));
  --gc-card:var(--carousel-card, var(--cf-vid-outer, #FFFFFF));
  --gc-muted:var(--carousel-muted, var(--cf-vid-muted, #52525B));
  --gc-border:var(--carousel-border, var(--cf-vid-line, #E4E4E7));
  --gc-primary:var(--carousel-primary, var(--cf-vid-ink, #111111));
  --gc-primary-ink:var(--carousel-primary-ink, var(--cf-vid-outer, #FFFFFF));
  --gc-hover:color-mix(in srgb,var(--gc-foreground) 8%,transparent);
  --gc-shadow:#0B0B0E;
  box-sizing:border-box;
  position:relative;
  isolation:isolate;
  display:grid;
  grid-template-rows:minmax(0,1fr) auto;
  min-height:540px;
  height:620px;
  width:100%;
  padding:24px 0 18px;
  overflow:visible;
  border-radius:0;
  background:transparent;
  color:var(--gc-foreground);
  font-family:"Allo","Inter",ui-sans-serif,system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;
}
.gc-shell.gc-minimal{height:476px;min-height:410px;padding:6px 0 4px}
.gc-shell.gc-minimal .gc-bottom{padding:12px 16px 0;gap:0}
.gc-shell.gc-minimal .gc-active-info h2{margin:0}
.gc-shell.gc-dark{
  color-scheme:dark;
  --gc-background:transparent;
  --gc-foreground:#F7F7F8;
  --gc-card:#1B1B22;
  --gc-muted:#A1A1AA;
  --gc-border:#2A2A33;
  --gc-primary:#F7F7F8;
  --gc-primary-ink:#0B0B0E;
}
.gc-shell *{box-sizing:border-box}
.gc-shell button,.gc-shell a{-webkit-tap-highlight-color:transparent}
.gc-shell button{font:inherit;color:inherit;cursor:pointer}
.gc-shell button:disabled{opacity:.35;cursor:default}
.gc-shell button:focus-visible,.gc-shell a:focus-visible{outline:2px solid var(--gc-foreground);outline-offset:4px}
.gc-atmosphere{display:none}
.gc-stage{grid-row:1;position:relative;min-height:0;display:flex;align-items:center;justify-content:center;perspective:1300px;transform-style:preserve-3d;touch-action:pan-y;user-select:none;cursor:grab;overflow-x:clip}
.gc-stage[data-dragging]{cursor:grabbing}
.gc-floor{position:absolute;bottom:0;left:50%;width:min(540px,80vw);height:28px;transform:translate(-50%);background:radial-gradient(ellipse,rgba(0,0,0,.32),transparent 70%);filter:blur(12px);pointer-events:none}
.gc-card{position:absolute;width:var(--gc-card-width);margin:0;padding:0;display:block;border:0;border-radius:20px;background:transparent;overflow:hidden;box-shadow:0 16px 32px rgba(0,0,0,.20);backface-visibility:hidden;transform-style:preserve-3d;transition:transform .56s cubic-bezier(.16,1,.3,1),width .56s cubic-bezier(.16,1,.3,1),height .56s cubic-bezier(.16,1,.3,1),opacity .56s cubic-bezier(.16,1,.3,1),box-shadow .56s cubic-bezier(.16,1,.3,1);will-change:transform,width,height,opacity;cursor:pointer;text-align:center}
.gc-card[data-active]{box-shadow:0 28px 56px rgba(0,0,0,.32)}
.gc-stage[data-dragging] .gc-card{transition:width .24s cubic-bezier(.16,1,.3,1),height .24s cubic-bezier(.16,1,.3,1),opacity .2s ease}
.gc-card:not([data-active]):hover .gc-poster-shade{opacity:calc(var(--gc-shade,0) * .45)}
.gc-active-title{display:inline-block;animation:gc-title-in .32s cubic-bezier(.16,1,.3,1) both}
@keyframes gc-title-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
.gc-poster{display:block;position:relative;width:100%;height:100%;overflow:hidden;border-radius:inherit;background:#131318}
.gc-poster>img{width:100%;height:100%;object-fit:cover;object-position:center;display:block;pointer-events:none;transition:opacity .32s ease}
.gc-shimmer{position:absolute;inset:0;background:linear-gradient(100deg,#18181f 25%,#25252f 45%,#18181f 65%);background-size:200% 100%;animation:gc-shimmer 1.35s ease-in-out infinite;pointer-events:none}
@keyframes gc-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
.gc-poster-shade{position:absolute;inset:0;background:#0B0B0E;opacity:var(--gc-shade,0);transition:opacity .4s;pointer-events:none}
.gc-browser-bar{height:24px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 4px 6px;font-size:10px;color:var(--gc-muted)}
.gc-browser-dots{display:flex;gap:4px}
.gc-browser-dots i{width:4px;height:4px;border-radius:50%;background:var(--gc-border)}
.gc-card-info{min-height:60px;padding:10px 8px;display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left}
.gc-card-info>span{display:flex;flex-direction:column;gap:4px;min-width:0}
.gc-card-info strong{font-size:14px;line-height:1.3;font-weight:600;letter-spacing:-.02em;color:var(--gc-foreground)}
.gc-card-info>span>span{font-size:11px;color:var(--gc-muted)}
.gc-bottom{grid-row:2;position:relative;z-index:12;display:flex;align-items:center;flex-direction:column;gap:10px;padding:12px 20px 0}
.gc-active-info{text-align:center;max-width:100%}
.gc-active-info h2{margin:0 0 3px;font-size:20px;font-weight:700;line-height:1.2;letter-spacing:-.025em;color:var(--gc-foreground)}
.gc-active-info p{margin:0;font-size:12px;line-height:1.4;color:var(--gc-muted)}
.gc-dock{display:flex;align-items:center;gap:10px;padding:4px 6px 4px 16px;border:1px solid var(--gc-border);border-radius:40px;background:color-mix(in srgb,var(--gc-card) 92%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
.gc-position{display:flex;align-items:center;gap:6px;padding-right:12px;border-right:1px solid var(--gc-border);font-size:11px;font-variant-numeric:tabular-nums;color:var(--gc-muted);font-family:"Allo","Inter",sans-serif}
.gc-position>span:first-child{color:var(--gc-foreground);font-weight:600}
.gc-transport{display:flex;align-items:center;gap:2px}
.gc-dock button{border:0;background:none;display:flex;align-items:center;justify-content:center;padding:0;width:36px;height:36px;border-radius:50%;color:var(--gc-foreground);transition:background .16s,color .16s}
.gc-dock button:hover,.gc-transport .gc-play-toggle{background:var(--gc-hover)}
.gc-hint{display:flex;align-items:center;gap:6px;margin:0;color:var(--gc-muted);font-size:11px}
.gc-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.gc-shell[data-layout=poster] .gc-poster{width:100%;height:100%;aspect-ratio:auto}
.gc-watch{position:absolute;bottom:14px;left:50%;transform:translate(-50%);display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;border-radius:9999px;padding:8px 14px;background:rgba(11,11,14,.84);color:#F7F7F8;border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(8px);font-size:11px;font-weight:600;opacity:0;transition:opacity .2s,background .2s}
.gc-card[data-active] .gc-watch{opacity:1}
.gc-card[data-active]:hover .gc-watch{background:var(--gc-primary);border-color:var(--gc-primary);color:var(--gc-primary-ink)}
.gc-dialog{padding:0;border:1px solid var(--gc-border);border-radius:22px;width:min(840px,calc(100vw - 32px));max-height:calc(100svh - 32px);background:var(--gc-card);color:var(--gc-foreground);box-shadow:0 30px 100px rgba(0,0,0,.6);overflow:auto;font-family:"Allo","Inter",sans-serif}
.gc-dialog::backdrop{background:rgba(11,11,14,.74);backdrop-filter:blur(12px)}
.gc-dialog-panel{padding:14px}
.gc-dialog-bar{display:flex;align-items:center;justify-content:space-between;padding:0 4px 12px;gap:16px}
.gc-dialog-bar>span{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--gc-muted)}
.gc-dialog-bar i{width:6px;height:6px;border-radius:50%;background:var(--gc-foreground)}
.gc-dialog-bar button{background:var(--gc-hover);border:1px solid var(--gc-border);border-radius:9999px;display:flex;align-items:center;gap:5px;padding:7px 14px;font-size:12px;color:var(--gc-foreground);cursor:pointer}
.gc-project-preview{aspect-ratio:16/9;border-radius:14px;background:#0B0B0E;overflow:hidden}
.gc-project-preview>iframe,.gc-project-preview>img{border:0;width:100%;height:100%;object-fit:cover}
.gc-dialog-caption{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 4px 6px}
.gc-dialog-caption h2{font-weight:700;font-size:20px;margin:0 0 6px}
.gc-dialog-caption p{font-size:13px;line-height:1.5;margin:0;color:var(--gc-muted);max-width:540px}
.gc-dialog-caption>span{white-space:nowrap;font-size:11px;color:var(--gc-muted);margin-top:4px}
.gc-external{display:inline-flex;gap:8px;align-items:center;color:var(--gc-primary-ink);background:var(--gc-primary);text-decoration:none;font-size:12px;font-weight:600;margin:10px 4px 4px;padding:10px 16px;border-radius:9999px}
@media(max-width:600px){
  .gc-shell{height:500px;min-height:460px}
  .gc-active-info h2{font-size:17px}
  .gc-dialog-caption{flex-direction:column;gap:8px}
}
@media(prefers-reduced-motion:reduce){
  .gc-card,.gc-poster-shade,.gc-watch,.gc-poster>img{transition:none!important}
  .gc-shimmer,.gc-active-title{animation:none!important}
}
`;

export interface GlassyCarouselItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  fallbackImage?: string;
  isPortrait?: boolean;
  accent?: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  trailerUrl?: string;
}

export interface GlassyCarouselProps {
  items: GlassyCarouselItem[];
  initialIndex?: number;
  layout?: 'website' | 'poster';
  interval?: number;
  autoPlay?: boolean;
  dark?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
  onSelect?: (item: GlassyCarouselItem, index: number) => void;
  /** Optional custom preview opener; overrides the built-in modal when provided. */
  onOpen?: (item: GlassyCarouselItem) => void;
  /** Optional preconnect warmer called on card hover/touch. */
  onWarm?: (item: GlassyCarouselItem) => void;
  /** Reports detected image orientation ('portrait' | 'landscape') once loaded. */
  onOrientationDetected?: (id: string, isPortrait: boolean) => void;
  /** When true, hides the subtitle, control dock pill, and drag hint beneath the coverflow. */
  minimalFooter?: boolean;
}

const wrap = (value: number, length: number) => ((value % length) + length) % length;

function projectDomain(url?: string) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : 'Project preview';
  } catch {
    return 'Project preview';
  }
}

function trailerEmbed(url?: string) {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    const videoId =
      parsed.hostname === 'youtu.be'
        ? parsed.pathname.slice(1)
        : /(^|\.)youtube\.com$/.test(parsed.hostname)
          ? parsed.searchParams.get('v')
          : null;
    return videoId && /^[\w-]{11}$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * 3D glassy perspective coverflow carousel for video reels and trailers.
 */
export default function GlassyCarousel({
  items,
  initialIndex = 0,
  layout = 'poster',
  interval = 6000,
  autoPlay = false,
  dark = false,
  label = 'Video reel carousel',
  className = '',
  style,
  onSelect,
  onOpen,
  onWarm,
  onOrientationDetected,
  minimalFooter = false,
}: GlassyCarouselProps) {
  const [index, setIndex] = useState(Number.isFinite(initialIndex) ? Math.trunc(initialIndex) : 0);
  const [playing, setPlaying] = useState(autoPlay);
  const [reduced, setReduced] = useState(false);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 1100, height: 380 });
  const [preview, setPreview] = useState<GlassyCarouselItem | null>(null);
  const [pageVisible, setPageVisible] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [cardFocused, setCardFocused] = useState(false);
  const [usedFallback, setUsedFallback] = useState<Record<string, boolean>>({});
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [detectedOrientations, setDetectedOrientations] = useState<
    Record<string, 'portrait' | 'landscape'>
  >({});
  const stage = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const gesture = useRef<{ x: number; y: number; time: number; horizontal: boolean } | null>(null);
  const wheelLockUntil = useRef(0);
  const suppressClickUntil = useRef(0);
  const focusSelection = useRef(false);
  const id = useId();
  const activeIndex = items.length ? wrap(index, items.length) : 0;
  const active = items[activeIndex];

  const isItemLandscape = (item: GlassyCarouselItem | undefined) => {
    if (!item) return false;
    const detected = detectedOrientations[item.id];
    if (detected) return detected === 'landscape';
    return !item.isPortrait;
  };

  const activeIsLandscape = layout === 'poster' && isItemLandscape(active);

  // Side wings always remain uniform portrait posters; only the active center card morphs to match orientation.
  const isNarrow = stageSize.width < 640;
  const wingW =
    layout === 'poster'
      ? Math.min(232, Math.max(104, stageSize.width * (isNarrow ? 0.28 : 0.19)), Math.max(120, (stageSize.height - 56) / 1.5))
      : Math.min(480, stageSize.width * 0.74);
  const wingH = Math.round(wingW * 1.48);
  const wingStep = wingW * (activeIsLandscape ? 0.68 : 0.82);

  let activeW = wingW;
  let activeH = wingH;
  if (layout === 'poster') {
    if (activeIsLandscape) {
      const targetH = Math.round(wingH * 1.0);
      const maxW = Math.round(stageSize.width * (isNarrow ? 0.86 : 0.46));
      activeW = Math.min(Math.round(targetH * (16 / 9)), maxW);
      activeH = Math.round(activeW / (16 / 9));
    } else {
      activeW = Math.round(wingW * 1.12);
      activeH = Math.min(Math.round(activeW * 1.52), Math.max(220, stageSize.height - 24));
    }
  }

  const cardWidth = wingW;
  const step = activeW / 2 + wingW * (activeIsLandscape ? 0.32 : 0.4);
  const getSlotX = (offset: number) => {
    const abs = Math.abs(offset);
    const sign = offset < 0 ? -1 : 1;
    if (abs <= 1) return sign * abs * step;
    return sign * (step + (abs - 1) * wingStep);
  };
  const running =
    playing && !reduced && !preview && !dragging && pageVisible && !hovered && !cardFocused && items.length > 1;
  const duration = Number.isFinite(interval) ? Math.max(2500, interval) : 6000;
  // Keep visible wings symmetric with 5 cards max on screen (2 left, 1 center, 2 right).
  const side = Math.min(2, Math.floor((items.length - 1) / 2));
  const before = side;
  const after = side;
  const slots =
    items.length > 1
      ? Array.from({ length: before + after + 3 }, (_, position) => index + position - before - 1)
      : [index];

  useEffect(() => setPlaying(autoPlay), [autoPlay]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!stage.current) return;
    const measure = () =>
      setStageSize({ width: stage.current!.clientWidth, height: stage.current!.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [items.length > 0]);
  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setIndex((current) => current + 1), duration);
    return () => clearTimeout(timer);
  }, [running, index, duration]);
  useEffect(() => {
    if (active) onSelect?.(active, activeIndex);
  }, [active, activeIndex, onSelect]);
  useEffect(() => {
    if (focusSelection.current) {
      stage.current?.querySelector<HTMLButtonElement>('.gc-card[data-active]')?.focus({ preventScroll: true });
      focusSelection.current = false;
    }
  }, [index]);
  useEffect(() => {
    if (preview && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!preview && dialog.current?.open) dialog.current.close();
  }, [preview]);

  const select = (next: number) => {
    setIndex(next);
    setDrag(0);
  };
  const open = (item: GlassyCarouselItem) => {
    if (performance.now() <= suppressClickUntil.current) return;
    if (onOpen) onOpen(item);
    else setPreview(item);
  };
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    gesture.current = { x: event.clientX, y: event.clientY, time: performance.now(), horizontal: false };
  };
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = gesture.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.horizontal && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      gesture.current = null;
      return;
    }
    if (!start.horizontal && Math.abs(dx) > 8) {
      start.horizontal = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    if (start.horizontal) setDrag(Math.max(-1.2, Math.min(1.2, dx / step)));
  };
  const pointerUp = (event: PointerEvent<HTMLDivElement>, cancel = false) => {
    const start = gesture.current;
    gesture.current = null;
    if (start?.horizontal) {
      const dx = event.clientX - start.x;
      const velocity = Math.abs(dx) / Math.max(1, performance.now() - start.time);
      if (!cancel && (Math.abs(dx) > Math.min(55, cardWidth * 0.18) || (Math.abs(dx) > 14 && velocity > 0.35))) {
        setIndex((current) => current + (dx < 0 ? 1 : -1));
      }
      suppressClickUntil.current = performance.now() + 300;
    }
    setDrag(0);
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  if (!active) return null;
  const video = trailerEmbed(preview?.trailerUrl);

  return (
    <section
      data-layout={layout}
      className={`gc-shell ${dark ? 'gc-dark' : ''} ${minimalFooter ? 'gc-minimal' : ''} ${className}`}
      aria-label={label}
      aria-roledescription="carousel"
      style={{ '--gc-card-width': `${cardWidth}px`, '--gc-duration': `${duration}ms`, ...style } as CSSProperties}
      onKeyDown={(event) => {
        if (preview || event.altKey || event.ctrlKey || event.metaKey) return;
        if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
          focusSelection.current = (event.target as HTMLElement).closest('.gc-card') !== null;
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          select(index + 1);
        }
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          select(index - 1);
        }
        if (event.key === 'Home') {
          event.preventDefault();
          select(0);
        }
        if (event.key === 'End') {
          event.preventDefault();
          select(items.length - 1);
        }
      }}
    >
      <style>{glassyCarouselStyles}</style>
      <div className="gc-atmosphere" aria-hidden="true" />
      <div
        className="gc-stage"
        ref={stage}
        data-dragging={dragging || undefined}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={(event) => pointerUp(event)}
        onPointerCancel={(event) => pointerUp(event, true)}
        onWheel={(event) => {
          if (items.length < 2) return;
          if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 18) return;
          const nowTs = performance.now();
          if (nowTs < wheelLockUntil.current) return;
          wheelLockUntil.current = nowTs + 340;
          select(index + (event.deltaX > 0 ? 1 : -1));
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setCardFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCardFocused(false);
        }}
      >
        <div className="gc-floor" aria-hidden="true" />
        {slots.map((slot) => {
          const item = items[wrap(slot, items.length)];
          const d = slot - index;
          const offset = d + drag;
          const abs = Math.abs(offset);
          const x = getSlotX(offset);
          const selected = slot === index;
          const cardW = layout === 'poster' ? (selected ? activeW : wingW) : undefined;
          const cardH = layout === 'poster' ? (selected ? activeH : wingH) : undefined;
          return (
            <button
              key={slot}
              type="button"
              className="gc-card"
              data-active={selected || undefined}
              tabIndex={selected ? 0 : -1}
              aria-label={
                selected
                  ? item.trailerUrl
                    ? `Watch ${item.title}`
                    : `Preview ${item.title}`
                  : `Select ${item.title}`
              }
              aria-current={selected ? 'true' : undefined}
              aria-hidden={d < -before || d > after || undefined}
              onPointerEnter={() => onWarm?.(item)}
              onTouchStart={() => onWarm?.(item)}
              onClick={() => {
                if (performance.now() < suppressClickUntil.current) return;
                if (selected) open(item);
                else select(index + d);
              }}
              style={
                {
                  width: cardW,
                  height: cardH,
                  transform: `translate3d(${x}px, ${selected ? -6 : Math.min(abs, 2) * 4}px, ${-Math.min(abs, 3) * 105}px) rotateY(${selected ? 0 : -Math.max(-26, Math.min(26, offset * 20))}deg) scale(${selected ? 1 : 1 - Math.min(abs, 3) * 0.055})`,
                  opacity: d < -before || d > after ? 0 : 1 - Math.min(abs, 2) * 0.06,
                  zIndex: 10 - Math.abs(d),
                  pointerEvents: d < -before || d > after ? 'none' : undefined,
                  '--gc-shade': Math.min(abs, 2) * 0.16,
                } as CSSProperties
              }
            >
              {layout === 'website' && (
                <span className="gc-browser-bar" aria-hidden="true">
                  <span className="gc-browser-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>{projectDomain(item.href)}</span>
                  <Maximize2 size={10} />
                </span>
              )}
              <span className="gc-poster">
                {(() => {
                  const src =
                    usedFallback[item.id] && item.fallbackImage ? item.fallbackImage : item.image;
                  const isLoaded = Boolean(loadedMap[src]);
                  return (
                    <>
                      {!isLoaded && <span className="gc-shimmer" aria-hidden="true" />}
                      <img
                        src={src}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        decoding="async"
                        loading={Math.abs(d) <= before ? 'eager' : 'lazy'}
                        fetchPriority={Math.abs(d) === 0 ? 'high' : 'auto'}
                        style={{ opacity: isLoaded ? 1 : 0 }}
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                            const isPortrait = img.naturalHeight > img.naturalWidth;
                            const nextOri = isPortrait ? 'portrait' : 'landscape';
                            setDetectedOrientations((prev) =>
                              prev[item.id] === nextOri ? prev : { ...prev, [item.id]: nextOri },
                            );
                            onOrientationDetected?.(item.id, isPortrait);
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
                    </>
                  );
                })()}
                <span className="gc-poster-shade" aria-hidden="true" />
                {item.trailerUrl && (
                  <span className="gc-watch" aria-hidden="true">
                    <Play size={12} fill="currentColor" strokeWidth={0} /> Watch reel
                  </span>
                )}
              </span>
              {layout === 'website' && (
                <span className="gc-card-info">
                  <span>
                    <strong>{item.title}</strong>
                    <span>{item.subtitle}</span>
                  </span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="gc-bottom">
        <div className="gc-active-info">
          <h2 key={active.id} className="gc-active-title">
            {active.title}
          </h2>
          {!minimalFooter && <p>{active.subtitle}</p>}
        </div>
        {!minimalFooter && (
          <>
            <div className="gc-dock" role="group" aria-label="Carousel controls">
              <span className="gc-position" aria-hidden="true">
                <span>{String(activeIndex + 1).padStart(2, '0')}</span>
                <span>/</span>
                <span>{String(items.length).padStart(2, '0')}</span>
              </span>
              <div className="gc-transport">
                <button
                  type="button"
                  onClick={() => select(index - 1)}
                  aria-label="Previous slide"
                  disabled={items.length < 2}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  className="gc-play-toggle"
                  onClick={() => setPlaying((value) => !value)}
                  aria-label={playing ? 'Pause carousel' : 'Play carousel'}
                  aria-pressed={playing}
                  disabled={reduced || items.length < 2}
                >
                  {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                </button>
                <button
                  type="button"
                  onClick={() => select(index + 1)}
                  aria-label="Next slide"
                  disabled={items.length < 2}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
            <p className="gc-hint">
              <span>Drag to explore</span>
              <span>or</span>
              <ArrowLeft size={11} />
              <ArrowRight size={11} />
              <span>to browse</span>
            </p>
          </>
        )}
      </div>

      <p className="gc-sr-only" aria-live="polite" aria-atomic="true">
        {!playing && `${active.title}. ${activeIndex + 1} of ${items.length}.`}
      </p>

      <dialog
        ref={dialog}
        className="gc-dialog"
        aria-labelledby={`${id}-preview-title`}
        onCancel={() => setPreview(null)}
        onClose={() => setPreview(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setPreview(null);
        }}
      >
        {preview && (
          <div className="gc-dialog-panel">
            <div className="gc-dialog-bar">
              <span>
                <i /> {video ? 'Reel preview' : projectDomain(preview.href)}
              </span>
              <button type="button" onClick={() => setPreview(null)}>
                <X size={14} /> Close
              </button>
            </div>
            <div className="gc-project-preview">
              {video ? (
                <iframe
                  src={video}
                  title={`${preview.title} preview`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <img src={preview.image} alt={`${preview.title} preview`} />
              )}
            </div>
            <div className="gc-dialog-caption">
              <div>
                <h2 id={`${id}-preview-title`}>{preview.title}</h2>
                <p>{preview.description || preview.subtitle}</p>
              </div>
              <span>{preview.subtitle}</span>
            </div>
            {(preview.trailerUrl || preview.href) && (
              <a
                className="gc-external"
                href={preview.trailerUrl || preview.href}
                target="_blank"
                rel="noreferrer"
              >
                {preview.trailerUrl ? 'Watch on YouTube' : preview.linkLabel || 'Visit link'}{' '}
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
