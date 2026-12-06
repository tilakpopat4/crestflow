import React from 'react';
import { Lock, ArrowUpRight, Globe, Check } from 'lucide-react';
import { useAccess } from '../../hooks/useAccess';

/**
 * Hard paywall screen blocking 7-day trial and non-paid users from accessing or claiming a Portfolio.
 */
export function PortfolioProGate() {
  const access = useAccess();
  const isTrialing = access.state === 'trialing';

  const handleUpgrade = () => {
    access.openUpgradeSheet({
      action: 'portfolio_premium',
      benefit: 'Portfolio is an exclusive CrestFlow Pro feature for paid subscribers and is not included in the 7-day free trial.',
    });
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto w-full min-w-0 text-text-primary">
      <div className="rounded-xl bg-bg-surface border border-border-default p-6 sm:p-10 space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-bg-app border border-border-default text-[11px] font-semibold uppercase tracking-wider text-text-primary">
            <Lock size={12} strokeWidth={2} />
            <span>Paid Subscription Only</span>
          </div>
          {isTrialing && (
            <span className="text-xs font-medium text-text-secondary tabular-figures">
              7-Day Free Trial Active
            </span>
          )}
        </div>

        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-text-secondary">
            <Globe size={16} strokeWidth={1.5} />
            <span className="cf-editorial-label">CrestFlow Pro Feature</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Portfolio is exclusive to paid Pro subscribers
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            {isTrialing
              ? 'Your 7-day free trial includes Clients, Work Log, Invoices, and Reviews. Building a Portfolio link and managing incoming Client Requests require a paid CrestFlow Pro subscription.'
              : 'Building a Portfolio link and managing incoming Client Requests are reserved strictly for paid CrestFlow Pro subscription buyers.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {[
            'Custom portfolio showcase & private share link',
            'YouTube, Vimeo & Google Drive work embeds',
            'Direct client inquiry form & weekly view stats',
          ].map((item) => (
            <div
              key={item}
              className="rounded-lg bg-bg-app border border-border-default p-3.5 flex items-start gap-2 text-xs text-text-secondary"
            >
              <Check size={14} className="text-text-primary shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border-default">
          <button
            type="button"
            onClick={handleUpgrade}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-xs font-semibold border-0 cursor-pointer"
          >
            <span>Upgrade to CrestFlow Pro</span>
            <ArrowUpRight size={14} />
          </button>
          <span className="text-xs text-text-secondary">
            Available immediately upon upgrading to Monthly, Quarterly, or Yearly Pro.
          </span>
        </div>
      </div>
    </div>
  );
}

export default PortfolioProGate;
