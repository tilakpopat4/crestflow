import React, { useState } from 'react';
import { Activity, ArrowUpRight, Code2, Cpu, ExternalLink, GitBranch, Terminal, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PublicPortfolioResponse, PortfolioWorkItem } from '../../../types/portfolio';
import type { VariantExtraData } from './devPortfolioSamples';
import {
  PortfolioBriefSection,
  PortfolioVariantFooter,
  PortfolioVariantTopBar,
} from './PortfolioVariantChrome';
import './portfolio-variants.css';

interface CodePortfolioLayoutProps {
  data: PublicPortfolioResponse;
  extra: VariantExtraData;
}

/**
 * Code & Digital ("Web & Apps") tailored portfolio layout:
 * Engineering telemetry KPIs, shipped software builds with stack & p95 metrics, architecture modal, and technical scopes.
 */
export const CodePortfolioLayout: React.FC<CodePortfolioLayoutProps> = ({ data, extra }) => {
  const { profile, works, testimonials } = data;
  const reduced = useReducedMotion();
  const [selectedBuild, setSelectedBuild] = useState<PortfolioWorkItem | null>(null);

  const scrollToHire = () => {
    document.getElementById('code-hire')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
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
          ctaLabel={profile.ctaLabel || 'Start a Build'}
          onCtaClick={scrollToHire}
        />

        {/* Builder Hero + Live Production Telemetry */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 cf-port-card p-7 sm:p-9 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <span className="cf-port-pill cf-port-pill-active px-3.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 cf-port-mono">
                <Terminal size={13} />
                <span>ENGINEER · BUILDER</span>
              </span>
              <h1 className="text-4xl sm:text-5xl text-[#111111] leading-[1.03]">
                {profile.headline}
              </h1>
              <p className="text-sm sm:text-base text-[#52525B] leading-relaxed">{profile.bio}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {extra.stackOrTools.map((tech) => (
                <span
                  key={tech}
                  className="cf-port-inner-bubble cf-port-mono px-3 py-1.5 text-[11px] font-medium text-[#111111]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 cf-port-hero-dark p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between text-xs text-white/70 cf-port-mono">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#2DD4A0]" />
                SYSTEMS HEALTHY
              </span>
              <span>PROD TELEMETRY</span>
            </div>

            <div className="space-y-3">
              {extra.heroKpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-[20px] bg-white/[0.07] px-4 py-3.5 flex items-center justify-between"
                >
                  <span className="text-xs text-white/70 inline-flex items-center gap-2">
                    <Activity size={13} className="text-[#2DD4A0]" />
                    {kpi.label}
                  </span>
                  <span className="cf-port-num cf-port-mono text-xl text-white">{kpi.value}</span>
                </div>
              ))}
            </div>

            <div className="cf-port-mono text-[11px] text-white/55 flex items-center justify-between">
              <span>{profile.username}.dev</span>
              <span>CI · TESTS · ZERO-DOWNTIME</span>
            </div>
          </div>
        </section>

        {/* Shipped Products & Architecture Cards */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] cf-port-mono">
                Production Releases
              </p>
              <h2 className="text-2xl sm:text-3xl text-[#111111]">Shipped Systems &amp; Apps</h2>
            </div>
            <p className="text-xs text-[#52525B]">Select any repository or product to inspect architecture.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {works.map((work) => {
              const meta = extra.projectMeta[work.id] || {};
              return (
                <button
                  key={work.id}
                  type="button"
                  onClick={() => setSelectedBuild(work)}
                  className="cf-port-card cf-port-card-hover p-6 text-left flex flex-col justify-between gap-5 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="cf-port-inner-bubble cf-port-mono px-2.5 py-1 text-[10px] font-semibold text-[#111111] inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4A0]" />
                        {meta.durationOrTag || 'SHIPPED'}
                      </span>
                      <span className="cf-port-mono text-xs text-[#71717A]">{work.year}</span>
                    </div>

                    <h3 className="text-lg text-[#111111] leading-snug group-hover:underline decoration-[#111111]/25 underline-offset-4">
                      {work.title}
                    </h3>
                    <p className="text-xs text-[#52525B] leading-relaxed">{work.description}</p>
                  </div>

                  <div className="space-y-3 pt-1">
                    {meta.stack && (
                      <div className="flex flex-wrap gap-1.5">
                        {meta.stack.map((item) => (
                          <span
                            key={item}
                            className="cf-port-inner-bubble cf-port-mono px-2.5 py-1 text-[10px] text-[#52525B]"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="cf-port-inner-bubble px-3.5 py-2.5 flex items-center justify-between text-[11px]">
                      <span className="cf-port-mono font-semibold text-[#111111]">
                        {meta.metrics || work.clientLabel}
                      </span>
                      <ArrowUpRight size={13} className="text-[#71717A] group-hover:text-[#111111]" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Engineering Engagement Models */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 cf-port-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] cf-port-mono">
                Engineering Scopes
              </p>
              <Cpu size={14} className="text-[#71717A]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {extra.packages.map((pkg) => (
                <div key={pkg.title} className="cf-port-inner-bubble p-4 space-y-2">
                  <h3 className="text-sm text-[#111111]">{pkg.title}</h3>
                  <p className="cf-port-num cf-port-mono text-lg text-[#111111]">{pkg.price}</p>
                  <p className="text-xs text-[#52525B] leading-relaxed">{pkg.summary}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 cf-port-card p-6 sm:p-7 flex flex-col justify-between gap-4">
            <span className="cf-port-pill px-3 py-1 text-[10px] font-semibold uppercase tracking-wider self-start">
              Founder Review
            </span>
            {testimonials[0] && (
              <>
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
          sectionId="code-hire"
          heading="Scope Your Web App or Technical Sprint"
          subheading="Share your stack, target launch date, and key user workflows to receive a crisp architecture plan."
          ctaLabel="Send Technical Brief"
          budgetHint="Audits from ₹25,000 · MVPs from ₹75,000"
          scopeOptions={['SaaS MVP', 'Edge / API Backend', 'Perf & Motion Polish', 'Fractional Eng']}
          creatorEmail={profile.publicContactEmail}
        />

        <PortfolioVariantFooter username={profile.username} />
      </div>

      {/* Build Architecture Modal */}
      <AnimatePresence>
        {selectedBuild && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedBuild(null)}
            className="fixed inset-0 z-50 bg-[#111111]/40 flex items-center justify-center p-4"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="cf-port-card max-w-lg w-full p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="cf-port-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    {selectedBuild.category} · {selectedBuild.year}
                  </span>
                  <h3 className="text-xl text-[#111111] mt-1">{selectedBuild.title}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close build inspection"
                  onClick={() => setSelectedBuild(null)}
                  className="cf-port-pill p-2 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-[#52525B] leading-relaxed">{selectedBuild.description}</p>
              {extra.projectMeta[selectedBuild.id]?.metrics && (
                <div className="cf-port-inner-bubble p-4 flex items-center justify-between text-xs">
                  <span className="text-[#71717A] inline-flex items-center gap-1.5">
                    <Code2 size={14} /> Benchmark
                  </span>
                  <span className="cf-port-mono font-semibold text-[#111111]">
                    {extra.projectMeta[selectedBuild.id].metrics}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-2.5 pt-2">
                {extra.projectMeta[selectedBuild.id]?.liveUrl && (
                  <a
                    href={extra.projectMeta[selectedBuild.id].liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cf-port-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Live Deployment</span>
                    <ExternalLink size={12} />
                  </a>
                )}
                {extra.projectMeta[selectedBuild.id]?.repoUrl && (
                  <a
                    href={extra.projectMeta[selectedBuild.id].repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cf-port-pill cf-port-pill-active px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <GitBranch size={12} />
                    <span>Source Repo</span>
                  </a>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CodePortfolioLayout;
