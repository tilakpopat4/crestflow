import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowDown } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { useActiveInViewport } from '../../test-landing/animationCache';
import type { PortfolioWorkItem } from '../../types/portfolio';

export interface HeroClientCard {
  id: string;
  name: string;
  subtitle: string;
  workSummary: string;
  initial: string;
  avatarUrl?: string;
  socialUrl?: string;
  hashtag: string;
}

export interface HeroClientScrollHandle {
  consumeWheel: (delta: number) => 'consumed' | 'next' | 'prev';
  canExit: (dir: 'next' | 'prev') => boolean;
  step: (dir: 1 | -1) => void;
}

export interface HeroClientsSwiperProps {
  works: PortfolioWorkItem[];
  /** Optional pre-resolved client cards from crestEngine (custom / works / dashboard board). */
  clients?: HeroClientCard[];
  hashtags?: string[];
  onWorkWithMe: () => void;
  /** Pauses the ticker cleanly while a full-screen buffer/loader overlay is visible. */
  paused?: boolean;
  /** Pauses the ticker while the parent full-viewport scene is offscreen. */
  activeScene?: boolean;
  /** Fired (with cooldown) when the user scrolls/drags/arrows past #YouAreNext. */
  onAdvancePastCta?: () => void;
  /** Optional imperative handle so the parent stage can route ALL wheel/key/swipe events through this strip. */
  controlRef?: React.MutableRefObject<HeroClientScrollHandle | null>;
  className?: string;
}

const FIRST_HASHTAG = '#PreviousWork';
const LAST_HASHTAG = '#YouAreNext';
const MIDDLE_HASHTAGS = [
  '#Innovator',
  '#Storyteller',
  '#Filmmaker',
  '#VisualCraft',
  '#Editor',
];

const SLOT_WIDTH_DESKTOP = 248;
const SLOT_WIDTH_MOBILE = 224;
const DRAG_THRESHOLD_PX = 6;

/** Normalizes brand labels so duplicates like "Tilak Popat Films (TPF)" merge cleanly. */
function normalizeClientBrand(raw: string): { key: string; name: string; location: string } {
  const cleaned = raw.trim();
  const parenMatch = cleaned.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  const baseName = (parenMatch ? parenMatch[1] : cleaned).trim();
  const meta = parenMatch ? parenMatch[2].trim() : '';
  const isShortAcronym = Boolean(meta && /^[A-Z0-9]{2,5}$/.test(meta));
  return {
    key: baseName.toLowerCase().replace(/[^a-z0-9]+/g, ''),
    name: baseName,
    location: isShortAcronym ? '' : meta,
  };
}

/** Extracts an explicit brand name from a title like "Gold Portal For JCOM Bank" when clientLabel is empty. */
function inferBrandFromTitle(title: string): string {
  const match = title.match(/\bfor\s+([A-Z][A-Za-z0-9&.\s]{2,})$/i);
  return match ? match[1].trim() : '';
}

/** Builds deduplicated previous-client cards straight from a creator's dashboard works. */
export function buildPreviousClientsFromWorks(
  works: PortfolioWorkItem[],
  middleHashtags: string[] = MIDDLE_HASHTAGS,
): HeroClientCard[] {
  const grouped = new Map<
    string,
    {
      name: string;
      location: string;
      categories: Set<string>;
      titles: Set<string>;
      count: number;
    }
  >();

  for (const work of works) {
    const rawLabel = work.clientLabel?.trim() || inferBrandFromTitle(work.title);
    if (!rawLabel) continue;
    const { key, name, location } = normalizeClientBrand(rawLabel);
    if (!key) continue;

    const existing = grouped.get(key);
    const cleanTitle = work.title.replace(/chapater/i, 'Chapter').trim();
    if (existing) {
      existing.count += 1;
      if (!existing.location && location) existing.location = location;
      if (work.category) existing.categories.add(work.category);
      if (cleanTitle) existing.titles.add(cleanTitle);
    } else {
      grouped.set(key, {
        name,
        location,
        categories: new Set(work.category ? [work.category] : []),
        titles: new Set(cleanTitle ? [cleanTitle] : []),
        count: 1,
      });
    }
  }

  return Array.from(grouped.entries()).map(([key, entry], idx) => {
    const catList = Array.from(entry.categories);
    const subtitle = entry.location
      ? entry.location
      : `${entry.count} ${entry.count === 1 ? 'project' : 'projects'}`;
    const summaryTitles = Array.from(entry.titles).slice(0, 2).join(' · ');
    const summaryCats = catList.slice(0, 2).join(' · ');
    const workSummary = summaryTitles || summaryCats || 'Creative Production';

    // First slot is always #PreviousWork; remaining client slots cycle creator hashtags.
    const hashtag =
      idx === 0
        ? FIRST_HASHTAG
        : middleHashtags[(idx - 1) % middleHashtags.length] || '#Creator';

    return {
      id: key,
      name: entry.name,
      subtitle,
      workSummary:
        summaryCats && summaryTitles !== summaryCats
          ? `${summaryTitles} — ${summaryCats}`
          : workSummary,
      initial: entry.name.charAt(0).toUpperCase(),
      hashtag,
    };
  });
}

