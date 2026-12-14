import React from 'react';
import { Skeleton } from './Skeleton';

export const BillingSkeleton: React.FC = () => {
  return (
    <div className="p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto space-y-6 w-full min-w-0" aria-label="Loading billing">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-28" rounded="full" />
      </div>

      {/* Active Membership Hero Card */}
      <div className="p-6 rounded-[24px] bg-bg-surface space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-6 w-16" rounded="full" />
            </div>
            <Skeleton className="h-4 w-52" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-32" rounded="full" />
            <Skeleton className="h-10 w-28" rounded="full" />
          </div>
        </div>

        <div className="border-t border-border-default/60 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-28" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-32" />
          </div>
        </div>
      </div>

      {/* Payment History Card */}
      <div className="p-6 rounded-[24px] bg-bg-surface space-y-4">
        <Skeleton className="h-5 w-36" />
        <div className="divide-y divide-border-default/50">
          {[1, 2, 3].map((i) => (
            <div key={i} className="py-3.5 flex items-center justify-between">
              <div className="space-y-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-6 w-14" rounded="full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
