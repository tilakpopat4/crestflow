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

export interface HeroClientsSwiperProps {
  works: PortfolioWorkItem[];
  /** Optional pre-resolved client cards from crestEngine (custom / works / dashboard board). */
  clients?: HeroClientCard[];
  hashtags?: string[];
  onWorkWithMe: () => void;
  /** Pauses the ticker cleanly while a full-screen buffer/loader overlay is visible. */
  paused?: boolean;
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
const AUTO_SPEED_PX_PER_SEC = 38; // Smooth continuous left-to-right drift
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
 * Infinite GPU-composited GSAP marquee strip for previous clients & hashtags.
 * Continuously glides left-to-right via gsap.ticker; smoothly decelerates to a halt
 * on hover/focus and becomes directly scrollable via wheel or 1:1 drag (zero React re-renders/frame).
 */
export const HeroClientsSwiper: React.FC<HeroClientsSwiperProps> = ({
  works,
  clients: clientsProp,
  hashtags,
  onWorkWithMe,
  paused = false,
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

  const clients = useMemo(
    () =>
      clientsProp && clientsProp.length > 0
        ? clientsProp
        : buildPreviousClientsFromWorks(works, hashtags?.length ? hashtags : MIDDLE_HASHTAGS),
    [clientsProp, works, hashtags],
  );

  // Build ordered slots: all client cards followed by the "You can be next" CTA card.
  // Two seamless cycles guarantee zero visible wrap gaps even on ultrawide monitors.
  const baseSlides = useMemo(
    () => [
      ...clients.map((client) => ({ kind: 'client' as const, client })),
      { kind: 'cta' as const, hashtag: LAST_HASHTAG },
    ],
    [clients],
  );

  const renderedSlides = useMemo(
    () => [...baseSlides, ...baseSlides],
    [baseSlides],
  );

  const totalCount = renderedSlides.length;

  const stateRef = useRef({
    offset: 0,
    autoVel: 0,
    impulseVel: 0,
    hovered: false,
    focused: false,
    touchPaused: false,
    dragging: false,
    pointerId: -1,
    captured: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    dragVel: 0,
    resumeTimer: 0,
    slotWidth: SLOT_WIDTH_DESKTOP,
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || totalCount === 0) return;

    const st = stateRef.current;
    const baseSpeed = reduced ? 0 : AUTO_SPEED_PX_PER_SEC;
    st.autoVel = baseSpeed;
    const syncSlotWidth = (w: number) => {
      st.slotWidth = w < 640 ? SLOT_WIDTH_MOBILE : SLOT_WIDTH_DESKTOP;
    };
    stageWidthRef.current = stage.clientWidth || 836;
    syncSlotWidth(stageWidthRef.current);
    lastXRef.current = [];

    const applyPositions = (force = false) => {
      const stageWidth = stageWidthRef.current;
      const slotW = st.slotWidth;
      const totalWidth = totalCount * slotW;
      const wrapMin = -slotW * 1.1;
      const wrapMax = wrapMin + totalWidth;
      const wrap = gsap.utils.wrap(wrapMin, wrapMax);
      const highlightPad = stageWidth < 640 ? 34 : 88;

      for (let i = 0; i < totalCount; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;
        if (force) {
          el.style.width = `${slotW}px`;
        }
        const x = wrap(i * slotW + st.offset);
        if (!force && lastXRef.current[i] !== undefined && Math.abs(x - lastXRef.current[i]) < 0.08) {
          continue;
        }
        lastXRef.current[i] = x;
        el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

        // Highlight the "You can be next" card smoothly while clearly visible inside the viewport.
        if (renderedSlides[i]?.kind === 'cta') {
          const cardEl = nextCardRefs.current[i];
          if (cardEl) {
            const center = x + slotW * 0.5;
            const visible = center > highlightPad && center < stageWidth - highlightPad;
            const flag = visible ? 'true' : 'false';
            if (cardEl.getAttribute('data-highlighted') !== flag) {
              cardEl.setAttribute('data-highlighted', flag);
            }
          }
        }
      }
    };

    const tick = (_time: number, deltaMs: number) => {
      // Sleep completely while scrolled offscreen, tab hidden, or buffer loader is covering the viewport.
      if (!activeInView || paused) return;

      const dt = Math.min(deltaMs / 1000, 0.05);
      const stopped = st.hovered || st.focused || st.touchPaused || st.dragging;
      const targetAuto = stopped ? 0 : baseSpeed;

      // Smooth exponential ease-out deceleration on hover/touch and gentle ramp-up on leave.
      const autoBlend = 1 - Math.exp(-(stopped ? 10 : 4.2) * dt);
      st.autoVel += (targetAuto - st.autoVel) * autoBlend;
      if (Math.abs(st.autoVel) < 0.05 && stopped) st.autoVel = 0;

      if (!st.dragging) {
        const totalVel = st.autoVel + st.impulseVel;
        if (Math.abs(totalVel) < 0.05) {
          st.impulseVel = 0;
          return;
        }
        st.offset += totalVel * dt;
        // Exponential friction for silky wheel/drag inertia.
        st.impulseVel *= Math.exp(-5.0 * dt);
        if (Math.abs(st.impulseVel) < 0.5) st.impulseVel = 0;
      }

      applyPositions();
    };

    // Place every card immediately before the first frame paints.
    applyPositions(true);
    const tickerActive = activeInView && !paused;
    if (tickerActive) {
      gsap.ticker.add(tick);
    }

    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX < 0.5 && absY < 0.5) return;
      // Only hijack vertical wheel while hovered/focused over the strip.
      e.preventDefault();
      const rawDelta = absX > absY ? e.deltaX : e.deltaY;
      // Scroll down/right advances naturally along the strip with smooth momentum.
      st.impulseVel = gsap.utils.clamp(-1400, 1400, st.impulseVel - rawDelta * 6.5);
    };

    stage.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) {
        stageWidthRef.current = w;
        syncSlotWidth(w);
        applyPositions(true);
      }
    });
    ro.observe(stage);

    return () => {
      if (tickerActive) {
        gsap.ticker.remove(tick);
      }
      stage.removeEventListener('wheel', onWheel);
      ro.disconnect();
      if (st.resumeTimer) window.clearTimeout(st.resumeTimer);
    };
  }, [totalCount, renderedSlides, reduced, activeInView, paused]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const st = stateRef.current;
    if (st.resumeTimer) {
      window.clearTimeout(st.resumeTimer);
      st.resumeTimer = 0;
    }
    st.hovered = true;
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const st = stateRef.current;
    if (st.resumeTimer) window.clearTimeout(st.resumeTimer);
    st.resumeTimer = window.setTimeout(() => {
      st.hovered = false;
      st.resumeTimer = 0;
    }, 160);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Let clicks on the "Work with me" button fire cleanly without drag interference.
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const st = stateRef.current;
    if (e.pointerType !== 'mouse') {
      if (st.resumeTimer) window.clearTimeout(st.resumeTimer);
      st.touchPaused = true;
    }
    st.dragging = true;
    st.captured = false;
    st.pointerId = e.pointerId;
    st.startX = e.clientX;
    st.lastX = e.clientX;
    st.lastTime = performance.now();
    st.dragVel = 0;
    st.impulseVel = 0;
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
    st.offset += dx;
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
      st.impulseVel = gsap.utils.clamp(-1400, 1400, st.dragVel);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors.
      }
    }
    if (e.pointerType !== 'mouse') {
      if (st.resumeTimer) window.clearTimeout(st.resumeTimer);
      st.resumeTimer = window.setTimeout(() => {
        st.touchPaused = false;
        st.resumeTimer = 0;
      }, 1500);
    }
    st.pointerId = -1;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stateRef.current.impulseVel = -620;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stateRef.current.impulseVel = 620;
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
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onFocusCapture={(e) => {
          const target = e.target as HTMLElement;
          if (target.matches(':focus-visible')) {
            stateRef.current.focused = true;
          }
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            stateRef.current.focused = false;
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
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
              style={{ width: SLOT_WIDTH_DESKTOP }}
              className={cn(
                'cf-vid-client-slot flex flex-col gap-1.5 px-1.5',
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
                      slide.client.socialUrl && 'cursor-pointer transition-colors hover:border-[#F7F7F8]/35',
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

                  <div className="cf-vid-hashtag-tile flex h-[68px] items-center justify-center px-3">
                    <span className="cf-vid-hashtag-grid" aria-hidden="true" />
                    <span className="relative z-10 text-[16px] font-bold tracking-[-0.025em] text-[#A1A1AA]">
                      {slide.client.hashtag}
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

                  <div className="cf-vid-hashtag-tile flex h-[68px] items-center justify-center px-3">
                    <span className="cf-vid-hashtag-grid" aria-hidden="true" />
                    <span className="relative z-10 text-[16px] font-bold tracking-[-0.025em] text-[#F7F7F8]">
                      {slide.hashtag}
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
