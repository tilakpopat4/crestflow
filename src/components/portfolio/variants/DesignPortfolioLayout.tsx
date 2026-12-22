import React, { useState } from 'react';
import { ArrowUpRight, Layers, Palette, Type, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PublicPortfolioResponse, PortfolioWorkItem } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';
import {
  PortfolioBriefSection,
  PortfolioVariantFooter,
  PortfolioVariantTopBar,
} from './PortfolioVariantChrome';
import './portfolio-variants.css';

interface DesignPortfolioLayoutProps {
  data: PublicPortfolioResponse;
  extra: VariantExtraData;
}

/**
 * Design & Visuals ("UI & Brand") tailored portfolio layout:
 * Editorial visual canvas, interactive case study drawer, token swatch strips, and sprint packages.
 */
export const DesignPortfolioLayout: React.FC<DesignPortfolioLayoutProps> = ({ data, extra }) => {
  const { profile, works, testimonials } = data;
  const reduced = useReducedMotion();
  const [selectedCase, setSelectedCase] = useState<PortfolioWorkItem | null>(null);

  const scrollToHire = () => {
    document.getElementById('design-hire')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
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
          ctaLabel={profile.ctaLabel || 'Start a Project'}
          onCtaClick={scrollToHire}
        />

        {/* Editorial Art Director Header */}
        <section className="cf-port-card p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <span className="cf-port-pill cf-port-pill-active px-3.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5">
              <Palette size={13} />
              <span>Design &amp; Visuals Studio</span>
            </span>
            <h1 className="text-4xl sm:text-6xl text-[#111111] leading-[1.01]">
              {profile.headline}
            </h1>
            <p className="text-sm sm:text-base text-[#52525B] max-w-2xl leading-relaxed">
              {profile.bio}
            </p>
          </div>

          <div className="lg:col-span-4 space-y-3">
            {extra.heroKpis.map((kpi) => (
              <div
                key={kpi.label}
                className="cf-port-inner-bubble px-4 py-3.5 flex items-center justify-between"
              >
                <span className="text-xs font-medium text-[#52525B]">{kpi.label}</span>
                <span className="cf-port-num text-xl text-[#111111]">{kpi.value}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Visual Case Canvas */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Selected Visual Systems
              </p>
              <h2 className="text-2xl sm:text-3xl text-[#111111]">Case Studies &amp; Tokens</h2>
            </div>
            <p className="text-xs text-[#52525B]">Click any study to inspect design challenge, palette &amp; impact.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {works.map((work, index) => {
              const meta = extra.projectMeta[work.id] || {};
              const spanCls = index === 0 ? 'lg:col-span-12' : 'lg:col-span-6';
              const isHero = index === 0;
              return (
                <button
                  key={work.id}
                  type="button"
                  onClick={() => setSelectedCase(work)}
                  className={`${spanCls} cf-port-card cf-port-card-hover p-6 sm:p-7 text-left cursor-pointer group`}
                >
                  <div className={`grid grid-cols-1 ${isHero ? 'md:grid-cols-12 items-center' : ''} gap-6`}>
                    {/* Visual Spec Stage */}
                    <div
                      className={`${
                        isHero ? 'md:col-span-6' : ''
                      } cf-port-inner-bubble p-6 min-h-[220px] flex flex-col justify-between relative overflow-hidden`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#71717A]">
                        <span className="font-semibold uppercase tracking-wider">{work.category}</span>
                        <span>{work.year}</span>
                      </div>

                      {/* Abstract UI / Editorial Frame Mock */}
                      <div className="my-4 space-y-2.5">
                        <div className="h-3 w-2/3 rounded-full bg-[#111111]/12" />
                        <div className="grid grid-cols-3 gap-2">
                          <div className="h-14 rounded-2xl bg-white shadow-sm" />
                          <div className="h-14 rounded-2xl bg-white shadow-sm" />
                          <div className="h-14 rounded-2xl bg-[#111111]" />
                        </div>
                      </div>

                      {meta.palette && (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            {meta.palette.map((hex) => (
                              <span
                                key={hex}
                                className="w-5 h-5 rounded-full shadow-[inset_0_0_0_1px_rgba(17,17,17,0.12)]"
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                          </div>
                          {meta.typeface && (
                            <span className="text-[11px] text-[#71717A] inline-flex items-center gap-1 truncate">
                              <Type size={11} /> {meta.typeface}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Narrative Info */}
                    <div className={`${isHero ? 'md:col-span-6' : ''} flex flex-col justify-between gap-4`}>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#71717A]">{work.clientLabel}</span>
                          <span className="cf-port-pill p-2 text-[#111111] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                            <ArrowUpRight size={14} />
                          </span>
                        </div>
                        <h3 className="text-xl sm:text-2xl text-[#111111]">{work.title}</h3>
                        <p className="text-sm text-[#52525B] leading-relaxed">{work.description}</p>
                      </div>

                      {meta.outcome && (
                        <div className="cf-port-inner-bubble px-4 py-3 text-xs font-semibold text-[#111111] inline-flex items-center gap-2 self-start">
                          <Layers size={13} />
                          <span>{meta.outcome}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sprint Packages + Endorsement */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 cf-port-card p-6 sm:p-7 space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Design Engagement Scopes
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

          <div className="lg:col-span-4 cf-port-hero-dark p-6 sm:p-7 flex flex-col justify-between gap-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
              Partner Note
            </p>
            {testimonials[0] && (
              <>
                <p className="text-sm text-white/90 leading-relaxed">
                  &ldquo;{testimonials[0].feedbackText}&rdquo;
                </p>
                <div>
                  <p className="text-xs font-semibold text-white">{testimonials[0].clientName}</p>
                  <p className="text-[11px] text-white/60">{testimonials[0].projectName}</p>
                </div>
              </>
            )}
          </div>
        </section>

        <PortfolioBriefSection
          sectionId="design-hire"
          heading="Shape Your Next Interface or Brand"
          subheading="Select what you are building and receive a structured Figma roadmap within 24 hours."
          ctaLabel="Request Design Scope"
          budgetHint="Sprints from ₹35,000"
          scopeOptions={['Product UI', 'Brand Identity', 'Design System', 'UI Audit']}
          creatorEmail={profile.publicContactEmail}
        />

        <PortfolioVariantFooter username={profile.username} />
      </div>

      {/* Expandable Case Breakdown */}
      <AnimatePresence>
        {selectedCase && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedCase(null)}
            className="fixed inset-0 z-50 bg-[#111111]/40 flex items-center justify-center p-4"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="cf-port-card max-w-xl w-full p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    {selectedCase.category} · {selectedCase.clientLabel}
                  </span>
                  <h3 className="text-xl text-[#111111] mt-1">{selectedCase.title}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close case breakdown"
                  onClick={() => setSelectedCase(null)}
                  className="cf-port-pill p-2 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-[#52525B] leading-relaxed">{selectedCase.description}</p>
              {extra.projectMeta[selectedCase.id]?.situation && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="cf-port-inner-bubble p-4 space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Challenge
                    </span>
                    <p className="text-xs text-[#111111] leading-relaxed">
                      {extra.projectMeta[selectedCase.id].situation}
                    </p>
                  </div>
                  <div className="cf-port-inner-bubble p-4 space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Measured Outcome
                    </span>
                    <p className="text-xs font-semibold text-[#111111] leading-relaxed">
                      {extra.projectMeta[selectedCase.id].outcome}
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DesignPortfolioLayout;
