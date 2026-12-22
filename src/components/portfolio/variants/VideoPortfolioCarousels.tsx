import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Film, Image as ImageIcon, Play } from 'lucide-react';
import type { PortfolioWorkItem } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';

export type PreviewCacheState = 'idle' | 'loading' | 'ready';

/**
 * Lightweight in-memory preview cache for video posters / preview clips.
 * Pre-warms image posters and flags entries ready so hover & click feel instant.
 */
export function usePreviewCache(works: PortfolioWorkItem[]) {
  const cacheRef = useRef<Map<string, PreviewCacheState>>(new Map());
  const [cacheVersion, setCacheVersion] = useState(0);

  const warmPreview = useCallback((work: PortfolioWorkItem) => {
    const current = cacheRef.current.get(work.id);
    if (current === 'ready' || current === 'loading') return;

    if (!work.thumbnailUrl) {
      cacheRef.current.set(work.id, 'ready');
      setCacheVersion((v) => v + 1);
      return;
    }

    cacheRef.current.set(work.id, 'loading');
    const img = new window.Image();
    img.onload = () => {
      cacheRef.current.set(work.id, 'ready');
      setCacheVersion((v) => v + 1);
    };
    img.onerror = () => {
      cacheRef.current.set(work.id, 'ready');
      setCacheVersion((v) => v + 1);
    };
    img.src = work.thumbnailUrl;
  }, []);

  useEffect(() => {
    works.slice(0, 2).forEach(warmPreview);
  }, [works, warmPreview]);

  const getStatus = useCallback(
    (id: string): PreviewCacheState => {
      void cacheVersion;
      return cacheRef.current.get(id) ?? 'idle';
    },
    [cacheVersion],
  );

  return { warmPreview, getStatus };
}

export interface StillFrameItem {
  id: string;
  title: string;
  subtitle: string;
  frameCode: string;
  aspectLabel: string;
  gradeLabel: string;
  client: string;
  surfaceTint: string;
  accentLine: string;
}

export const DUMMY_STILL_FRAMES: StillFrameItem[] = [
  {
    id: 'still-1',
    title: 'Kala Roasters — Steam & Brass Macro',
    subtitle: 'Hero still pulled from the 4K Alexa Mini commercial master.',
    frameCode: 'FRAME 0142',
    aspectLabel: '16:9 Cinema',
    gradeLabel: 'Kodak 2383 LUT',
    client: 'Kala Coffee Co.',
    surfaceTint: 'linear-gradient(135deg, #1B1B22 0%, #2A2A33 55%, #131318 100%)',
    accentLine: '#E0002B',
  },
  {
    id: 'still-2',
    title: 'Apex Form — Tunnel Sprint Keyframe',
    subtitle: 'High-contrast silhouette frame used for paid social thumbnails.',
    frameCode: 'FRAME 0388',
    aspectLabel: '4:5 Editorial',
    gradeLabel: 'Silver Mono',
    client: 'Apex Fitness',
    surfaceTint: 'linear-gradient(145deg, #131318 0%, #1B1B22 50%, #2A2A33 100%)',
    accentLine: '#2DD4A0',
  },
  {
    id: 'still-3',
    title: 'Crest OS — Anodized Bezel Study',
    subtitle: 'Hard specular rim lighting captured at 120fps slow motion.',
    frameCode: 'FRAME 0610',
    aspectLabel: '16:9 Wide',
    gradeLabel: 'Neutral Rec.709',
    client: 'Crest Hardware',
    surfaceTint: 'linear-gradient(125deg, #2A2A33 0%, #131318 60%, #0B0B0E 100%)',
    accentLine: '#FFB020',
  },
  {
    id: 'still-4',
    title: 'Mumbai Night Run — Wet Asphalt Pan',
    subtitle: 'Handheld street documentary still with subtle halation pass.',
    frameCode: 'FRAME 0894',
    aspectLabel: '3:2 Still',
    gradeLabel: 'Night Halation',
    client: 'Stride Club',
    surfaceTint: 'linear-gradient(160deg, #0B0B0E 0%, #1B1B22 55%, #2A2A33 100%)',
    accentLine: '#F7F7F8',
  },
];

interface VideoReelCarouselProps {
  works: PortfolioWorkItem[];
  extra: VariantExtraData;
  activeIndex: number;
  onActiveIndexChange: (next: number) => void;
  onSelectWork: (work: PortfolioWorkItem) => void;
  onWarmPreview: (work: PortfolioWorkItem) => void;
  getCacheStatus: (id: string) => PreviewCacheState;
}

/**
 * Horizontal video reel carousel layout used when the user uploads video items.
 */
