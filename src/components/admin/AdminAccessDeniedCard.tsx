import React from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { User } from 'firebase/auth';
import { RetroTvNotFound } from './RetroTvNotFound';

interface AdminAccessDeniedCardProps {
  user?: User | null;
  onSwitchAccount?: () => void;
  onBack?: () => void;
}

/**
 * AdminAccessDeniedCard renders the retro animated TV 404 display
 * whenever an unauthorized email attempts to enter the Admin Command Center.
 */
export default function AdminAccessDeniedCard({
  onSwitchAccount,
  onBack,
}: AdminAccessDeniedCardProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    window.location.assign('/');
  };

  return (
    <main className="w-full flex-1 min-h-screen flex flex-col items-center justify-center bg-bg-app text-text-primary px-4 py-8 select-none overflow-x-hidden transition-colors duration-150">
      <RetroTvNotFound />
      <div className="-mt-4 flex flex-col items-center text-center space-y-4 max-w-md relative z-10">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">Page Not Found</h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            This account does not have access to this page.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover text-sm font-semibold transition-colors duration-150 cursor-pointer border-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Return to CrestFlow</span>
          </button>
          {onSwitchAccount && (
            <button
              type="button"
              onClick={onSwitchAccount}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-btn-secondary-bg text-btn-secondary-fg border border-btn-secondary-border hover:bg-btn-secondary-hover text-sm font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            >
              <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Switch Account</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
