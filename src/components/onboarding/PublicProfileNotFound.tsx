import React from 'react';
import { RetroTvNotFound } from '../admin/RetroTvNotFound';

interface PublicProfileNotFoundProps {
  error: string | null;
}

/**
 * Renders the animated retro TV 404 display when a public creator portfolio handle does not exist.
 */
export const PublicProfileNotFound: React.FC<PublicProfileNotFoundProps> = ({ error }) => {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-bg-app text-text-primary p-4 overflow-x-hidden transition-colors duration-150">
      <RetroTvNotFound
        screenText="404 ERROR"
        title="404 Error — Portfolio Not Found"
        description={error || 'This creator portfolio is unavailable, unpublished, or the owner plan has expired.'}
        actionLabel="Return to CrestFlow"
        actionHref="/"
      />
    </div>
  );
};

export default PublicProfileNotFound;
