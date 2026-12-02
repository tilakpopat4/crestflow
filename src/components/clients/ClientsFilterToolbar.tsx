import React from 'react';
import { Search } from 'lucide-react';
import { SubscriptionState } from '../../hooks/useSubscription';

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
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" size={15} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clients by name, sub-client, or email..."
            className="w-full bg-bg-surface-raised border border-border-default rounded-lg pl-9 pr-3.5 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-border-default transition-colors"
          />
        </div>

        {/* Filter Segmented Control */}
        <div className="inline-flex rounded-lg bg-bg-surface p-[3px] text-xs font-medium shrink-0 self-start sm:self-auto gap-0.5">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer border-0 ${
              filterType === 'all'
                ? 'bg-bg-surface-raised text-text-primary font-semibold'
                : 'bg-transparent text-text-secondary hover:text-pill-hover-fg hover:bg-pill-hover-bg'
            }`}
          >
            All Clients
          </button>
          <button
            type="button"
            onClick={() => setFilterType('due')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer border-0 ${
              filterType === 'due'
                ? 'bg-bg-surface-raised text-text-primary font-semibold'
                : 'bg-transparent text-text-secondary hover:text-pill-hover-fg hover:bg-pill-hover-bg'
            }`}
          >
            Payment Due
          </button>
          <button
            type="button"
            onClick={() => setFilterType('uptodate')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer border-0 ${
              filterType === 'uptodate'
                ? 'bg-bg-surface-raised text-text-primary font-semibold'
                : 'bg-transparent text-text-secondary hover:text-pill-hover-fg hover:bg-pill-hover-bg'
            }`}
          >
            Up to Date
          </button>
          <button
            type="button"
            onClick={() => setFilterType('closed')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer border-0 ${
              filterType === 'closed'
                ? 'bg-bg-surface-raised text-text-primary font-semibold'
                : 'bg-transparent text-text-secondary hover:text-pill-hover-fg hover:bg-pill-hover-bg'
            }`}
          >
            Closed
          </button>
        </div>
      </div>

      {/* Keep toolbar clean; action-based UpgradeSheet opens only on gated mutation */}
      {subscriptionState && subscriptionState.isExploring && (
        <div className="flex items-center justify-between text-xs bg-bg-surface border border-border-default px-3.5 py-2 rounded-lg text-text-secondary">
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
