import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Play, Star, Film } from 'lucide-react';
import { PortfolioTestimonial, PortfolioWorkItem } from '../../types/portfolio';
import { PresetSurfaceTokens } from '../../shared/portfolioContrast';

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
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const w of works) if (w.category?.trim()) set.add(w.category.trim());
    return Array.from(set);
  }, [works]);

  const filtered = useMemo(() => {
    const list = selectedCategory === 'All'
      ? works
      : works.filter((w) => w.category?.trim() === selectedCategory);
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order);
  }, [works, selectedCategory]);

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
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? accent : tokens.surface,
                        borderColor: active ? accent : tokens.border,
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
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
              {filtered.map((item, idx) => {
                const isVideo = item.mediaType !== 'image';
                const aspectCls = item.isPortrait ? 'aspect-[9/16]' : 'aspect-video';
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.2, delay: reduced ? 0 : Math.min(idx * 0.04, 0.2) }}
                    onClick={(e) => onSelectWork(works.findIndex((w) => w.id === item.id), e.currentTarget)}
                    className={`group relative w-full break-inside-avoid rounded-xl overflow-hidden border transition-transform hover:-translate-y-0.5 cursor-pointer block text-left ${aspectCls}`}
                    style={{ backgroundColor: tokens.raised, borderColor: tokens.border }}
                  >
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div
                        className="w-full h-full"
                        style={{ background: `linear-gradient(135deg, ${accent}33, ${tokens.raised})` }}
                      />
                    )}

                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/10 transition-opacity duration-300 group-hover:from-black/90"
                    />

                    {isVideo && (
                      <span
                        className="absolute inset-0 flex items-center justify-center"
                        aria-hidden="true"
                      >
                        <span
                          className="w-12 h-12 rounded-full flex items-center justify-center shadow-2xl backdrop-blur-sm transition-transform duration-300 group-hover:scale-110"
                          style={{ backgroundColor: accent, color: onAccent }}
                        >
                          <Play size={18} className="ml-0.5" />
                        </span>
                      </span>
                    )}

                    {item.featured && (
                      <span
                        className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shadow-md"
                        style={{ backgroundColor: accent, color: onAccent }}
                      >
                        Featured
                      </span>
                    )}

                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <h3 className="text-sm sm:text-base font-semibold text-white line-clamp-2 drop-shadow-sm">
                        {item.title}
                      </h3>
                    </div>
                  </motion.button>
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
              <blockquote
                key={t.id}
                className="rounded-xl p-5 border space-y-3"
                style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
              >
                <div className="flex items-center gap-1" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={13}
                      fill={i < t.rating ? accent : 'none'}
                      style={{ color: i < t.rating ? accent : tokens.border }}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-sm leading-relaxed">“{t.feedbackText}”</p>
                <footer className="text-xs font-medium" style={{ color: tokens.muted }}>
                  {t.clientName}
                  {t.projectName ? ` • ${t.projectName}` : ''}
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
