import React from 'react';
import { X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { SubscriptionState } from '../../hooks/useSubscription';
import '../dashboard/dashboard-hero-kpi.css';

const DASH_SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ClientsFilterToolbarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterType: 'all' | 'due' | 'uptodate' | 'closed';
  setFilterType: (filter: 'all' | 'due' | 'uptodate' | 'closed') => void;
  subscriptionState?: SubscriptionState;
  clientsCount: number;
  onOpenSubscriptionModal?: () => void;
  rightActions?: React.ReactNode;
}

export const ClientsFilterToolbar: React.FC<ClientsFilterToolbarProps> = ({
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  subscriptionState,
  clientsCount,
  onOpenSubscriptionModal,
  rightActions,
}) => {
  const reduced = useReducedMotion();

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {/* Filter Segmented Control (Dashboard sliding pill animation) */}
          <div className="cf-dash-seg-group relative inline-flex items-center text-xs font-medium shrink-0 gap-0.5">
            {([
              { id: 'all', label: 'All Clients' },
              { id: 'due', label: 'Payment Due' },
              { id: 'uptodate', label: 'Up to Date' },
              { id: 'closed', label: 'Closed' },
            ] as const).map((tab) => {
              const isActive = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setFilterType(tab.id)}
                  style={
                    isActive
                      ? { backgroundColor: 'transparent', color: '#FFFFFF' }
                      : { backgroundColor: 'transparent' }
                  }
                  className={`cf-dash-seg-pill relative px-3 py-1.5 cursor-pointer transition-colors duration-200 ${
                    isActive ? 'font-semibold' : ''
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="clients-filter-sliding-pill"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-[#111111] shadow-[0_2px_8px_-2px_rgba(17,17,17,0.22)]"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { duration: 0.45, ease: DASH_SLIDE_EASE }
                      }
                    />
                  )}
                  <span
                    className="relative z-10 whitespace-nowrap"
                    style={isActive ? { color: '#FFFFFF' } : undefined}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="cf-dash-action-pill h-8 px-2.5 inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary cursor-pointer"
              title="Clear search filter"
            >
              <span>Filter: &ldquo;{searchQuery.trim()}&rdquo;</span>
              <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>

        {rightActions && (
          <div className="flex items-center gap-2 shrink-0">
            {rightActions}
          </div>
        )}
      </div>

      {/* Keep toolbar clean; action-based UpgradeSheet opens only on gated mutation */}
      {subscriptionState && subscriptionState.isExploring && (
        <div className="flex items-center justify-between text-xs bg-bg-surface px-4 py-2.5 rounded-[20px] text-text-secondary shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_6px_-2px_rgba(17,17,17,0.05)]">
          <span>Viewing sample client directory ({clientsCount}).</span>
          {onOpenSubscriptionModal && (
            <button
              type="button"
              onClick={onOpenSubscriptionModal}
              className="font-medium text-text-primary hover:underline cursor-pointer border-0 bg-transparent"
            >
              Start 7-day free trial &rarr;
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ClientsFilterToolbar;
