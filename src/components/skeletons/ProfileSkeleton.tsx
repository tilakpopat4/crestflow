import React from 'react';
import { Skeleton } from './Skeleton';

/**
 * Profile skeleton matching ProfileTab sidebar + single main settings column.
 */
export const ProfileSkeleton: React.FC = () => {
  return (
    <div
      className="cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto w-full min-w-0"
      aria-label="Loading profile"
    >
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Settings Sidebar */}
        <div className="lg:w-56 shrink-0 space-y-3">
          <Skeleton className="h-3 w-16 ml-2" />
          <div className="flex flex-wrap lg:flex-col gap-1.5">
            <Skeleton className="h-9 w-32 lg:w-full" rounded="lg" />
            <Skeleton className="h-9 w-36 lg:w-full" rounded="lg" />
            <Skeleton className="h-9 w-28 lg:w-full" rounded="lg" />
          </div>
        </div>

        {/* Main Settings Panel */}
        <div className="flex-1 min-w-0 space-y-5">
          <div className="cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-14 w-14 shrink-0" rounded="full" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
            <Skeleton className="h-9 w-28" rounded="full" />
          </div>

          <div className="cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 space-y-4">
            <Skeleton className="h-4 w-36" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((field) => (
                <div key={field} className="space-y-1.5">
                  <Skeleton className="h-2.5 w-20" />
                  <Skeleton className="h-9 w-full" rounded="lg" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
