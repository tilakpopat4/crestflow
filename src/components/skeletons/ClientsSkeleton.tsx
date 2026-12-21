import React from 'react';
import { Skeleton } from './Skeleton';

/**
 * Clients skeleton matching ClientsTab toolbar and ClientCard 268px geometry.
 */
export const ClientsSkeleton: React.FC = () => {
  return (
    <div
      className="cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto space-y-6 w-full min-w-0"
      aria-label="Loading clients"
    >
      {/* Toolbar Bar matching ClientsFilterToolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Skeleton className="h-9 w-48 sm:w-64" rounded="full" />
          <Skeleton className="h-8 w-20" rounded="full" />
          <Skeleton className="h-8 w-24" rounded="full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24" rounded="full" />
          <Skeleton className="h-9 w-28" rounded="full" />
        </div>
      </div>

      {/* Clients Grid matching ClientsTab & ClientCard */}
      <div className="cf-tune-kpi-grid grid grid-cols-1 min-[960px]:grid-cols-2 xl:grid-cols-3 gap-5 md:gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-border-default/80 bg-bg-surface p-6 min-h-[268px] flex flex-col justify-between gap-5"
          >
            {/* Top row: Avatar + Name + Action icons */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Skeleton className="w-10 h-10 shrink-0" rounded="full" />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Skeleton className="h-7 w-7" rounded="full" />
                <Skeleton className="h-7 w-7" rounded="full" />
                <Skeleton className="h-7 w-7" rounded="full" />
              </div>
            </div>

            {/* 2x2 Metrics Surface */}
            <div className="rounded-lg border border-border-default/60 bg-bg-app/45 grid grid-cols-2 divide-x divide-y divide-border-default/50">
              {[1, 2, 3, 4].map((cell) => (
                <div key={cell} className="px-3.5 py-3 space-y-1.5">
                  <Skeleton className="h-2.5 w-16" />
                  <Skeleton className="h-3.5 w-14" />
                </div>
              ))}
            </div>

            {/* Footer action buttons */}
            <div className="flex items-center gap-2 pt-0.5">
              <Skeleton className="h-9 flex-1" rounded="lg" />
              <Skeleton className="h-9 w-9 shrink-0" rounded="lg" />
              <Skeleton className="h-9 w-16 shrink-0" rounded="lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
