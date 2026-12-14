import React from 'react';
import { Skeleton } from './Skeleton';
import { DashboardSkeleton } from './DashboardSkeleton';

/**
 * Full Workspace Shell Skeleton aligned with the floating header, main content, and bottom dock UI.
 */
export const WorkspaceShellSkeleton: React.FC = () => {
  return (
    <div className="flex flex-col h-[100dvh] max-h-[100dvh] w-full bg-bg-app overflow-hidden select-none relative">
      {/* Floating Header Skeleton pinned above scroll viewport */}
      <header className="pointer-events-none sticky top-0 z-30 bg-transparent shrink-0 pt-[max(env(safe-area-inset-top),1.25rem)] sm:pt-[max(env(safe-area-inset-top),1.5rem)] pb-4 sm:pb-5">
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-8 flex items-center justify-between gap-3">
          <Skeleton className="h-12 sm:h-[3.25rem] w-40 sm:w-44" rounded="full" />
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-11 w-11" rounded="full" />
            <Skeleton className="h-11 w-24 hidden sm:block" rounded="full" />
            <Skeleton className="h-11 w-11" rounded="full" />
            <Skeleton className="h-11 w-28 sm:w-32" rounded="full" />
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto overflow-x-hidden relative bg-bg-app">
        <DashboardSkeleton />
      </main>

      {/* Centered Floating Bottom Dock Skeleton */}
      <nav
        aria-label="Loading navigation"
        className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex max-w-[calc(100vw-1rem)] justify-center pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-full bg-bg-surface shadow-[0_14px_34px_-10px_rgba(17,17,17,0.14)]">
          <Skeleton className="h-9 w-24" rounded="full" />
          <Skeleton className="h-9 w-20 hidden sm:block" rounded="full" />
          <Skeleton className="h-9 w-24 hidden sm:block" rounded="full" />
          <Skeleton className="h-9 w-20 hidden md:block" rounded="full" />
          <Skeleton className="h-9 w-20 hidden md:block" rounded="full" />
          <Skeleton className="h-9 w-20 hidden lg:block" rounded="full" />
          <Skeleton className="h-8 w-8" rounded="full" />
        </div>
      </nav>
    </div>
  );
};
