import React from 'react';
import { Skeleton } from './Skeleton';

export const PublicProfileSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-app text-text-primary" aria-label="Loading profile" aria-busy="true">
      {/* Editorial Hero Skeleton */}
      <section className="min-h-[100svh] flex flex-col justify-between px-4 sm:px-8 py-8 sm:py-12">
        <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center py-6 space-y-6">
          <div className="space-y-3">
            <Skeleton className="h-6 w-40" rounded="full" />
            <Skeleton className="h-14 sm:h-20 w-64 sm:w-96" rounded="lg" />
            <Skeleton className="h-5 sm:h-6 w-44" />
          </div>

          <Skeleton className="h-6 sm:h-7 w-full max-w-xl" />
          <div className="space-y-2 max-w-2xl">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>

          <div className="flex flex-wrap gap-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-24" />
          </div>

          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-36" rounded="full" />
            <Skeleton className="h-8 w-44" rounded="full" />
            <Skeleton className="h-8 w-32" rounded="full" />
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <Skeleton className="h-10 w-36" rounded="full" />
            <Skeleton className="h-10 w-32" rounded="full" />
          </div>
        </div>
      </section>

      {/* Selected Work Bento Skeleton */}
      <section className="py-14 sm:py-20 px-4 sm:px-8 border-t border-border-default">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-8 w-44" />
              <Skeleton className="h-4 w-64" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-7 w-24" rounded="full" />
              <Skeleton className="h-7 w-28" rounded="full" />
              <Skeleton className="h-7 w-24" rounded="full" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-5 items-stretch">
            <div className="sm:col-span-3 flex flex-col gap-5">
              <Skeleton className="w-full aspect-video rounded-xl" rounded="none" />
              <Skeleton className="w-full aspect-video rounded-xl" rounded="none" />
            </div>
            <div className="sm:col-span-2 flex">
              <Skeleton className="w-full aspect-[9/16] sm:aspect-auto sm:h-full rounded-xl" rounded="none" />
            </div>
          </div>
        </div>
      </section>

      {/* Inquiry Form Skeleton */}
      <section className="py-16 px-4 sm:px-8 border-t border-border-default">
        <div className="max-w-2xl mx-auto rounded-2xl border border-border-default bg-bg-surface p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-56" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-11 w-full" rounded="lg" />
            <Skeleton className="h-11 w-full" rounded="lg" />
            <Skeleton className="h-11 w-full" rounded="lg" />
            <Skeleton className="h-11 w-full" rounded="lg" />
          </div>
          <Skeleton className="h-24 w-full" rounded="lg" />
          <Skeleton className="h-11 w-full" rounded="lg" />
        </div>
      </section>
    </div>
  );
};
