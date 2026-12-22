import React, { useState } from 'react';
import { ArrowRight, BookOpen, Briefcase, Check, Compass, Quote } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import type { PublicPortfolioResponse } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';
import {
  PortfolioBriefSection,
  PortfolioVariantFooter,
  PortfolioVariantTopBar,
} from './PortfolioVariantChrome';
import './portfolio-variants.css';

interface StudioPortfolioLayoutProps {
  data: PublicPortfolioResponse;
  extra: VariantExtraData;
}

/**
 * Strategy & Studio ("Consulting & Copy") tailored portfolio layout:
 * Editorial thesis hero, measurable ROI benchmarks, structured Situation -> Shift -> Outcome cases, and retainers.
 */
export const StudioPortfolioLayout: React.FC<StudioPortfolioLayoutProps> = ({ data, extra }) => {
  const { profile, works, testimonials } = data;
  const reduced = useReducedMotion();
  const [expandedCaseId, setExpandedCaseId] = useState<string>(works[0]?.id || '');

  const scrollToHire = () => {
    document.getElementById('studio-hire')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className="cf-port-root min-h-screen px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <PortfolioVariantTopBar
          name={profile.name}
          role={profile.jobTitle}
          availability={profile.availability}
          location={profile.location}
          responseTimeText={profile.responseTimeText}
          ctaLabel={profile.ctaLabel || 'Book a Discovery Call'}
          onCtaClick={scrollToHire}
        />

        {/* Editorial Thesis Hero */}
        <section className="cf-port-card p-7 sm:p-11 space-y-7">
          <div className="space-y-4 max-w-3xl">
            <span className="cf-port-pill cf-port-pill-active px-3.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5">
              <Compass size={13} />
              <span>Strategy &amp; Advisory Practice</span>
            </span>
            <h1 className="text-4xl sm:text-5xl text-[#111111] leading-[1.04]">
              {profile.headline}
            </h1>
            <p className="text-sm sm:text-base text-[#52525B] leading-relaxed">{profile.bio}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {extra.heroKpis.map((kpi) => (
              <div key={kpi.label} className="cf-port-inner-bubble px-5 py-4 space-y-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                  {kpi.label}
                </span>
                <p className="cf-port-num text-3xl text-[#111111]">{kpi.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Numbered Strategic Case Shifts */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Measured Engagement Briefs
              </p>
              <h2 className="text-2xl sm:text-3xl text-[#111111]">Selected Advisory Shifts</h2>
            </div>
            <span className="text-xs text-[#52525B] inline-flex items-center gap-1.5">
              <BookOpen size={13} /> Tap a row to expand full thesis
            </span>
          </div>

          <div className="space-y-3.5">
            {works.map((work, idx) => {
              const meta = extra.projectMeta[work.id] || {};
              const isOpen = expandedCaseId === work.id;
              return (
                <div
                  key={work.id}
                  className={`cf-port-card p-6 sm:p-7 transition-all duration-200 ${
                    isOpen ? 'bg-[#FFFFFF]' : 'hover:bg-[#FFFFFF]/90'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedCaseId(isOpen ? '' : work.id)}
                    className="w-full text-left flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <span className="cf-port-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                        {meta.durationOrTag || `0${idx + 1} · ${work.category}`} · {work.clientLabel}
                      </span>
                      <h3 className="text-lg sm:text-xl text-[#111111]">{work.title}</h3>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {meta.outcome && (
                        <span className="cf-port-inner-bubble px-3.5 py-2 text-xs font-semibold text-[#111111] hidden sm:inline-block">
                          {meta.outcome}
                        </span>
                      )}
                      <span
                        className={`cf-port-pill p-2.5 transition-transform duration-200 ${
                          isOpen ? 'rotate-90 cf-port-pill-active' : ''
                        }`}
                      >
                        <ArrowRight size={14} />
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-5 pt-5 border-t border-[#111111]/8 grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      <div className="cf-port-inner-bubble p-4 space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                          Initial Friction
                        </p>
                        <p className="text-xs text-[#111111] leading-relaxed">
                          {meta.situation || work.description}
                        </p>
                      </div>
                      <div className="cf-port-inner-bubble p-4 space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                          Strategic Shift
                        </p>
                        <p className="text-xs text-[#111111] leading-relaxed">
                          {meta.shift || work.description}
                        </p>
                      </div>
                      <div className="cf-port-hero-dark p-4 space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                          Measured Outcome
                        </p>
                        <p className="text-xs font-semibold text-white leading-relaxed">
                          {meta.outcome || 'Adopted company-wide'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Advisory Retainer Tiers & Executive Endorsement */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {extra.packages.map((pkg, idx) => (
            <div
              key={pkg.title}
              className={`p-6 flex flex-col justify-between gap-4 ${
                idx === 1 ? 'cf-port-hero-dark' : 'cf-port-card'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className={idx === 1 ? 'text-white/65' : 'text-[#71717A]'}>
                    <Briefcase size={13} className="inline mr-1" />
                    Engagement {idx + 1}
                  </span>
                  {idx === 1 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[10px] font-semibold">
                      MOST CHOSEN
                    </span>
                  )}
                </div>
                <h3 className={`text-base ${idx === 1 ? 'text-white' : 'text-[#111111]'}`}>
                  {pkg.title}
                </h3>
                <p className={`cf-port-num text-2xl ${idx === 1 ? 'text-white' : 'text-[#111111]'}`}>
                  {pkg.price}
                </p>
              </div>
              <p className={`text-xs leading-relaxed ${idx === 1 ? 'text-white/80' : 'text-[#52525B]'}`}>
                {pkg.summary}
              </p>
            </div>
          ))}
        </section>

        {testimonials[0] && (
          <section className="cf-port-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <Quote size={18} className="text-[#71717A]" />
              <p className="text-base sm:text-lg text-[#111111] leading-relaxed">
                &ldquo;{testimonials[0].feedbackText}&rdquo;
              </p>
              <p className="text-xs font-semibold text-[#52525B]">
                {testimonials[0].clientName} · {testimonials[0].projectName}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0 max-w-xs">
              {extra.stackOrTools.map((pill) => (
                <span key={pill} className="cf-port-inner-bubble px-3 py-1.5 text-[11px] font-medium text-[#111111] inline-flex items-center gap-1">
                  <Check size={11} /> {pill}
                </span>
              ))}
            </div>
          </section>
        )}

        <PortfolioBriefSection
          sectionId="studio-hire"
          heading="Book a Strategy & Positioning Audit"
          subheading="Tell us your upcoming launch milestone or revenue bottleneck and receive a tailored call agenda."
          ctaLabel="Schedule Discovery Call"
          budgetHint="Audits from ₹35,000 · Advisory from ₹65,000/mo"
          scopeOptions={['Positioning Sprint', 'Launch Copy', 'Pricing Strategy', 'Quarterly Advisory']}
          creatorEmail={profile.publicContactEmail}
        />

        <PortfolioVariantFooter username={profile.username} />
      </div>
    </div>
  );
};

export default StudioPortfolioLayout;
