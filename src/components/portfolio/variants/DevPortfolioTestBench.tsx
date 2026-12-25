import React, { useEffect, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import {
  PORTFOLIO_VARIANT_OPTIONS,
  PortfolioVariantSlug,
  resolveVariantFromSlug,
} from './portfolioCategoryResolver';
import { DEV_PORTFOLIO_BUNDLES } from './devPortfolioSamples';
import VideoPortfolioLayout from './VideoPortfolioLayout';
import DesignPortfolioLayout from './DesignPortfolioLayout';
import CodePortfolioLayout from './CodePortfolioLayout';
import StudioPortfolioLayout from './StudioPortfolioLayout';
import MultiCraftPortfolioLayout from './MultiCraftPortfolioLayout';
import './portfolio-variants.css';

interface DevPortfolioTestBenchProps {
  initialSlug?: string;
  onOpenOnboarding?: () => void;
  onOpenDashboard?: () => void;
  onOpenTilakClone?: () => void;
}

/**
 * Localhost-only test bench for previewing and iterating on all 5 category-tailored
 * portfolio templates (`/dev-portfolio`, `/dev-portfolio/video`, `/design`, `/code`, `/studio`, `/other`).
 */
export default function DevPortfolioTestBench({
  initialSlug,
  onOpenOnboarding,
  onOpenDashboard,
  onOpenTilakClone,
}: DevPortfolioTestBenchProps) {
  const [activeSlug, setActiveSlug] = useState<PortfolioVariantSlug>(
    () => resolveVariantFromSlug(initialSlug).slug,
  );
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const isEmbed =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('embed') === '1';
  const activeMeta = resolveVariantFromSlug(activeSlug);
  const isDark = activeMeta.categoryId === 'video';
  const bundle = DEV_PORTFOLIO_BUNDLES[activeMeta.categoryId];

  useEffect(() => {
    document.title = `${activeMeta.label} Portfolio Test | CrestFlow`;
  }, [activeMeta.label]);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      const seg = path.startsWith('/dev-portfolio/') ? path.slice('/dev-portfolio/'.length) : '';
      setActiveSlug(resolveVariantFromSlug(seg).slug);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectVariant = (slug: PortfolioVariantSlug) => {
    setActiveSlug(slug);
    const nextUrl = `/dev-portfolio/${slug}`;
    if (window.location.pathname !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderVariant = () => {
    switch (activeMeta.categoryId) {
      case 'video':
        return (
          <VideoPortfolioLayout
            data={bundle.response}
            extra={bundle.extra}
            mockSubmit
          />
        );
      case 'design':
        return <DesignPortfolioLayout data={bundle.response} extra={bundle.extra} />;
      case 'code':
        return <CodePortfolioLayout data={bundle.response} extra={bundle.extra} />;
      case 'studio':
        return <StudioPortfolioLayout data={bundle.response} extra={bundle.extra} />;
      case 'unicorn':
      default:
        return <MultiCraftPortfolioLayout data={bundle.response} extra={bundle.extra} />;
    }
  };

  const lockBenchHeight = activeMeta.categoryId === 'video';

  if (isEmbed) {
    return (
      <div
        className={`cf-port-root min-h-screen ${isDark ? 'cf-port-bench-dark' : ''}`}
        style={!isDark && activeMeta.categoryId === 'video' ? { backgroundColor: '#FFFFFF' } : undefined}
      >
        {renderVariant()}
      </div>
    );
  }

  const embedSrc = (() => {
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    params.set('embed', '1');
    return `/dev-portfolio/${activeMeta.slug}?${params.toString()}`;
  })();

  return (
    <div
      className={`cf-port-root flex flex-col ${lockBenchHeight ? 'min-h-screen lg:h-[100dvh] lg:overflow-hidden' : 'min-h-screen'} ${isDark ? 'cf-port-bench-dark' : ''}`}
      style={!isDark && activeMeta.categoryId === 'video' ? { backgroundColor: '#FFFFFF' } : undefined}
    >
      {/* Sticky local test-bench switcher — single horizontal scroll row on phone */}
      <div
        className={`${lockBenchHeight ? 'sticky top-0 lg:relative shrink-0' : 'sticky top-0'} z-40 px-3 sm:px-6 lg:px-8 pb-2 pointer-events-none`}
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top, 0px))' }}
      >
        <div
          className={`w-full mx-auto flex flex-nowrap md:flex-wrap items-center justify-between gap-2 md:gap-2.5 overflow-x-auto md:overflow-visible cf-vid-scroll-strip pointer-events-auto cf-port-card px-2.5 md:px-3.5 py-2 md:py-2.5 rounded-[28px] ${
            activeMeta.categoryId === 'video' ? 'max-w-none' : 'max-w-6xl'
          }`}
        >
          <div className="flex flex-nowrap md:flex-wrap items-center gap-1.5 shrink-0">
            {PORTFOLIO_VARIANT_OPTIONS.map((opt) => {
              const isActive = opt.slug === activeMeta.slug;
              return (
                <button
                  key={opt.slug}
                  type="button"
                  onClick={() => handleSelectVariant(opt.slug)}
                  className={`cf-port-pill shrink-0 whitespace-nowrap min-h-[36px] md:min-h-0 px-3.5 py-1.5 text-xs font-medium cursor-pointer touch-manipulation ${
                    isActive ? 'cf-port-pill-active font-semibold' : ''
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
            <div className="cf-port-inner-bubble p-1 hidden sm:flex items-center gap-1">
              <button
                type="button"
                aria-label="Desktop preview width"
                title="Desktop preview"
                onClick={() => setViewportMode('desktop')}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  viewportMode === 'desktop'
                    ? isDark
                      ? 'bg-[#F7F7F8] text-[#0B0B0E]'
                      : 'bg-white text-[#111111] shadow-sm'
                    : 'text-[#71717A]'
                }`}
              >
                <Monitor size={14} />
              </button>
              <button
                type="button"
                aria-label="Mobile preview width"
                title="Mobile preview"
                onClick={() => setViewportMode('mobile')}
                className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                  viewportMode === 'mobile'
                    ? isDark
                      ? 'bg-[#F7F7F8] text-[#0B0B0E]'
                      : 'bg-white text-[#111111] shadow-sm'
                    : 'text-[#71717A]'
                }`}
              >
                <Smartphone size={14} />
              </button>
            </div>

            {onOpenTilakClone && (
              <button
                type="button"
                onClick={onOpenTilakClone}
                className="cf-port-pill cf-port-pill-active shrink-0 whitespace-nowrap min-h-[36px] md:min-h-0 px-3 py-1.5 text-[11px] font-semibold cursor-pointer touch-manipulation"
              >
                Tilak Clone
              </button>
            )}
            {onOpenOnboarding && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="cf-port-pill shrink-0 whitespace-nowrap min-h-[36px] md:min-h-0 px-3 py-1.5 text-[11px] font-medium cursor-pointer touch-manipulation inline-flex items-center"
              >
                Onboarding
              </button>
            )}
            {onOpenDashboard && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="cf-port-pill shrink-0 whitespace-nowrap min-h-[36px] md:min-h-0 px-3 py-1.5 text-[11px] font-medium cursor-pointer touch-manipulation inline-flex items-center"
              >
                Dashboard
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active portfolio variant stage — fits remaining viewport cleanly for locked desktop video stage */}
      <div className={`flex-1 flex justify-center items-center ${lockBenchHeight ? 'min-h-0 lg:overflow-hidden' : ''}`}>
        {viewportMode === 'mobile' ? (
          <div className="w-[390px] max-w-full h-[min(812px,82dvh)] my-3 rounded-[38px] overflow-hidden border border-[#2A2A33] bg-[#0B0B0E] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.65)]">
            <iframe
              key={embedSrc}
              src={embedSrc}
              title={`${activeMeta.label} phone preview`}
              className="w-full h-full border-0 block"
            />
          </div>
        ) : (
          <div
            className={
              lockBenchHeight
                ? 'w-full h-full min-h-0 [--cf-vid-stage-h:100%]'
                : 'w-full'
            }
          >
            {renderVariant()}
          </div>
        )}
      </div>
    </div>
  );
}
