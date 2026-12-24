import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { PublicPortfolioResponse } from '../../types/portfolio';
import { resolveAccessibleAccent, THEME_PRESET_TOKENS } from '../../shared/portfolioContrast';
import { buildPortfolioServiceTabs, normalizeServiceKey } from '../../shared/portfolioServiceTabs';
import { crestEngine } from '../../lib/crestEngine';
import { VideoPortfolioLayout } from './variants/VideoPortfolioLayout';
import type { VariantExtraData } from './variants/devPortfolioSamples';
import { PortfolioHero } from './PortfolioHero';
import { PortfolioWorksSection } from './PortfolioWorksSection';
import { PortfolioWorkLightbox } from './PortfolioWorkLightbox';
import { PortfolioHireSection } from './PortfolioHireSection';
import Logo, { BrandWordmark } from '../Logo';

interface PublicPortfolioPageProps {
  data: PublicPortfolioResponse;
  isPreview?: boolean;
}

const DEFAULT_VIDEO_EXTRA: VariantExtraData = {
  heroKpis: [],
  stackOrTools: ['Premiere Pro', 'After Effects', 'DaVinci Resolve'],
  packages: [],
  projectMeta: {},
};

export const PublicPortfolioPage: React.FC<PublicPortfolioPageProps> = ({ data, isPreview = false }) => {
  const { profile } = data;
  const resolvedLayout = useMemo(
    () => crestEngine.resolveLayout(profile),
    [profile.portfolioCategory, profile.jobTitle],
  );

  useEffect(() => {
    if (isPreview || typeof document === 'undefined') return;
    document.documentElement.classList.add('cf-no-scrollbar');
    document.body.classList.add('cf-no-scrollbar');
    return () => {
      document.documentElement.classList.remove('cf-no-scrollbar');
      document.body.classList.remove('cf-no-scrollbar');
    };
  }, [isPreview]);

  // Route video portfolios through the crestEngine-powered dark studio-grain VideoPortfolioLayout.
  if (resolvedLayout === 'video') {
    const extra: VariantExtraData = {
      ...DEFAULT_VIDEO_EXTRA,
      stackOrTools: profile.skills?.length ? profile.skills : DEFAULT_VIDEO_EXTRA.stackOrTools,
    };
    return (
      <VideoPortfolioLayout
        data={data}
        extra={extra}
        boardClients={data.boardClients}
        mockSubmit={isPreview}
      />
    );
  }

  return <LegacyEditorialPortfolioPage data={data} isPreview={isPreview} />;
};

