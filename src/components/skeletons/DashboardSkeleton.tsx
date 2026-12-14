import React from 'react';
import { Skeleton } from './Skeleton';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div
      className="p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto space-y-6 w-full min-w-0"
      aria-label="Loading dashboard"
    >
      {/* Row 1: 2x2 KPI Grid (Left) + Monthly Earnings Trend Chart (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="p-5 sm:p-6 rounded-[24px] bg-bg-surface flex flex-col justify-between min-h-[170px] space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-8 w-8 shrink-0" rounded="full" />
              </div>
              <Skeleton className="h-9 w-32" />
              <div className="flex items-center justify-between gap-2 pt-1">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-5 w-16" rounded="full" />
              </div>
            </div>
          ))}
        </div>

        {/* Monthly Earnings Trend Card */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-[24px] bg-bg-surface flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-3 w-36" />
              <div className="flex items-baseline gap-2.5">
                <Skeleton className="h-6 w-36" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
            <Skeleton className="h-8 w-36" rounded="full" />
          </div>

          <div className="h-64 flex items-end justify-between gap-4 pt-6 px-3">
            {[20, 82, 42, 42, 42, 16].map((h, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2.5 h-full justify-end">
                <Skeleton className="w-[min(46px,80%)] rounded-t-[8px] rounded-b-[2px]" rounded="none" style={{ height: `${h}%` }} />
                <Skeleton className="h-2.5 w-7" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Recent Invoices (Left) + Notes & Utils (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-[24px] bg-bg-surface space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-36" />
            </div>
            <Skeleton className="h-8 w-24" rounded="full" />
          </div>
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3 p-3 rounded-[16px] bg-bg-app">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-8 w-8 shrink-0" rounded="lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-2.5 w-16" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="h-7 w-7" rounded="full" />
                  <Skeleton className="h-7 w-7" rounded="full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 p-5 sm:p-6 rounded-[24px] bg-bg-surface space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-32" />
            </div>
            <Skeleton className="h-8 w-44" rounded="full" />
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-3.5 rounded-[16px] bg-bg-app space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Client Reviews Card */}
      <div className="p-5 sm:p-6 rounded-[24px] bg-bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <Skeleton className="h-9 w-32" rounded="full" />
      </div>
    </div>
  );
};
