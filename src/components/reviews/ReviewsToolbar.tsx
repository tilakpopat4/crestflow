import React from 'react';
import { Coffee, Search, X } from 'lucide-react';
import { Card } from '../ui/Card';

interface ReviewsToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  ratingFilter: number | 'all';
  onRatingFilterChange: (rating: number | 'all') => void;
}

/**
 * ReviewsToolbar Component
 * Filter and search controls for client reviews.
 */
export const ReviewsToolbar: React.FC<ReviewsToolbarProps> = ({
  searchQuery,
  onSearchChange,
  ratingFilter,
  onRatingFilterChange,
}) => {
  return (
    <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-bg-surface-raised border-0">
      <div className="relative flex-1 max-w-lg">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search reviews..."
          className="w-full border border-border-default rounded-lg pl-9 pr-8 py-2 text-xs sm:text-sm bg-bg-surface text-text-primary placeholder:text-text-secondary outline-none transition-colors focus:border-border-default"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary p-0.5 border-0 bg-transparent cursor-pointer"
            title="Clear"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none w-full md:w-auto shrink-0">
        <button
          type="button"
          onClick={() => onRatingFilterChange('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border-0 ${
            ratingFilter === 'all'
              ? 'bg-pill-active-bg text-pill-active-fg'
              : 'bg-bg-surface text-pill-inactive-fg hover:bg-pill-hover-bg hover:text-pill-hover-fg'
          }`}
        >
          All
        </button>
        {[5, 4, 3, 2, 1].map((r) => (
          <button
            type="button"
            key={r}
            onClick={() => onRatingFilterChange(r)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border-0 ${
              ratingFilter === r
                ? 'bg-pill-active-bg text-pill-active-fg'
                : 'bg-bg-surface text-pill-inactive-fg hover:bg-pill-hover-bg hover:text-pill-hover-fg'
            }`}
          >
            <span className="font-mono tabular-nums">{r}</span>
            <Coffee size={12} strokeWidth={1.9} className="shrink-0" />
          </button>
        ))}
      </div>
    </Card>
  );
};
