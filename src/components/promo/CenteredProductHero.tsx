import React from 'react';
import { ArrowRight, Check, Layers } from 'lucide-react';
import { TRIAL_PROMISE_COPY } from '../../shared/pricing';
import { DashboardPreviewMock } from './DashboardPreviewMock';

interface CenteredProductHeroProps {
  onStartTrial: () => void;
  onComparePlans: () => void;
}

/**
 * CenteredProductHero showcases CrestFlow on canvas #0B0B0E with soft radial ember glow
 * and clean Anton headline typography per Section 9.
 */
export const CenteredProductHero: React.FC<CenteredProductHeroProps> = ({
  onStartTrial,
  onComparePlans,
}) => {
  return (
    <section
      aria-labelledby="hero-product-title"
      className="relative isolate overflow-hidden px-3 sm:px-6 md:px-8 pt-6 sm:pt-10 pb-0 max-w-7xl mx-auto w-full text-center flex-1 flex flex-col items-center justify-between min-h-0"
    >
      <div className="mx-auto max-w-4xl flex flex-col items-center">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1B1B22] border border-[#2A2A33] text-[11px] font-medium tracking-wider uppercase text-[#A1A1AA] mb-4 sm:mb-5">
          Built for Indian freelancers &amp; studios
        </span>

        <h1
          id="hero-product-title"
          className="font-hero-condensed text-5xl sm:text-6xl lg:text-[76px] font-normal tracking-wide text-[#F7F7F8] leading-[1.02]"
        >
          Invoice. Scan. <span className="text-[#E0002B]">Get Paid.</span>
        </h1>

        <p className="mt-4 max-w-xl mx-auto text-sm sm:text-base text-[#A1A1AA] leading-relaxed font-normal">
          Client directory, work log, GST-ready PDFs, and instant UPI QR invoicing in one calm workspace.{' '}
          <span className="text-[#F7F7F8] font-medium">{TRIAL_PROMISE_COPY}</span>
        </p>

        <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={onStartTrial}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg cf-btn-primary px-6 text-sm font-semibold whitespace-nowrap text-[#F7F7F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
          >
            <span>Start Free Trial</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#F7F7F8]" />
          </button>

          <button
            type="button"
            onClick={onComparePlans}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1B1B22] hover:bg-[#2A2A33] border border-[#2A2A33] px-5 text-sm font-medium whitespace-nowrap text-[#F7F7F8] transition-colors"
          >
            <Layers className="w-3.5 h-3.5 shrink-0 text-[#A1A1AA]" />
            <span>Compare Plans</span>
          </button>
        </div>

        <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#A1A1AA]">
          <li className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#2DD4A0]" aria-hidden="true" />
            <span>Zero-fee direct UPI QR</span>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#2DD4A0]" aria-hidden="true" />
            <span>GST &amp; GSTR-1 CSV export</span>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#2DD4A0]" aria-hidden="true" />
            <span>Public portfolio &amp; intake</span>
          </li>
        </ul>
      </div>

      <DashboardPreviewMock />
    </section>
  );
};

export default CenteredProductHero;
