import React, { useMemo, useState } from 'react';
import { AudioLines, Box, Layers, Sparkles, Star, Wand2 } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import type { PublicPortfolioResponse } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';
import {
  PortfolioBriefSection,
  PortfolioVariantFooter,
  PortfolioVariantTopBar,
} from './PortfolioVariantChrome';
import './portfolio-variants.css';

interface MultiCraftPortfolioLayoutProps {
  data: PublicPortfolioResponse;
  extra: VariantExtraData;
}

/**
 * Other / Multi-Craft ("Unicorn") tailored portfolio layout:
 * Modular craft-filterable bento combining 3D, sonic identity, interactive tech, and custom creative direction.
 */
export const MultiCraftPortfolioLayout: React.FC<MultiCraftPortfolioLayoutProps> = ({
  data,
  extra,
}) => {
  const { profile, works, testimonials } = data;
  const reduced = useReducedMotion();
  const crafts = useMemo(
    () => ['All Crafts', ...Array.from(new Set(works.map((w) => w.category)))],
    [works],
  );
  const [selectedCraft, setSelectedCraft] = useState('All Crafts');

  const visibleWorks = useMemo(
    () => (selectedCraft === 'All Crafts' ? works : works.filter((w) => w.category === selectedCraft)),
    [works, selectedCraft],
  );

  const renderCraftIcon = (craft?: string) => {
    if (craft?.includes('3D')) return <Box size={15} />;
    if (craft?.includes('Audio')) return <AudioLines size={15} />;
    return <Layers size={15} />;
  };

  const scrollToHire = () => {
    document.getElementById('other-hire')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className="cf-port-root min-h-screen px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto space-y-8">
        <PortfolioVariantTopBar
          name={profile.name}
          role={profile.jobTitle}
          availability={profile.availability}
          location={profile.location}
          responseTimeText={profile.responseTimeText}
          ctaLabel={profile.ctaLabel || 'Request a Custom Quote'}
          onCtaClick={scrollToHire}
        />

        {/* Hybrid Multi-Craft Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 cf-port-card p-7 sm:p-10 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <span className="cf-port-pill cf-port-pill-active px-3.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5">
                <Wand2 size={13} />
                <span>Multi-Craft Creative Lab</span>
              </span>
              <h1 className="text-4xl sm:text-5xl text-[#111111] leading-[1.03]">
                {profile.headline}
              </h1>
              <p className="text-sm sm:text-base text-[#52525B] max-w-2xl leading-relaxed">
                {profile.bio}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {extra.stackOrTools.map((tool) => (
                <span key={tool} className="cf-port-inner-bubble px-3.5 py-2 text-xs font-medium text-[#111111]">
                  {tool}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 cf-port-hero-dark p-6 sm:p-8 flex flex-col justify-between gap-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60 inline-flex items-center gap-1.5">
              <Sparkles size={12} /> Hybrid Capabilities
            </p>
            <div className="space-y-2.5">
              {extra.heroKpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-[20px] bg-white/[0.08] px-4 py-3 flex items-center justify-between"
                >
                  <span className="text-xs text-white/75">{kpi.label}</span>
                  <span className="cf-port-num text-xl text-white">{kpi.value}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-white/65 leading-relaxed">
              Built for bespoke launches that blend multiple mediums under one creative owner.
            </p>
          </div>
        </section>

        {/* Craft Filter Bento Showcase */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Multi-Disciplinary Drops
              </p>
              <h2 className="text-2xl sm:text-3xl text-[#111111]">Selected Multi-Craft Work</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {crafts.map((craft) => (
                <button
                  key={craft}
                  type="button"
                  onClick={() => setSelectedCraft(craft)}
                  className={`cf-port-pill px-4 py-2 text-xs font-medium cursor-pointer ${
                    selectedCraft === craft ? 'cf-port-pill-active font-semibold' : ''
                  }`}
                >
                  {craft}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {visibleWorks.map((work) => {
              const meta = extra.projectMeta[work.id] || {};
              return (
                <article
                  key={work.id}
                  className="cf-port-card cf-port-card-hover p-5 flex flex-col justify-between gap-5"
                >
                  <div className="cf-port-inner-bubble p-5 min-h-[190px] flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[11px] text-[#71717A]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111]">
                        {renderCraftIcon(work.category)}
                        {work.category}
                      </span>
                      <span className="cf-port-mono">{work.year}</span>
                    </div>

                    {/* Visual emblem representing medium */}
                    <div className="my-auto py-4 flex items-center justify-center">
                      {work.category.includes('Audio') ? (
                        <div className="flex items-end gap-1.5 h-12">
                          {[20, 38, 28, 46, 24, 42, 18].map((h, idx) => (
                            <span
                              key={idx}
                              className="w-2 rounded-full bg-[#111111]/85"
                              style={{ height: `${h}px` }}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="w-20 h-20 rounded-[22px] bg-[#111111] text-white flex items-center justify-center shadow-md">
                          {renderCraftIcon(work.category)}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                      <span>{work.clientLabel}</span>
                      <span className="cf-port-mono font-semibold text-[#111111]">
                        {meta.durationOrTag}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 px-1">
                    <h3 className="text-lg text-[#111111]">{work.title}</h3>
                    <p className="text-xs text-[#52525B] leading-relaxed">{work.description}</p>
                    {meta.outcome && (
                      <p className="text-[11px] font-semibold text-[#111111] pt-1">
                        {meta.outcome}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Custom Packages + Testimonial */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 cf-port-card p-6 sm:p-7 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Flexible Collaboration Formats
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {extra.packages.map((pkg) => (
                <div key={pkg.title} className="cf-port-inner-bubble p-4 space-y-2">
                  <h3 className="text-sm text-[#111111]">{pkg.title}</h3>
                  <p className="cf-port-num text-xl text-[#111111]">{pkg.price}</p>
                  <p className="text-xs text-[#52525B] leading-relaxed">{pkg.summary}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 cf-port-card p-6 sm:p-7 flex flex-col justify-between gap-4">
            {testimonials[0] && (
              <>
                <div className="flex items-center gap-1 text-[#111111]">
                  {Array.from({ length: testimonials[0].rating }).map((_, i) => (
                    <Star key={i} size={13} className="fill-current" />
                  ))}
                </div>
                <p className="text-sm text-[#111111] leading-relaxed">
                  &ldquo;{testimonials[0].feedbackText}&rdquo;
                </p>
                <div className="text-xs text-[#71717A]">
                  <p className="font-semibold text-[#111111]">{testimonials[0].clientName}</p>
                  <p>{testimonials[0].projectName}</p>
                </div>
              </>
            )}
          </div>
        </section>

        <PortfolioBriefSection
          sectionId="other-hire"
          heading="Mix Crafts Into One Custom Brief"
          subheading="Pick a primary discipline or combine 3D, sound, and creative technology into a single seamless project."
          ctaLabel="Send Custom Quote Brief"
          budgetHint="Sprints from ₹30,000 · Bundles from ₹68,000"
          scopeOptions={['3D & Spatial', 'Audio & Score', 'Creative Tech', 'Full Hybrid Drop']}
          creatorEmail={profile.publicContactEmail}
        />

        <PortfolioVariantFooter username={profile.username} />
      </div>
    </div>
  );
};

export default MultiCraftPortfolioLayout;
