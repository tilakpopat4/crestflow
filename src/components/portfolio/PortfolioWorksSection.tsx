import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Play, Star, Film } from 'lucide-react';
import { PortfolioTestimonial, PortfolioWorkItem } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';
import { PortfolioServiceTab } from '../../shared/portfolioServiceTabs';
import { packPortfolioWorks } from './portfolioLayoutPacker';
import { readFailedThumbCache, resolveCardThumbnailCandidates, saveFailedThumbCache, warmVideoProviderConnection, withAutoplay } from './portfolioMediaHelpers';
import { PortfolioWebsiteStack } from './PortfolioWebsiteStack';

interface PortfolioWorksSectionProps {
  works: PortfolioWorkItem[];
  serviceTabs: PortfolioServiceTab[];
  activeServiceKey: string;
  onSelectServiceTab: (key: string) => void;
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
  serviceTabs,
  activeServiceKey,
  onSelectServiceTab,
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
  const [activePlayId, setActivePlayId] = useState<string | null>(null);
  const [detectedPortraits, setDetectedPortraits] = useState<Record<string, boolean>>({});
  const [usedFallbackThumb, setUsedFallbackThumb] = useState<Record<string, boolean>>({});
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>(readFailedThumbCache);

  const activeTab = useMemo(
    () => serviceTabs.find((tab) => tab.key === activeServiceKey) || serviceTabs[0] || null,
    [serviceTabs, activeServiceKey],
  );

  const filtered = useMemo(() => {
    const list = activeTab ? activeTab.works : works;
    return [...list]
      .map((w) => (detectedPortraits[w.id] && !w.isPortrait ? { ...w, isPortrait: true } : w))
      .sort((a, b) => a.order - b.order);
  }, [works, activeTab, detectedPortraits]);

  const layoutBlocks = useMemo(() => packPortfolioWorks(filtered), [filtered]);