export const VideoReelCarousel: React.FC<VideoReelCarouselProps> = ({
  works,
  extra,
  activeIndex,
  onActiveIndexChange,
  onSelectWork,
  onWarmPreview,
  getCacheStatus,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.children.item(activeIndex) as HTMLElement | null;
    if (!card) return;
    track.scrollTo({
      left: Math.max(0, card.offsetLeft - 8),
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, [activeIndex, reduced]);

  if (works.length === 0) return null;

  return (
    <div className="space-y-4">
      <div
        ref={trackRef}
        className="cf-vid-scroll-strip flex gap-4 overflow-x-auto snap-x snap-mandatory pb-1"
      >
        {works.map((work, idx) => {
          const meta = extra.projectMeta[work.id] || {};
          const isPortrait = work.isPortrait || meta.aspect === 'portrait';
          const isActive = idx === activeIndex;
          const cached = getCacheStatus(work.id) === 'ready';

          return (
            <motion.button
              key={work.id}
              type="button"
              onMouseEnter={() => onWarmPreview(work)}
              onFocus={() => {
                onWarmPreview(work);
                onActiveIndexChange(idx);
              }}
              onClick={() => {
                onActiveIndexChange(idx);
                onSelectWork(work);
              }}
              whileHover={reduced ? undefined : { y: -3 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={`cf-vid-reel-card cf-vid-inner-bubble snap-start shrink-0 w-[268px] sm:w-[300px] p-3 text-left flex flex-col gap-3 cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#FF2D4A] ${
                isActive ? 'ring-1 ring-[#A1A1AA]/40' : ''
              }`}
            >
              <div
                className="cf-vid-dark-card cf-vid-showcase-card w-full aspect-[4/3] p-4 flex flex-col justify-between"
                style={{ borderRadius: '22px' }}
              >
                <div
                  className="cf-vid-showcase-backdrop"
                  style={{
                    background:
                      idx % 2 === 0
                        ? 'radial-gradient(circle at 22% 24%, #2A2A33 0%, #131318 55%, #0B0B0E 100%)'
                        : 'radial-gradient(circle at 78% 20%, #2A2A33 0%, #1B1B22 52%, #0B0B0E 100%)',
                  }}
                />
                <div className="cf-vid-showcase-sheen" />

                <div className="relative z-10 flex items-center justify-between gap-2 text-[10px] cf-vid-mono text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#1B1B22]/90 text-[#F7F7F8]">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: cached ? '#2DD4A0' : '#FFB020' }}
                    />
                    {isPortrait ? '9:16 REEL' : '16:9 CUT'}
                  </span>
                  <span>{meta.durationOrTag?.split('·')[0]?.trim() || work.year}</span>
                </div>

                <div className="relative z-10 my-auto flex items-center justify-center">
                  <span className="w-11 h-11 rounded-full bg-[#F7F7F8] text-[#0B0B0E] flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                    <Play size={15} className="ml-0.5 fill-current" aria-hidden="true" />
                  </span>
                </div>

                <div className="relative z-10 space-y-1.5">
                  <div className="h-1 w-full rounded-full overflow-hidden bg-[#2A2A33]">
                    <div className="cf-vid-preview-progress h-full w-full rounded-full bg-[#F7F7F8]" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] cf-vid-mono text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1">
                      <Film size={10} aria-hidden="true" /> {work.category}
                    </span>
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                </div>
              </div>

              <div className="px-1 pb-1 space-y-0.5">
                <p className="cf-vid-heading text-[14.5px] leading-snug line-clamp-1">{work.title}</p>
                <p className="cf-vid-sub text-xs line-clamp-1">
                  {work.clientLabel}
                  {meta.outcome ? ` · ${meta.outcome}` : ''}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Carousel progress dots */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5">
          {works.map((w, idx) => (
            <button
              key={w.id}
              type="button"
              aria-label={`Jump to video ${idx + 1}`}
              onClick={() => onActiveIndexChange(idx)}
              className="h-1.5 rounded-full transition-all duration-200 cursor-pointer border-0"
              style={{
                width: idx === activeIndex ? '24px' : '8px',
                backgroundColor: idx === activeIndex ? 'var(--cf-vid-ink)' : 'var(--cf-vid-line)',
              }}
            />
          ))}
        </div>
        <span className="cf-vid-mono text-[11px] text-[var(--cf-vid-subtle)]">
          {String(activeIndex + 1).padStart(2, '0')} / {String(works.length).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
};

interface ImageGalleryCarouselProps {
  frames: StillFrameItem[];
  activeIndex: number;
  onActiveIndexChange: (next: number) => void;
}

/**
 * Editorial image gallery carousel with large hero stage + clickable filmstrip thumbnails.
 * Used automatically when the user uploads image stills instead of video reels.
 */
export const ImageGalleryCarousel: React.FC<ImageGalleryCarouselProps> = ({
  frames,
  activeIndex,
  onActiveIndexChange,
}) => {
  const reduced = useReducedMotion();
  const safeIndex = Math.max(0, Math.min(activeIndex, frames.length - 1));
  const activeFrame = frames[safeIndex];

  if (!activeFrame) return null;

  return (
    <div className="space-y-4">
      <div className="cf-vid-inner-bubble p-3 sm:p-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div
            className="lg:col-span-8 cf-vid-dark-card relative overflow-hidden aspect-[16/9] lg:aspect-auto lg:min-h-[260px] p-5 flex flex-col justify-between"
            style={{ borderRadius: '22px' }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeFrame.id}
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                style={{ background: activeFrame.surfaceTint }}
                className="absolute inset-0 z-0"
              />
            </AnimatePresence>

            {/* Subtle editorial frame marks */}
            <div className="relative z-10 flex items-center justify-between text-[10px] cf-vid-mono text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B0B0E]/70 text-[#F7F7F8]">
                <ImageIcon size={11} aria-hidden="true" />
                {activeFrame.frameCode}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#0B0B0E]/70 text-[#F7F7F8]">
                {activeFrame.aspectLabel}
              </span>
            </div>

            <div className="relative z-10 my-auto flex flex-col items-center justify-center text-center gap-2 py-4">
              <span
                className="h-0.5 w-10 rounded-full"
                style={{ backgroundColor: activeFrame.accentLine }}
              />
              <p className="cf-vid-mono text-[11px] uppercase tracking-[0.2em] text-[#A1A1AA]">
                Color-Graded Still Preview
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[11px] cf-vid-mono text-[#A1A1AA]">
              <span>{activeFrame.gradeLabel}</span>
              <span>{activeFrame.client}</span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between gap-4 p-2 sm:p-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={`meta-${activeFrame.id}`}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-2.5"
              >
                <span className="cf-vid-mono text-[10px] uppercase tracking-widest text-[var(--cf-vid-subtle)]">
                  Still {String(safeIndex + 1).padStart(2, '0')} of {String(frames.length).padStart(2, '0')}
                </span>
                <h3 className="cf-vid-heading text-lg leading-snug">{activeFrame.title}</h3>
                <p className="cf-vid-sub text-xs leading-relaxed">{activeFrame.subtitle}</p>
              </motion.div>
            </AnimatePresence>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <div className="rounded-2xl px-3 py-2.5 bg-[var(--cf-vid-outer)]">
                <span className="block text-[10px] cf-vid-mono uppercase text-[var(--cf-vid-subtle)]">Grade</span>
                <span className="block text-xs font-semibold text-[var(--cf-vid-ink)] mt-0.5 truncate">
                  {activeFrame.gradeLabel}
                </span>
              </div>
              <div className="rounded-2xl px-3 py-2.5 bg-[var(--cf-vid-outer)]">
                <span className="block text-[10px] cf-vid-mono uppercase text-[var(--cf-vid-subtle)]">Ratio</span>
                <span className="block text-xs font-semibold text-[var(--cf-vid-ink)] mt-0.5 truncate">
                  {activeFrame.aspectLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                aria-label="Previous image frame"
                onClick={() => onActiveIndexChange((safeIndex - 1 + frames.length) % frames.length)}
                className="cf-vid-pill w-9 h-9 inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next image frame"
                onClick={() => onActiveIndexChange((safeIndex + 1) % frames.length)}
                className="cf-vid-pill w-9 h-9 inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
              <span className="ml-auto cf-vid-mono text-[11px] text-[var(--cf-vid-subtle)]">
                Filmstrip View
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filmstrip thumbnails */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
        {frames.map((frame, idx) => {
          const isActive = idx === safeIndex;
          return (
            <button
              key={frame.id}
              type="button"
              onClick={() => onActiveIndexChange(idx)}
              className={`rounded-2xl overflow-hidden text-left cursor-pointer border-0 p-0 relative aspect-[16/9] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#FF2D4A] ${
                isActive ? 'opacity-100 scale-[1.02]' : 'opacity-55 hover:opacity-85'
              }`}
              style={{
                background: frame.surfaceTint,
                boxShadow: isActive ? '0 0 0 2px var(--cf-vid-ink)' : 'none',
              }}
              aria-label={`Select frame ${frame.title}`}
            >
              <span className="absolute bottom-1.5 left-2 text-[9px] cf-vid-mono text-[#F7F7F8]/90">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span
                className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: frame.accentLine }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
