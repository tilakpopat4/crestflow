import React from 'react';
import { Skeleton } from './Skeleton';

/**
 * Invoices skeleton matching InvoicesTab scaled spacing, 4-card KPI strip, and table.
 */
export const InvoicesSkeleton: React.FC = () => {
  return (
    <div
      className="cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto space-y-5 w-full min-w-0"
      aria-label="Loading invoices"
    >
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Skeleton className="h-9 w-44 sm:w-56" rounded="full" />
          <Skeleton className="h-8 w-20" rounded="full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-32" rounded="full" />
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="cf-tune-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="cf-dash-kpi-card flex flex-col justify-between space-y-2.5">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-2.5 w-14" />
          </div>
        ))}
      </div>

      {/* Invoices Table Container */}
      <div className="cf-dash-bubble overflow-hidden">
        <div className="grid grid-cols-12 gap-3 px-5 py-3.5 border-b border-border-default/60">
          <div className="col-span-3">
            <Skeleton className="h-2.5 w-20" />
          </div>
          <div className="col-span-4">
            <Skeleton className="h-2.5 w-28" />
          </div>
          <div className="col-span-2">
            <Skeleton className="h-2.5 w-14" />
          </div>
          <div className="col-span-1">
            <Skeleton className="h-2.5 w-10" />
          </div>
          <div className="col-span-2 flex justify-end">
            <Skeleton className="h-2.5 w-14" />
          </div>
        </div>

        <div className="divide-y divide-border-default/50">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="grid grid-cols-12 gap-3 px-5 py-3.5 items-center">
              <div className="col-span-3 space-y-1.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-2.5 w-18" />
              </div>
              <div className="col-span-4 space-y-1.5">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-2.5 w-24" />
              </div>
              <div className="col-span-2 space-y-1">
                <Skeleton className="h-3.5 w-18" />
                <Skeleton className="h-2.5 w-12" />
              </div>
              <div className="col-span-1">
                <Skeleton className="h-5 w-12" rounded="full" />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-2">
                <Skeleton className="h-7 w-7" rounded="full" />
                <Skeleton className="h-7 w-7" rounded="full" />
                <Skeleton className="h-7 w-7" rounded="full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
