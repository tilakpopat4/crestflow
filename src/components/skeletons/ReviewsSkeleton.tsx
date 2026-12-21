import React from 'react';
import { Skeleton } from './Skeleton';

/**
 * Reviews skeleton matching ReviewsTab scaled spacing and cards.
 */
export const ReviewsSkeleton: React.FC = () => {
  return (
    <div
      className="cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto space-y-5 w-full min-w-0"
      aria-label="Loading reviews"
    >
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3.5 w-56" />
        </div>
        <Skeleton className="h-9 w-36" rounded="full" />
      </div>

      {/* Summary Stats Row */}
      <div className="cf-tune-kpi-grid grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="cf-dash-kpi-card flex flex-col justify-between space-y-2">
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-2.5 w-28" />
          </div>
        ))}
      </div>

      {/* Reviews Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9" rounded="full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-2.5 w-20" />
                </div>
              </div>
              <Skeleton className="h-3.5 w-18" />
            </div>
            <div className="space-y-1.5 pt-0.5">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
            </div>
            <div className="flex items-center justify-between pt-1">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-6 w-14" rounded="full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
