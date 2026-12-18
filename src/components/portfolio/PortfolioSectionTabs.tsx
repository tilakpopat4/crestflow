import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export type PortfolioSubTab = 'portfolio' | 'requests';

interface PortfolioSectionTabsProps {
  activeSubTab: PortfolioSubTab;
  pendingCount: number;
  onChange: (tab: PortfolioSubTab) => void;
}

const TAB_TRANSITION = { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const };

/**
 * Animated segmented tab switcher for Portfolio vs. Client Requests.
 */
export function PortfolioSectionTabs({
  activeSubTab,
  pendingCount,
  onChange,
}: PortfolioSectionTabsProps) {
  const prefersReducedMotion = useReducedMotion();
  const tabs: Array<{ id: PortfolioSubTab; label: string; badge?: number }> = [
    { id: 'portfolio', label: 'Portfolio' },
    { id: 'requests', label: 'Requests', badge: pendingCount > 0 ? pendingCount : undefined },
  ];

  return (
    <div
      role="tablist"
      aria-label="Portfolio sections"
      className="relative inline-flex items-center gap-1 p-1 rounded-xl bg-bg-surface border border-border-default"
    >
      {tabs.map((tab) => {
        const isActive = activeSubTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer border-0 bg-transparent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring ${
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-pill-hover-fg'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="portfolio-section-active-pill"
                transition={prefersReducedMotion ? { duration: 0.01 } : TAB_TRANSITION}
                className="absolute inset-0 -z-10 rounded-lg bg-bg-surface-raised shadow-[0_1px_2px_rgba(0,0,0,0.22)]"
              />
            )}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                ({tab.badge})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
