import React from 'react';
import { AlertCircle } from 'lucide-react';

interface PublicProfileNotFoundProps {
  error: string | null;
}

export const PublicProfileNotFound: React.FC<PublicProfileNotFoundProps> = ({ error }) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bg-surface p-4 text-center text-text-primary transition-colors duration-150">
      <div className="w-16 h-16 bg-bg-surface text-accent-critical-critical border border-input-border-error rounded-full flex items-center justify-center mb-4">
        <AlertCircle className="w-8 h-8" />
      </div>
      <h1 className="text-xl font-bold text-text-primary mb-2">Profile Not Found</h1>
      <p className="text-text-secondary text-sm max-w-md">{error}</p>
      <a
        href="/"
        className="mt-5 inline-flex items-center justify-center px-4 py-2 bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary rounded-lg text-xs font-semibold transition-colors cursor-pointer no-underline"
      >
        Return to CrestFlow
      </a>
    </div>
  );
};

export default PublicProfileNotFound;
