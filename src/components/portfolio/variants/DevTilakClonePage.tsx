import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { PublicPortfolioPage } from '../PublicPortfolioPage';
import { TILAK_CLONE_RESPONSE } from './tilakCloneSample';
import './portfolio-variants.css';

interface DevTilakClonePageProps {
  onOpenVariants?: () => void;
}

/**
 * Clean localhost-only clone of https://crestflow.space/portfolio/tilakpopat
 * for verifying overlay contrast, thumbnail fallbacks, and embed playback.
 */
export default function DevTilakClonePage({ onOpenVariants }: DevTilakClonePageProps) {
  useEffect(() => {
    document.title = 'Tilak Portfolio Local Clone | CrestFlow';
  }, []);

  return (
    <div className="cf-port-root min-h-screen lg:h-[100dvh] lg:overflow-hidden flex flex-col">
      <div className="sticky top-0 lg:relative shrink-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-5xl mx-auto cf-port-card px-4 py-2.5 rounded-[24px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {onOpenVariants && (
              <button
                type="button"
                onClick={onOpenVariants}
                className="cf-port-pill px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={13} />
                <span>All 5 Styles</span>
              </button>
            )}
            <span className="cf-port-pill cf-port-pill-active px-3 py-1.5 text-[11px] font-semibold">
              Tilak Popat Local Clone
            </span>
          </div>
          <span className="text-[11px] text-[#52525B]">
            13 public works · 7 videos, 3 posters, 3 links (live tilakpopat snapshot)
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 lg:overflow-hidden lg:[--cf-vid-stage-h:100%]">
        <PublicPortfolioPage data={TILAK_CLONE_RESPONSE} isPreview />
      </div>
    </div>
  );
}
