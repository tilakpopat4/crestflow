import React from 'react';
import { Search, X, ArrowUpDown, Archive, UploadCloud, Plus, Lock } from 'lucide-react';
import '../dashboard/dashboard-hero-kpi.css';

interface WorkLogToolbarProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  sortOrder: 'asc' | 'desc';
  setSortOrder: React.Dispatch<React.SetStateAction<'asc' | 'desc'>>;
  closedCount: number;
  showClosed: boolean;
  setShowClosed: React.Dispatch<React.SetStateAction<boolean>>;
  isFormOpen: boolean;
  canWrite?: boolean;
  isExploring?: boolean;
  onOpenDrive: () => void;
  onOpenForm: () => void;
}

/**
 * Top command bar and filter toolbar for Work Log view.
 */
export function WorkLogToolbar({
  searchQuery,
  setSearchQuery,
  sortOrder,
  setSortOrder,
  closedCount,
  showClosed,
  setShowClosed,
  isFormOpen,
  canWrite = true,
  isExploring = false,
  onOpenDrive,
  onOpenForm,
}: WorkLogToolbarProps) {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div className="flex items-center gap-2.5 flex-wrap">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary tracking-tight">Work Log</h2>
          <p className="text-text-secondary mt-1 text-sm">Client deliverables.</p>
        </div>
        {isExploring && (
          <span className="text-xs font-medium text-text-primary bg-bg-surface-raised px-[11px] py-[5px] rounded-full">
            Sample data
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
        <div className="relative flex-1 min-w-[160px] w-full sm:w-auto">
          <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            className="cf-dash-action-pill w-full h-9 text-xs pl-9 pr-8 rounded-full border-0 text-text-primary placeholder:text-text-secondary outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer bg-transparent border-0 p-0"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            className="cf-dash-action-pill h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            title="Toggle sort order"
          >
            <ArrowUpDown size={13} />
            <span>{sortOrder === 'asc' ? 'Oldest' : 'Newest'}</span>
          </button>

          {closedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowClosed((prev) => !prev)}
              className="cf-dash-action-pill h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
              title={showClosed ? 'Hide closed clients' : 'Show closed clients'}
            >
              <Archive size={13} />
              <span>{showClosed ? 'Hide Closed' : `Closed (${closedCount})`}</span>
            </button>
          )}

          {!isFormOpen && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onOpenDrive}
                className="cf-dash-action-pill h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer flex-1 sm:flex-initial"
                title="Upload video to Drive"
              >
                {!canWrite ? <Lock size={12} /> : <UploadCloud size={13} />}
                <span>Drive Upload</span>
              </button>

              <button
                type="button"
                onClick={onOpenForm}
                className="cf-dash-action-pill-primary h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer flex-1 sm:flex-initial"
              >
                {!canWrite ? <Lock size={12} /> : <Plus size={13} />}
                <span>Log Work</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default WorkLogToolbar;
