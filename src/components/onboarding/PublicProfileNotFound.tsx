import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { RetroTvNotFound } from '../admin/RetroTvNotFound';

interface PublicProfileNotFoundProps {
  error: string | null;
}

/**
 * PublicProfileNotFound renders the Retro TV 404 illustration when a public portfolio
 * handle does not exist or is not currently published.
 */
export const PublicProfileNotFound: React.FC<PublicProfileNotFoundProps> = ({ error }) => {
  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-bg-app text-text-primary px-4 py-8 text-center select-none overflow-x-hidden transition-colors duration-150">
      <RetroTvNotFound />
      <div className="-mt-4 flex flex-col items-center space-y-4 max-w-md relative z-10">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">Profile Not Found</h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            {error || 'This freelancer portfolio does not exist or is currently unpublished.'}
          </p>
        </div>
        <a
          href="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover text-sm font-semibold transition-colors duration-150 cursor-pointer no-underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Return to CrestFlow</span>
        </a>
      </div>
    </main>
  );
};

export default PublicProfileNotFound;
