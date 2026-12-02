import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Play, Star, Film } from 'lucide-react';
import { PortfolioTestimonial, PortfolioWorkItem } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { packPortfolioWorks } from './portfolioLayoutPacker';
import { probeDriveIsImage, withAutoplay } from './portfolioMediaHelpers';

interface PortfolioWorksSectionProps {
  works: PortfolioWorkItem[];
  testimonials: PortfolioTestimonial[];
  showWorks: boolean;
  showTestimonials: boolean;
  sectionOrder: Array<'works' | 'testimonials'>;
  tokens: PresetSurfaceTokens;
  accent: string;
  onAccent: string;
  onSelectWork: (index: number, triggerEl: HTMLElement) => void;
}

export const PortfolioWorksSection: React.FC<PortfolioWorksSectionProps> = ({
  works,
  testimonials,
  showWorks,
  showTestimonials,
  sectionOrder,
  tokens,
  accent,
  onAccent,
  onSelectWork,
}) => {
  const reduced = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [playingWorkIds, setPlayingWorkIds] = useState<Record<string, boolean>>({});
  const [detectedPortraits, setDetectedPortraits] = useState<Record<string, boolean>>({});
  const [detectedImages, setDetectedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    works
      .filter((w) => w.mediaType === 'drive' && detectedImages[w.id] === undefined)
      .forEach((w) => {
        void probeDriveIsImage(w.mediaUrl).then((isImg) => {
          if (active && isImg) setDetectedImages((prev) => ({ ...prev, [w.id]: true }));
        });
      });
    return () => {
      active = false;
    };
  }, [works]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const w of works) if (w.category?.trim()) set.add(w.category.trim());
    return Array.from(set);
  }, [works]);

  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : (categories[0] || '');

  const filtered = useMemo(() => {
    const list = !activeCategory
      ? works
      : works.filter((w) => w.category?.trim() === activeCategory);
    return [...list]
      .map((w) => (detectedPortraits[w.id] && !w.isPortrait ? { ...w, isPortrait: true } : w))
      .sort((a, b) => a.order - b.order);
  }, [works, activeCategory, detectedPortraits]);

  const layoutBlocks = useMemo(() => packPortfolioWorks(filtered), [filtered]);

  const renderWorkCard = (item: PortfolioWorkItem, idx: number, extraCls: string) => {
    const isVideo = item.mediaType !== 'image' && !detectedImages[item.id];
    const isPlaying = isVideo && Boolean(item.embedUrl) && Boolean(playingWorkIds[item.id]);
    const imgSrc = item.thumbnailUrl || (isVideo ? '' : item.mediaUrl);
    const cardMedia = (
      <>
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={item.title}
            loading="lazy"
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalHeight > img.naturalWidth && !item.isPortrait) {
                setDetectedPortraits((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }));
              }
            }}
            className={`${isVideo ? 'w-full h-full object-cover' : 'w-full h-auto block pointer-events-none'} transition-transform duration-500 ease-out group-hover:scale-[1.06]`}
          />
        ) : (
          <div className={isVideo ? 'w-full h-full bg-bg-surface' : 'w-full aspect-video bg-bg-surface'} />
        )}
        {!isVideo && <div className="absolute inset-0 z-10" aria-hidden="true" />}
        {isVideo && (
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span className="w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110" style={{ backgroundColor: accent, color: onAccent }}>
              <Play size={18} className="ml-0.5" />
            </span>
          </span>
        )}
        {item.featured && (
          <span className="absolute top-3 left-3 z-20 px-2.5 py-0.5 rounded-full text-[11px] font-semibold" style={{ backgroundColor: accent, color: onAccent }}>
            Featured
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 z-20 p-4">
          <h3 className="text-sm sm:text-base font-semibold text-text-primary line-clamp-2">{item.title}</h3>
        </div>
      </>
    );

    return (
      <motion.div
        key={item.id}
        initial={reduced ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.04, 0.2) }}
        className={`group relative w-full rounded-xl overflow-hidden border ${isVideo ? extraCls : ''}`}
        style={{ backgroundColor: tokens.raised, borderColor: tokens.border }}
      >
        {isPlaying && item.embedUrl ? (
          <iframe
            src={withAutoplay(item.embedUrl)}
            title={item.title}
            className="w-full h-full border-0 block"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : isVideo ? (
          <button
            type="button"
            onClick={(e) => {
              if (item.embedUrl) {
                setPlayingWorkIds((prev) => ({ ...prev, [item.id]: true }));
              } else {
                onSelectWork(works.findIndex((w) => w.id === item.id), e.currentTarget);
              }
            }}
            className="relative w-full h-full cursor-pointer block text-left border-0 bg-transparent p-0"
            aria-label={`Play ${item.title}`}
          >
            {cardMedia}
          </button>
        ) : (
          <div
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            className="relative w-full select-none"
            style={{ WebkitTouchCallout: 'none', userSelect: 'none' }}
          >
            {cardMedia}
          </div>
        )}
      </motion.div>
    );
  };

  const renderWorksBlock = () => {
    if (!showWorks) return null;
    return (
      <section id="work" aria-labelledby="work-heading" className="py-14 sm:py-20 px-4 sm:px-8 border-t" style={{ borderColor: tokens.border }}>
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="work-heading" className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ fontFamily: tokens.displayFont }}>
                Selected Work
              </h2>
              <p className="text-sm mt-1" style={{ color: tokens.muted }}>
                Click any project to watch or inspect in full view.
              </p>
            </div>
            {categories.length > 1 && (
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter works by category">
                {categories.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      style={{
                        backgroundColor: active ? accent : tokens.surface,
                        color: active ? onAccent : tokens.text,
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <div
              className="rounded-xl p-10 text-center border space-y-2"
              style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
            >
              <Film size={24} className="mx-auto" style={{ color: tokens.muted }} aria-hidden="true" />
              <p className="text-sm font-semibold">Work samples coming soon</p>
              <p className="text-xs" style={{ color: tokens.muted }}>
                Use the form below to request custom samples for your project.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {layoutBlocks.map((block, bIdx) => {
                if (block.kind === 'bento') {
                  const stack = (
                    <div className="sm:col-span-3 flex flex-col justify-between gap-5">
                      {block.landscapes.map((item, i) => renderWorkCard(item, bIdx * 3 + i, 'aspect-video'))}
                    </div>
                  );
                  const tall = (
                    <div className="sm:col-span-2 flex">
                      {renderWorkCard(block.portrait, bIdx * 3 + 2, 'aspect-[9/16] sm:aspect-auto sm:h-full')}
                    </div>
                  );
                  const portraitIsImg = block.portrait.mediaType === 'image' || Boolean(detectedImages[block.portrait.id]);
                  return (
                    <div key={`bento-${block.portrait.id}`} className={`grid grid-cols-1 sm:grid-cols-5 gap-5 ${portraitIsImg ? 'items-start' : 'items-stretch'}`}>
                      {block.portraitSide === 'left' ? <>{tall}{stack}</> : <>{stack}{tall}</>}
                    </div>
                  );
                }

                if (block.kind === 'landscape_row') {
                  return (
                    <div key={`lrow-${bIdx}`} className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
                      {block.items.map((item, i) =>
                        renderWorkCard(
                          item,
                          bIdx * 2 + i,
                          block.items.length === 1 ? 'sm:col-span-2 aspect-video' : 'aspect-video',
                        ),
                      )}
                    </div>
                  );
                }

                return (
                  <div key={`prow-${bIdx}`} className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
                    {block.items.map((item, i) => renderWorkCard(item, bIdx * 3 + i, 'aspect-[9/16]'))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderTestimonialsBlock = () => {
    if (!showTestimonials || testimonials.length === 0) return null;
    return (
      <section aria-labelledby="testimonials-heading" className="py-14 px-4 sm:px-8 border-t" style={{ borderColor: tokens.border }}>
        <div className="max-w-5xl mx-auto space-y-6">
          <h2 id="testimonials-heading" className="text-2xl font-bold tracking-tight" style={{ fontFamily: tokens.displayFont }}>
            Client Testimonials
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {testimonials.map((t) => (
              <blockquote key={t.id} className="rounded-xl p-5 border space-y-3" style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}>
                <div className="flex items-center gap-1" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={13} fill={i < t.rating ? accent : 'none'} style={{ color: i < t.rating ? accent : tokens.border }} aria-hidden="true" />
                  ))}
                </div>
                <p className="text-sm leading-relaxed">“{t.feedbackText}”</p>
                <footer className="text-xs font-medium" style={{ color: tokens.muted }}>
                  {t.clientName}{t.projectName ? ` • ${t.projectName}` : ''}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    );
  };

  return (
    <>
      {sectionOrder.map((sec) => (
        <React.Fragment key={sec}>
          {sec === 'works' ? renderWorksBlock() : renderTestimonialsBlock()}
        </React.Fragment>
      ))}
    </>
  );
};
