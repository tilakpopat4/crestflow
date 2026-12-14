import React from 'react';
import { Search } from 'lucide-react';
import { SubscriptionState } from '../../hooks/useSubscription';
import '../dashboard/dashboard-hero-kpi.css';

interface ClientsFilterToolbarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterType: 'all' | 'due' | 'uptodate' | 'closed';
  setFilterType: (filter: 'all' | 'due' | 'uptodate' | 'closed') => void;
  subscriptionState?: SubscriptionState;
  clientsCount: number;
  onOpenSubscriptionModal?: () => void;
}

export const ClientsFilterToolbar: React.FC<ClientsFilterToolbarProps> = ({
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  subscriptionState,
  clientsCount,
  onOpenSubscriptionModal,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" size={14} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clients by name, sub-client, or email..."
            className="cf-dash-action-pill w-full h-9 rounded-full border-0 pl-9 pr-4 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none"
          />
        </div>

        {/* Filter Segmented Control */}
        <div className="cf-dash-seg-group inline-flex items-center text-xs font-medium shrink-0 self-start sm:self-auto gap-0.5">
          <button
            type="button"
            aria-pressed={filterType === 'all'}
            onClick={() => setFilterType('all')}
            className={`cf-dash-seg-pill px-3 py-1.5 cursor-pointer ${
              filterType === 'all' ? 'cf-dash-seg-pill-now font-semibold' : ''
            }`}
          >
            All Clients
          </button>
          <button
            type="button"
            aria-pressed={filterType === 'due'}
            onClick={() => setFilterType('due')}
            className={`cf-dash-seg-pill px-3 py-1.5 cursor-pointer ${
              filterType === 'due' ? 'cf-dash-seg-pill-now font-semibold' : ''
            }`}
          >
            Payment Due
          </button>
          <button
            type="button"
            aria-pressed={filterType === 'uptodate'}
            onClick={() => setFilterType('uptodate')}
            className={`cf-dash-seg-pill px-3 py-1.5 cursor-pointer ${
              filterType === 'uptodate' ? 'cf-dash-seg-pill-now font-semibold' : ''
            }`}
          >
            Up to Date
          </button>
          <button
            type="button"
            aria-pressed={filterType === 'closed'}
            onClick={() => setFilterType('closed')}
            className={`cf-dash-seg-pill px-3 py-1.5 cursor-pointer ${
              filterType === 'closed' ? 'cf-dash-seg-pill-now font-semibold' : ''
            }`}
          >
            Closed
          </button>
        </div>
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
