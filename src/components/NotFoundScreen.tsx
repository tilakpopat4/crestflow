import React from 'react';
import { RetroTvNotFound } from './admin/RetroTvNotFound';

interface NotFoundScreenProps {
  onBack?: () => void;
}

/**
 * NotFoundScreen renders the vintage animated TV 404 screen
 * whenever someone accesses an unknown route outside established sitemaps.
 */
export const NotFoundScreen: React.FC<NotFoundScreenProps> = ({ onBack }) => {
  const handleReturn = onBack ?? (() => { window.location.href = '/'; });

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-bg-app text-text-primary p-4 overflow-x-hidden transition-colors duration-150">
      <RetroTvNotFound
        screenText="NOT FOUND"
        title="Page Not Found"
        description="The page you requested does not exist or has been moved."
        actionLabel="Return to Workspace"
        onAction={handleReturn}
      />
    </div>
  );
};

export default NotFoundScreen;
