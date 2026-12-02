import React from 'react';
import { Skeleton } from './Skeleton';

export const PortfolioEditorSkeleton: React.FC = () => {
  return (
    <div className="space-y-6" aria-label="Loading portfolio editor" aria-busy="true">
      {/* Completeness & Share Bar */}
      <div className="p-5 rounded-xl bg-bg-surface border border-border-default space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28" rounded="lg" />
            <Skeleton className="h-9 w-28" rounded="lg" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((step) => (
            <Skeleton key={step} className="h-2 flex-1" rounded="full" />
          ))}
        </div>
      </div>

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 rounded-xl bg-bg-surface border border-border-default space-y-4">
            <Skeleton className="h-5 w-36" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Skeleton className="h-10 w-full" rounded="lg" />
              <Skeleton className="h-10 w-full" rounded="lg" />
            </div>
            <Skeleton className="h-20 w-full" rounded="lg" />
          </div>

          <div className="p-5 rounded-xl bg-bg-surface border border-border-default space-y-3">
            <Skeleton className="h-5 w-40" />
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between gap-3 py-2.5 border-b border-border-default last:border-0">
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="h-7 w-12" />
                  <Skeleton className="h-7 w-14" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-bg-surface border border-border-default space-y-4 h-fit">
          <Skeleton className="h-5 w-32" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-20 w-full" rounded="lg" />
            <Skeleton className="h-20 w-full" rounded="lg" />
          </div>
          <Skeleton className="h-32 w-full" rounded="lg" />
        </div>
      </div>
    </div>
  );
};
