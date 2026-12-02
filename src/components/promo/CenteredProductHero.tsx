import React from 'react';
import { ArrowRight, Check, Layers } from 'lucide-react';
import { TRIAL_PROMISE_COPY } from '../../shared/pricing';
import { DashboardPreviewMock } from './DashboardPreviewMock';

interface CenteredProductHeroProps {
  onStartTrial: () => void;
  onComparePlans: () => void;
}

/**
 * CenteredProductHero showcases CrestFlow on canvas #0F0F0F with enterprise typography.
 */
export const CenteredProductHero: React.FC<CenteredProductHeroProps> = ({
  onStartTrial,
  onComparePlans,
}) => {
  return (
    <section
      aria-labelledby="hero-product-title"
      className="relative isolate overflow-hidden px-4 sm:px-6 md:px-8 pt-8 sm:pt-12 pb-0 max-w-[1280px] mx-auto w-full text-center flex-1 flex flex-col items-center justify-between min-h-0"
    >
      <div className="mx-auto max-w-4xl flex flex-col items-center">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-bg-surface-raised border border-border-default text-xs font-medium tracking-wider uppercase text-text-secondary mb-4 sm:mb-5">
          Built for Indian freelancers &amp; studios
        </span>

        <h1
          id="hero-product-title"
          className="text-3xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-text-primary leading-tight"
        >
          Invoice. Scan. <span className="text-accent-critical-critical">Get Paid.</span>
        </h1>

        <p className="mt-4 max-w-xl mx-auto text-sm sm:text-base text-text-secondary leading-relaxed font-normal">
          Client directory, work log, GST-ready PDFs, and instant UPI QR invoicing in one calm workspace.{' '}
          <span className="text-text-primary font-medium">{TRIAL_PROMISE_COPY}</span>
        </p>

        <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={onStartTrial}
            className="inline-flex min-h-[44px] h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-btn-critical-bg hover:outline-2 hover:outline-offset-2 hover:outline-focus-ring px-6 text-[15px] font-bold whitespace-nowrap text-btn-critical-fg border-0 transition-colors duration-150"
          >
            <span>Start Free Trial</span>
            <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={onComparePlans}
            className="inline-flex min-h-[44px] h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-btn-secondary-bg hover:bg-btn-secondary-hover border border-btn-secondary-border px-5 text-sm font-medium whitespace-nowrap text-btn-secondary-fg transition-colors duration-150"
          >
            <Layers className="w-4 h-4 shrink-0 text-text-secondary" strokeWidth={1.5} />
            <span>Compare Plans</span>
          </button>
        </div>

        <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-text-secondary">
          <li className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 text-text-primary" strokeWidth={1.5} aria-hidden="true" />
            <span>Zero-fee direct UPI QR</span>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 text-text-primary" strokeWidth={1.5} aria-hidden="true" />
            <span>GST &amp; GSTR-1 CSV export</span>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 text-text-primary" strokeWidth={1.5} aria-hidden="true" />
            <span>Public portfolio &amp; intake</span>
          </li>
        </ul>
      </div>

      <DashboardPreviewMock />
    </section>
  );
};

export default CenteredProductHero;