const LegacyEditorialPortfolioPage: React.FC<PublicPortfolioPageProps> = ({ data, isPreview = false }) => {
  const { profile, works, testimonials, acceptingRequests } = data;
  const reduced = useReducedMotion();
  const tokens = THEME_PRESET_TOKENS.editorial_light;
  const rawAccent = profile.accentColor && !/^#(?:e1002d|e0002b|ff2d4a)$/i.test(profile.accentColor.trim())
    ? profile.accentColor
    : '#111111';
  const { accent, onAccent } = resolveAccessibleAccent(rawAccent, 'editorial_light');

  const serviceTabs = useMemo(
    () => buildPortfolioServiceTabs(profile.services || [], works),
    [profile.services, works],
  );
  const [selectedServiceKey, setSelectedServiceKey] = useState<string>('');
  const activeServiceTab = useMemo(
    () => serviceTabs.find((t) => t.key === selectedServiceKey) || serviceTabs[0] || null,
    [serviceTabs, selectedServiceKey],
  );
  const clickableServiceKeys = useMemo(
    () => new Set(serviceTabs.map((t) => t.key)),
    [serviceTabs],
  );
  const lightboxWorks = activeServiceTab ? activeServiceTab.works : works;

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [showStickyMobile, setShowStickyMobile] = useState(false);

  useEffect(() => {
    if (isPreview) return;
    const onScroll = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrollPct(Math.min(100, Math.max(0, (window.scrollY / max) * 100)));
      setShowStickyMobile(window.scrollY > window.innerHeight * 0.72);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isPreview]);

  const scrollToSection = (id: 'work' | 'hire') => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const handleCloseLightbox = () => {
    setLightboxIdx(null);
    requestAnimationFrame(() => lastTriggerRef.current?.focus());
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: tokens.bg, color: tokens.text, fontFamily: '"Inter", system-ui, sans-serif' }}
    >
      {!isPreview && (
        <div aria-hidden="true" className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none">
          <div
            className="h-full"
            style={{
              width: '100%',
              backgroundColor: accent,
              transform: `scaleX(${scrollPct / 100})`,
              transformOrigin: 'left center',
              transition: reduced ? 'none' : 'transform 120ms linear',
            }}
          />
        </div>
      )}

      <main className="flex-1">
        <PortfolioHero
          profile={profile}
          tokens={tokens}
          accent={accent}
          onAccent={onAccent}
          onScrollTo={scrollToSection}
          clickableServiceKeys={clickableServiceKeys}
          onSelectService={(serviceName) => {
            setSelectedServiceKey(normalizeServiceKey(serviceName));
            setLightboxIdx(null);
            scrollToSection('work');
          }}
        />

        {profile.aboutText && profile.aboutText.trim() !== profile.bio.trim() && (
          <section aria-label="About" className="py-12 px-4 sm:px-8 border-t" style={{ borderColor: tokens.border }}>
            <div className="max-w-3xl mx-auto space-y-2">
              <h2 className="text-lg font-semibold">About</h2>
              <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line" style={{ color: tokens.muted }}>
                {profile.aboutText}
              </p>
            </div>
          </section>
        )}

        <PortfolioWorksSection
          works={works}
          serviceTabs={serviceTabs}
          activeServiceKey={activeServiceTab?.key || ''}
          onSelectServiceTab={(key) => {
            setSelectedServiceKey(key);
            setLightboxIdx(null);
          }}
          testimonials={testimonials}
          showWorks={profile.showWorks !== false}
          showTestimonials={profile.showTestimonials !== false}
          sectionOrder={profile.sectionOrder?.length ? profile.sectionOrder : ['works', 'testimonials']}
          tokens={tokens}
          accent={accent}
          onAccent={onAccent}
          onSelectWork={(idx, el) => {
            lastTriggerRef.current = el;
            setLightboxIdx(idx);
          }}
        />

        <PortfolioHireSection
          profile={profile}
          acceptingRequests={acceptingRequests}
          turnstileSiteKey={data.turnstileSiteKey}
          tokens={tokens}
          accent={accent}
          onAccent={onAccent}
        />
      </main>

      <footer className="py-8 px-4 border-t text-center text-xs" style={{ borderColor: tokens.border, color: tokens.muted }}>
        <a
          href={`https://crestflow.space/?ref=${encodeURIComponent(profile.username)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 hover:underline"
          style={{ color: tokens.muted, ['--logo-color' as string]: tokens.text }}
        >
          <span>Made with</span>
          <Logo className="w-4 h-4" />
          <BrandWordmark className="h-3.5" />
        </a>
      </footer>

      {!isPreview && showStickyMobile && acceptingRequests && (
        <div
          className="sm:hidden fixed bottom-0 left-0 right-0 z-40 px-4 py-2.5 border-t flex items-center justify-between gap-3"
          style={{ backgroundColor: tokens.surface, borderColor: tokens.border }}
        >
          <span className="text-xs font-medium truncate">{profile.name}</span>
          <button
            type="button"
            onClick={() => scrollToSection('hire')}
            className="px-4 py-2 rounded-full text-xs font-semibold shrink-0 cursor-pointer border-0"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {profile.ctaLabel || 'Work with me'}
          </button>
        </div>
      )}

      {lightboxIdx !== null && (
        <PortfolioWorkLightbox
          works={lightboxWorks}
          activeIndex={lightboxIdx}
          tokens={tokens}
          accent={accent}
          onAccent={onAccent}
          onChangeIndex={setLightboxIdx}
          onClose={handleCloseLightbox}
          onWorkWithMe={() => scrollToSection('hire')}
        />
      )}
    </div>
  );
};
