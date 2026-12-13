import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { RetroTvNotFound } from './admin/RetroTvNotFound';

interface NotFoundScreenProps {
  onBack?: () => void;
}

/**
 * NotFoundScreen renders the vintage animated TV 404 screen
 * whenever someone accesses an unknown route outside our established sitemaps.
 */
export const NotFoundScreen: React.FC<NotFoundScreenProps> = ({ onBack }) => {
  const handleReturn = () => {
    if (onBack) {
      onBack();
      return;
    }
    window.location.assign('/');
  };

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-bg-app text-text-primary px-4 py-8 select-none overflow-x-hidden transition-colors duration-150">
      <RetroTvNotFound />
      <div className="-mt-4 flex flex-col items-center text-center space-y-4 max-w-md relative z-10">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">Page Not Found</h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            The page you requested does not exist or has been moved.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReturn}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover text-sm font-semibold transition-colors duration-150 cursor-pointer border-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Return to Workspace</span>
        </button>
      </div>
    </main>
  );
};

export default NotFoundScreen;
