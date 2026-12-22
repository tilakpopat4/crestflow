import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Clock, MapPin, Send } from 'lucide-react';
import Logo, { BrandWordmark } from '../../Logo';
import type { PortfolioAvailability } from '../../../types/portfolio';

export const AVAILABILITY_META: Record<
  PortfolioAvailability,
  { label: string; ringClass: string; dotColor: string }
> = {
  open: { label: 'Available for new projects', ringClass: 'ring-[#2DD4A0]', dotColor: '#2DD4A0' },
  limited: { label: 'Limited Q4 slots', ringClass: 'ring-[#FFB020]', dotColor: '#FFB020' },
  closed: { label: 'Booked through month end', ringClass: 'ring-[#A1A1AA]', dotColor: '#A1A1AA' },
};

interface PortfolioVariantTopBarProps {
  name: string;
  role: string;
  availability: PortfolioAvailability;
  location?: string;
  responseTimeText?: string;
  ctaLabel: string;
  onCtaClick: () => void;
}

/**
 * Clean floating navigation bar shared across all category portfolio layouts.
 */
export const PortfolioVariantTopBar: React.FC<PortfolioVariantTopBarProps> = ({
  name,
  role,
  availability,
  location,
  responseTimeText,
  ctaLabel,
  onCtaClick,
}) => {
  const avail = AVAILABILITY_META[availability || 'open'];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-2">
      <div className="cf-port-pill px-4 py-2 inline-flex items-center gap-3 text-xs text-[#111111]">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: avail.dotColor }}
          aria-hidden="true"
        />
        <span className="font-semibold tracking-tight">{name}</span>
        <span className="text-[#71717A] hidden sm:inline">· {role}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {location && (
          <span className="cf-port-pill px-3.5 py-2 text-xs hidden md:inline-flex items-center gap-1.5">
            <MapPin size={12} aria-hidden="true" />
            <span>{location}</span>
          </span>
        )}
        {responseTimeText && (
          <span className="cf-port-pill px-3.5 py-2 text-xs hidden sm:inline-flex items-center gap-1.5">
            <Clock size={12} aria-hidden="true" />
            <span>{responseTimeText}</span>
          </span>
        )}
        <button
          type="button"
          onClick={onCtaClick}
          className="cf-port-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>{ctaLabel}</span>
          <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
};

interface PortfolioBriefSectionProps {
  sectionId?: string;
  heading: string;
  subheading: string;
  ctaLabel: string;
  budgetHint?: string;
  scopeOptions: string[];
  creatorEmail?: string;
}

/**
 * Interactive local test-ready project inquiry section shared across all 5 category variants.
 */
export const PortfolioBriefSection: React.FC<PortfolioBriefSectionProps> = ({
  sectionId = 'hire',
  heading,
  subheading,
  ctaLabel,
  budgetHint,
  scopeOptions,
  creatorEmail,
}) => {
  const [selectedScope, setSelectedScope] = useState(scopeOptions[0] || '');
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [brief, setBrief] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !senderEmail.trim()) return;
    setSubmitted(true);
  };

  return (
    <section id={sectionId} className="cf-port-card p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
            Project Inquiry
          </p>
          <h2 className="text-2xl sm:text-3xl text-[#111111]">{heading}</h2>
          <p className="text-sm text-[#52525B] leading-relaxed">{subheading}</p>
        </div>
        {(budgetHint || creatorEmail) && (
          <div className="cf-port-inner-bubble px-4 py-3 text-xs space-y-0.5 shrink-0">
            {budgetHint && (
              <p className="font-semibold text-[#111111]">{budgetHint}</p>
            )}
            {creatorEmail && <p className="text-[#52525B]">{creatorEmail}</p>}
          </div>
        )}
      </div>

      {submitted ? (
        <div className="cf-port-inner-bubble p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={20} className="text-[#2DD4A0] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#111111]">
                Brief preview captured for {selectedScope}
              </p>
              <p className="text-xs text-[#52525B]">
                Thanks {senderName}. In production this creates an onboarding inquiry straight inside CrestFlow.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setBrief('');
            }}
            className="cf-port-pill cf-port-pill-active px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
          >
            Send Another Test Brief
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {scopeOptions.map((opt) => {
              const active = selectedScope === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedScope(opt)}
                  className={`cf-port-pill px-3.5 py-2 text-xs font-medium cursor-pointer ${
                    active ? 'cf-port-pill-active font-semibold' : ''
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Your name or brand"
              className="cf-port-input px-4 py-3 text-sm w-full"
            />
            <input
              type="email"
              required
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="you@company.com"
              className="cf-port-input px-4 py-3 text-sm w-full"
            />
          </div>

          <textarea
            rows={3}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder={`Tell me about your ${selectedScope.toLowerCase()} timeline and goals...`}
            className="cf-port-input px-4 py-3 text-sm w-full resize-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              className="cf-port-btn-primary px-6 py-3 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>{ctaLabel}</span>
              <Send size={14} />
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

export const PortfolioVariantFooter: React.FC<{ username: string }> = ({ username }) => (
  <footer className="py-8 text-center text-xs text-[#71717A]">
    <a
      href={`https://crestflow.space/?ref=${encodeURIComponent(username)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 hover:text-[#111111] transition-colors"
      style={{ ['--logo-color' as string]: '#111111' }}
    >
      <span>Powered by</span>
      <Logo className="w-4 h-4" />
      <BrandWordmark className="h-3.5" />
    </a>
  </footer>
);
