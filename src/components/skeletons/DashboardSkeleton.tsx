import React, { useEffect, useState } from 'react';
import { Skeleton } from './Skeleton';
import { resolveEffectiveGeoScale, useLayoutTuner } from '../../lib/layoutTuner';

/**
 * Dashboard skeleton matching the exact scaled geometry of DashboardTab
 * (`cf-tune-*`, `cf-dash-kpi-card`, `cf-dash-bubble`, and scaled chart/lower heights).
 */
export const DashboardSkeleton: React.FC = () => {
  const [layoutTuner] = useLayoutTuner();
  const [viewportDims, setViewportDims] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const sync = () => setViewportDims({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', sync, { passive: true });
    return () => window.removeEventListener('resize', sync);
  }, []);

  const geoScale = resolveEffectiveGeoScale(layoutTuner, viewportDims.w, viewportDims.h);
  const scaledChartHeight = Math.round(layoutTuner.chartHeight * geoScale);
  const scaledLowerHeight = Math.round(layoutTuner.lowerPanelHeight * geoScale);

  return (
    <div
      className="cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto space-y-6 w-full min-w-0"
      aria-label="Loading dashboard"
    >
      {/* Row 1: 2x2 KPI Grid (Left) + Monthly Earnings Trend Chart (Right) */}
      <div className="cf-tune-row-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch !mt-0">
        <div className="lg:col-span-6 flex flex-col min-w-0">
          <div className="cf-tune-kpi-grid grid grid-cols-2 gap-3.5 sm:gap-4 flex-1">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="cf-dash-kpi-card flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1.5">
                    <Skeleton className="h-2.5 w-14" />
                    <Skeleton className="h-3.5 w-20" />
                  </div>
                  <Skeleton className="h-7 w-7 shrink-0" rounded="full" />
                </div>
                <Skeleton className="h-8 w-28" />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <Skeleton className="h-2.5 w-20" />
                  <Skeleton className="h-4 w-14" rounded="full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Earnings Trend Card */}
        <div className="lg:col-span-6 cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 flex flex-col justify-between space-y-3 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-32" />
              <div className="flex items-baseline gap-2.5">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3.5 w-24" />
              </div>
            </div>
            <Skeleton className="h-8 w-32" rounded="full" />
          </div>

          <div
            className="h-64 flex items-end justify-between gap-4 pt-4 px-3"
            style={{ height: `${scaledChartHeight}px` }}
          >
            {[24, 82, 44, 44, 44, 18].map((h, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <Skeleton
                  className="w-[min(44px,80%)] rounded-t-[8px] rounded-b-[2px]"
                  rounded="none"
                  style={{ height: `${h}%` }}
                />
                <Skeleton className="h-2.5 w-7" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Recent Invoices (Left) + Notes & Utils (Right) */}
      <div className="cf-tune-row-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch !mt-4">
        <div className="lg:col-span-6 cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 space-y-3 min-w-0 flex flex-col">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-5 w-32" />
            </div>
            <Skeleton className="h-8 w-24" rounded="full" />
          </div>
          <div
            className="space-y-2 overflow-hidden"
            style={{ maxHeight: `${scaledLowerHeight}px` }}
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3 p-2.5 rounded-[14px] bg-bg-app">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-7 w-7 shrink-0" rounded="lg" />
                  <div className="space-y-1">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-2.5 w-16" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3.5 w-14" />
                  <Skeleton className="h-7 w-7" rounded="full" />
                  <Skeleton className="h-7 w-7" rounded="full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 space-y-3 min-w-0 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-5 w-28" />
            </div>
            <Skeleton className="h-8 w-32" rounded="full" />
          </div>
          <div
            className="space-y-2.5 overflow-hidden"
            style={{ maxHeight: `${scaledLowerHeight}px` }}
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-3 rounded-[14px] bg-bg-app space-y-2">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-2.5 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Client Reviews Bubble */}
      <div className="cf-tune-row-3 !mt-4">
        <div className="cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="h-5 w-44" />
          </div>
          <Skeleton className="h-8 w-28" rounded="full" />
        </div>
      </div>
    </div>
  );
};