  const renderWorkCard = (item: PortfolioWorkItem, idx: number, extraCls: string) => {
    const isLink = item.mediaType === 'link';
    const isVideo = item.mediaType === 'youtube' || item.mediaType === 'vimeo' || item.mediaType === 'drive';
    const isPlaying = isVideo && Boolean(item.embedUrl) && activePlayId === item.id;
    const rawImg = item.thumbnailUrl || (isVideo || isLink ? '' : item.mediaUrl);
    const [primaryThumb, fallbackThumb] = resolveCardThumbnailCandidates(rawImg, isVideo);
    const imgSrc = usedFallbackThumb[item.id] && fallbackThumb ? fallbackThumb : primaryThumb;
    const cardMedia = (
      <>
        {imgSrc && !failedThumbIds[item.id] ? (
          <img
            src={imgSrc} alt={item.title} loading={idx < 3 ? 'eager' : 'lazy'} decoding="async" fetchPriority={idx < 3 ? 'high' : 'auto'} draggable={false}
            onError={() => {
              if (!usedFallbackThumb[item.id] && fallbackThumb && fallbackThumb !== imgSrc) { setUsedFallbackThumb((prev) => ({ ...prev, [item.id]: true })); return; }
              setFailedThumbIds((prev) => { if (prev[item.id]) return prev; const next = { ...prev, [item.id]: true }; saveFailedThumbCache(next); return next; });
            }}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalHeight > img.naturalWidth && !item.isPortrait) setDetectedPortraits((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }));
            }}
            className={`${isVideo ? 'w-full h-full object-cover' : 'w-full h-auto block pointer-events-none'} transition-transform duration-500 ease-out group-hover:scale-[1.06]`}
          />
        ) : (
          <div className={isVideo ? 'w-full h-full' : 'w-full aspect-video'} style={{ backgroundColor: isVideo ? '#16161A' : tokens.surface }} />
        )}
        {!isVideo && <div className="absolute inset-0 z-10" aria-hidden="true" />}
        {isVideo && (
          <span className="absolute inset-0 flex items-center justify-center z-10" aria-hidden="true">
            <span
              className="w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
              style={{ backgroundColor: 'rgba(255,255,255,0.92)', color: '#111111', backdropFilter: 'blur(8px)', boxShadow: '0 8px 24px -4px rgba(17,17,17,0.35)' }}
            >
              <Play size={18} className="ml-0.5 fill-current" />
            </span>
          </span>
        )}
        {item.featured && (
          <span className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full text-[11px] font-semibold" style={{ backgroundColor: 'rgba(255,255,255,0.92)', color: '#111111', backdropFilter: 'blur(8px)' }}>
            Featured
          </span>
        )}
        <div
          className="absolute inset-x-0 bottom-0 z-20 p-4 pt-12 pointer-events-none"
          style={{ background: 'linear-gradient(to top, rgba(17,17,17,0.88), rgba(17,17,17,0.42), transparent)' }}
        >
          <h3 className="text-sm sm:text-base font-semibold line-clamp-2" style={{ color: '#FFFFFF' }}>{item.title}</h3>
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
        className={`group relative w-full rounded-[20px] overflow-hidden shadow-[0_8px_24px_-8px_rgba(17,17,17,0.14)] ${isVideo ? extraCls : ''}`}
        style={{ backgroundColor: tokens.raised }}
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
            onPointerEnter={() => warmVideoProviderConnection(item.embedUrl)}
            onTouchStart={() => warmVideoProviderConnection(item.embedUrl)}
            onClick={(e) => {
              if (item.embedUrl) {
                setActivePlayId(item.id);
              } else {
                const targetIdx = filtered.findIndex((w) => w.id === item.id);
                onSelectWork(targetIdx >= 0 ? targetIdx : 0, e.currentTarget);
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
            {serviceTabs.length > 0 && (
              <div
                className="inline-flex items-center gap-1 p-1.5 rounded-full border overflow-x-auto max-w-full shadow-[0_4px_16px_-4px_rgba(17,17,17,0.08)]"
                style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
                role="tablist" aria-label="Filter work samples by service"
              >
                {serviceTabs.map((tab) => {
                  const active = activeTab?.key === tab.key;
                  return (
                    <button
                      key={tab.key} type="button" role="tab" aria-selected={active} onClick={() => onSelectServiceTab(tab.key)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      style={{
                        backgroundColor: active ? accent : 'transparent',
                        color: active ? onAccent : tokens.muted,
                        boxShadow: active ? '0 4px 12px -4px rgba(17, 17, 17, 0.28)' : undefined,
                      }}
                    >
                      <span>{tab.label}</span>
                      <span className={`font-mono tabular-nums text-[11px] ${active ? 'opacity-85' : 'opacity-65'}`}>
                        ({tab.works.length})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl p-10 text-center border space-y-2" style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}>
              <Film size={24} className="mx-auto" style={{ color: tokens.muted }} aria-hidden="true" />
              <p className="text-sm font-semibold">Work samples coming soon</p>
              <p className="text-xs" style={{ color: tokens.muted }}>Use the form below to request custom samples for your project.</p>
            </div>
          ) : filtered.every((w) => w.mediaType === 'link') ? (
            <PortfolioWebsiteStack items={filtered} tokens={tokens} onSelectWork={onSelectWork} />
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
                  const portraitIsImg = block.portrait.mediaType === 'image';
                  return (
                    <div key={`bento-${block.portrait.id}`} className={`grid grid-cols-1 sm:grid-cols-5 gap-5 ${portraitIsImg ? 'items-start' : 'items-stretch'}`}>
                      {block.portraitSide === 'left' ? <>{tall}{stack}</> : <>{stack}{tall}</>}
                    </div>
                  );
                }

                if (block.kind === 'landscape_row') {
                  return (
                    <div key={`lrow-${bIdx}`} className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
                      {block.items.map((item, i) => renderWorkCard(item, bIdx * 2 + i, block.items.length === 1 ? 'sm:col-span-2 aspect-video' : 'aspect-video'))}
                    </div>
                  );
                }

                const prowCols = block.items.length === 2 ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl' : 'grid-cols-1 sm:grid-cols-3';
                return (
                  <div key={`prow-${bIdx}`} className={`grid gap-5 items-start ${prowCols}`}>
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
                    <Star key={i} size={13} fill={i < t.rating ? '#F59E0B' : 'none'} style={{ color: i < t.rating ? '#F59E0B' : 'rgba(245, 158, 11, 0.35)' }} aria-hidden="true" />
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