/**
 * Finite, scroll-only GPU-composited GSAP strip for previous clients & hashtags.
 * Glides smoothly left-to-right from #PreviousWork through every client to #YouAreNext
 * via sleep-on-settle gsap.ticker, wheel input, or 1:1 pointer drag (zero idle CPU, zero auto-drift).
 */
export const HeroClientsSwiper: React.FC<HeroClientsSwiperProps> = ({
  works,
  clients: clientsProp,
  hashtags,
  onWorkWithMe,
  paused = false,
  activeScene = true,
  onAdvancePastCta,
  controlRef,
  className,
}) => {
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const nextCardRefs = useRef<(HTMLElement | null)[]>([]);
  const lastXRef = useRef<number[]>([]);
  const stageWidthRef = useRef(836);
  const activeInView = useActiveInViewport(stageRef, '120px');
  const [isDragging, setIsDragging] = useState(false);
  const ctaWheelAccumRef = useRef(0);
  const ctaResetTimerRef = useRef(0);
  const lastAdvanceAtRef = useRef(0);
  const wakeTickerRef = useRef<(() => void) | null>(null);
  const hasControlRef = Boolean(controlRef);
  const onAdvancePastCtaRef = useRef(onAdvancePastCta);
  onAdvancePastCtaRef.current = onAdvancePastCta;

  const tryAdvancePastCta = () => {
    const cb = onAdvancePastCtaRef.current;
    if (!cb) return;
    const now = performance.now();
    if (now - lastAdvanceAtRef.current < 520) return;
    lastAdvanceAtRef.current = now;
    ctaWheelAccumRef.current = 0;
    cb();
  };

  const clients = useMemo(
    () =>
      clientsProp && clientsProp.length > 0
        ? clientsProp
        : buildPreviousClientsFromWorks(works, hashtags?.length ? hashtags : MIDDLE_HASHTAGS),
    [clientsProp, works, hashtags],
  );

  // Finite single-pass ordered strip: #PreviousWork clients -> "You can be next" CTA card (no looping duplicates).
  const baseSlides = useMemo(
    () => [
      ...clients.map((client) => ({ kind: 'client' as const, client })),
      { kind: 'cta' as const, hashtag: LAST_HASHTAG },
    ],
    [clients],
  );

  const renderedSlides = baseSlides;
  const totalCount = renderedSlides.length;

  const stateRef = useRef({
    offset: 0,
    targetOffset: 0,
    minOffset: 0,
    dragging: false,
    pointerId: -1,
    captured: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    dragVel: 0,
    slotWidth: SLOT_WIDTH_DESKTOP,
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || totalCount === 0) return;

    const st = stateRef.current;
    const syncMetrics = (w: number) => {
      st.slotWidth = w < 640 ? SLOT_WIDTH_MOBILE : SLOT_WIDTH_DESKTOP;
      const trackWidth = totalCount * st.slotWidth;
      const rightPad = w < 640 ? 28 : 44;
      st.minOffset = Math.min(0, w - trackWidth - rightPad);
      st.offset = gsap.utils.clamp(st.minOffset, 0, st.offset);
      st.targetOffset = gsap.utils.clamp(st.minOffset, 0, st.targetOffset);
    };
    stageWidthRef.current = stage.clientWidth || 836;
    syncMetrics(stageWidthRef.current);
    lastXRef.current = [];

    const applyPositions = (force = false) => {
      const stageWidth = stageWidthRef.current;
      const slotW = st.slotWidth;
      const highlightPad = stageWidth < 640 ? 18 : 36;

      let anyCtaVisible = false;
      for (let i = 0; i < totalCount; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;
        if (force) {
          el.style.width = `${slotW}px`;
        }
        const x = i * slotW + st.offset;
        if (!force && lastXRef.current[i] !== undefined && Math.abs(x - lastXRef.current[i]) < 0.08) {
          if (renderedSlides[i]?.kind === 'cta') {
            const center = x + slotW * 0.5;
            if (center > highlightPad && center < stageWidth - highlightPad) anyCtaVisible = true;
          }
          continue;
        }
        lastXRef.current[i] = x;
        el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

        // Highlight the "You can be next" card once scrolled into view at the end of the strip.
        if (renderedSlides[i]?.kind === 'cta') {
          const cardEl = nextCardRefs.current[i];
          const center = x + slotW * 0.5;
          const visible = center > highlightPad && center < stageWidth - highlightPad;
          if (visible) anyCtaVisible = true;
          if (cardEl) {
            const flag = visible ? 'true' : 'false';
            if (cardEl.getAttribute('data-highlighted') !== flag) {
              cardEl.setAttribute('data-highlighted', flag);
            }
          }
        }
      }
      ctaWheelAccumRef.current = anyCtaVisible ? ctaWheelAccumRef.current : 0;
    };

    const isAtEnd = () =>
      st.minOffset === 0 || (st.targetOffset <= st.minOffset + 6 && st.offset <= st.minOffset + 34);

    const isAtStart = () =>
      st.minOffset === 0 || (st.targetOffset >= -6 && st.offset >= -34);

    let ticking = false;

    const stopTicker = () => {
      if (!ticking) return;
      ticking = false;
      gsap.ticker.remove(tick);
    };

    const tick = (_time: number, deltaMs: number) => {
      if (!activeInView || paused || !activeScene || st.dragging) {
        stopTicker();
        return;
      }

      const diff = st.targetOffset - st.offset;
      if (Math.abs(diff) < 0.15) {
        if (diff !== 0) {
          st.offset = st.targetOffset;
          applyPositions();
        }
        stopTicker();
        return;
      }
      const dt = Math.min(deltaMs / 1000, 0.05);
      // Smooth ease-out glide as the viewer scrolls left -> right through clients.
      const blend = reduced ? 1 : 1 - Math.exp(-5.4 * dt);
      st.offset += diff * blend;
      applyPositions();
    };

    const wakeTicker = () => {
      if (!activeInView || paused || !activeScene || st.dragging || ticking) return;
      ticking = true;
      gsap.ticker.add(tick);
    };
    wakeTickerRef.current = wakeTicker;

    const resetCtaAccumSoon = () => {
      if (ctaResetTimerRef.current) window.clearTimeout(ctaResetTimerRef.current);
      ctaResetTimerRef.current = window.setTimeout(() => {
        ctaWheelAccumRef.current = 0;
        ctaResetTimerRef.current = 0;
      }, 260);
    };

    const consumeWheel = (rawDelta: number): 'consumed' | 'next' | 'prev' => {
      if (Math.abs(rawDelta) < 0.5) return 'consumed';
      const clampedDelta = Math.max(-180, Math.min(180, rawDelta));

      if (clampedDelta > 0 && isAtEnd()) {
        ctaWheelAccumRef.current += clampedDelta;
        resetCtaAccumSoon();
        if (ctaWheelAccumRef.current >= 64) {
          ctaWheelAccumRef.current = 0;
          return 'next';
        }
        return 'consumed';
      }

      if (clampedDelta < 0 && isAtStart()) {
        ctaWheelAccumRef.current = 0;
        return 'prev';
      }

      if (clampedDelta < 0) ctaWheelAccumRef.current = 0;
      // Smooth, measured scroll progression strictly within [minOffset, 0] (left -> right).
      st.targetOffset = gsap.utils.clamp(st.minOffset, 0, st.targetOffset - clampedDelta * 1.15);
      wakeTicker();
      return 'consumed';
    };

    if (controlRef) {
      controlRef.current = {
        consumeWheel,
        canExit: (dir) => (dir === 'next' ? isAtEnd() : isAtStart()),
        step: (dir) => {
          st.targetOffset = gsap.utils.clamp(st.minOffset, 0, st.targetOffset - dir * st.slotWidth);
          wakeTicker();
        },
      };
    }

    // Place every card cleanly from left edge before first paint.
    applyPositions(true);
    if (Math.abs(st.targetOffset - st.offset) >= 0.15) {
      wakeTicker();
    }

    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX < 0.5 && absY < 0.5) return;
      e.preventDefault();
      e.stopPropagation();
      const rawDelta = absX > absY ? e.deltaX : e.deltaY;
      const result = consumeWheel(rawDelta);
      if (result === 'next' && onAdvancePastCtaRef.current) {
        tryAdvancePastCta();
      }
    };

    if (!hasControlRef) {
      stage.addEventListener('wheel', onWheel, { passive: false });
    }

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) {
        stageWidthRef.current = w;
        syncMetrics(w);
        applyPositions(true);
      }
    });
    ro.observe(stage);

    return () => {
      stopTicker();
      wakeTickerRef.current = null;
      if (controlRef) controlRef.current = null;
      if (!hasControlRef) stage.removeEventListener('wheel', onWheel);
      ro.disconnect();
      if (ctaResetTimerRef.current) window.clearTimeout(ctaResetTimerRef.current);
    };
  }, [totalCount, renderedSlides, reduced, activeInView, paused, activeScene, controlRef, hasControlRef]);

  const resetDrag = () => {
    const st = stateRef.current;
    st.dragging = false;
    st.captured = false;
    st.pointerId = -1;
    setIsDragging(false);
  };

  useEffect(() => {
    if (!activeScene || paused) resetDrag();
  }, [activeScene, paused]);

  useEffect(() => {
    window.addEventListener('blur', resetDrag);
    return () => window.removeEventListener('blur', resetDrag);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Let clicks on the "Work with me" button fire cleanly without drag interference.
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const st = stateRef.current;
    st.dragging = true;
    st.captured = false;
    st.pointerId = e.pointerId;
    st.startX = e.clientX;
    st.lastX = e.clientX;
    st.lastTime = performance.now();
    st.dragVel = 0;
    st.targetOffset = st.offset;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;

    const dxTotal = e.clientX - st.startX;
    if (!st.captured && Math.abs(dxTotal) > DRAG_THRESHOLD_PX) {
      st.captured = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable.
      }
    }

    const now = performance.now();
    const dt = Math.max((now - st.lastTime) / 1000, 0.008);
    const dx = e.clientX - st.lastX;
    st.offset = gsap.utils.clamp(st.minOffset, 0, st.offset + dx);
    st.targetOffset = st.offset;
    for (let i = 0; i < totalCount; i++) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const x = i * st.slotWidth + st.offset;
      lastXRef.current[i] = x;
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      if (renderedSlides[i]?.kind === 'cta') {
        const cardEl = nextCardRefs.current[i];
        const center = x + st.slotWidth * 0.5;
        const pad = stageWidthRef.current < 640 ? 18 : 36;
        const vis = center > pad && center < stageWidthRef.current - pad;
        cardEl?.setAttribute('data-highlighted', vis ? 'true' : 'false');
      }
    }
    st.dragVel = st.dragVel * 0.45 + (dx / dt) * 0.55;
    st.lastX = e.clientX;
    st.lastTime = now;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;
    st.dragging = false;
    if (st.captured) {
      st.captured = false;
      setIsDragging(false);
      const projected = st.offset + st.dragVel * 0.22;
      st.targetOffset = gsap.utils.clamp(st.minOffset, 0, projected);
      wakeTickerRef.current?.();
      if (st.offset <= st.minOffset + 34 && st.dragVel < -380 && onAdvancePastCtaRef.current) {
        tryAdvancePastCta();
      }
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors.
      }
    }
    st.pointerId = -1;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (st.minOffset === 0 || st.offset <= st.minOffset + 24) {
        if (onAdvancePastCtaRef.current) {
          tryAdvancePastCta();
          return;
        }
      }
      st.targetOffset = gsap.utils.clamp(st.minOffset, 0, st.targetOffset - st.slotWidth);
      wakeTickerRef.current?.();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      st.targetOffset = gsap.utils.clamp(st.minOffset, 0, st.targetOffset + st.slotWidth);
      wakeTickerRef.current?.();
    }
  };

  return (
    <div
      className={cn('cf-vid-clients-shell relative w-full min-w-0', className)}
      aria-label="Previous clients and creator tags"
    >
      <div
        ref={stageRef}
        role="region"
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label="Previous clients — hover to pause and scroll horizontally"
        data-dragging={isDragging ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={resetDrag}
        onKeyDown={handleKeyDown}
        className="cf-vid-clients-stage cf-vid-clients-mask relative w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
      >
        {renderedSlides.map((slide, idx) => {
          const isOdd = idx % 2 === 1;
          const slotKey =
            slide.kind === 'client'
              ? `${slide.client.id}-${idx}`
              : `cta-${idx}`;

          return (
            <div
              key={slotKey}
              ref={(el) => {
                slotRefs.current[idx] = el;
              }}
              className={cn(
                'cf-vid-client-slot w-[224px] sm:w-[248px] flex flex-col gap-1.5 px-1.5',
                isOdd && 'flex-col-reverse',
              )}
            >
              {slide.kind === 'client' ? (
                <>
                  <article
                    role={slide.client.socialUrl ? 'link' : undefined}
                    tabIndex={slide.client.socialUrl ? 0 : undefined}
                    title={slide.client.socialUrl ? `Visit ${slide.client.name} on Instagram` : undefined}
                    onClick={() => {
                      if (stateRef.current.captured || !slide.client.socialUrl) return;
                      window.open(slide.client.socialUrl, '_blank', 'noopener,noreferrer');
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && slide.client.socialUrl) {
                        e.preventDefault();
                        window.open(slide.client.socialUrl, '_blank', 'noopener,noreferrer');
                      }
                    }}
                    className={cn(
                      'cf-vid-client-card flex h-[106px] flex-col justify-between p-3.5',
                      slide.client.socialUrl && 'cursor-pointer transition-[border-color,transform] duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#F7F7F8]/35 active:scale-[0.98]',
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <HeroClientAvatar name={slide.client.name} initial={slide.client.initial} avatarUrl={slide.client.avatarUrl} />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold leading-tight text-[#F7F7F8]">
                          {slide.client.name}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[#A1A1AA]">
                          {slide.client.subtitle}
                        </p>
                      </div>
                    </div>

                    <p className="line-clamp-2 text-[12px] leading-[1.35] text-[#D4D4D8]">
                      {slide.client.workSummary}
                    </p>
                  </article>

                  <div
                    className="cf-vid-hashtag-tile flex h-[68px] items-center justify-center px-3"
                    data-bookend={idx === 0 ? 'true' : undefined}
                  >
                    <span className="cf-vid-hashtag-grid" aria-hidden="true" />
                    <span
                      className={cn(
                        'relative z-10 text-[16px] font-bold tracking-[-0.025em]',
                        idx === 0 ? 'cf-vid-hashtag-glow' : 'text-[#A1A1AA]',
                      )}
                    >
                      {idx === 0 ? FIRST_HASHTAG : slide.client.hashtag}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <article
                    ref={(el) => {
                      nextCardRefs.current[idx] = el;
                    }}
                    data-highlighted="false"
                    className="cf-vid-next-card flex h-[106px] flex-col justify-between p-3.5"
                  >
                    <p className="text-[15px] font-bold leading-tight tracking-[-0.02em] text-[#0B0B0E]">
                      You can be next
                    </p>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onWorkWithMe();
                      }}
                      className="cf-vid-next-btn inline-flex min-h-[38px] sm:min-h-0 h-[34px] w-fit items-center gap-2 rounded-full px-4 text-[12.5px] font-semibold cursor-pointer"
                    >
                      <span className="cf-vid-next-label">Work with me</span>
                      <ArrowDown
                        size={14}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className="cf-vid-next-arrow"
                      />
                    </button>
                  </article>

                  <div
                    className="cf-vid-hashtag-tile flex h-[68px] items-center justify-center px-3"
                    data-bookend="true"
                  >
                    <span className="cf-vid-hashtag-grid" aria-hidden="true" />
                    <span className="cf-vid-hashtag-glow relative z-10 text-[16px] font-bold tracking-[-0.025em]">
                      {LAST_HASHTAG}
                    </span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

function HeroClientAvatar({ name, initial, avatarUrl }: { name: string; initial: string; avatarUrl?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [avatarUrl]);

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="cf-vid-client-avatar h-8 w-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="cf-vid-client-avatar inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
    >
      {initial}
    </span>
  );
}

export default HeroClientsSwiper;
