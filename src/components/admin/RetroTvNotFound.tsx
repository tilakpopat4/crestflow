import React from 'react';
import { MonitorOff, ArrowLeft } from 'lucide-react';

/**
 * RetroTvNotFound renders a clean enterprise 404 Not Found card using the 8-color palette.
 */
export const RetroTvNotFound: React.FC = () => {
  return (
    <div className="max-w-md w-full bg-bg-surface-raised border border-border-default rounded-xl p-8 text-center space-y-5">
      <div className="w-14 h-14 mx-auto rounded-xl bg-bg-surface border border-border-default flex items-center justify-center text-text-primary">
        <MonitorOff size={28} strokeWidth={1.5} />
      </div>

      <div className="space-y-1.5">
        <p className="text-3xl font-bold tracking-tight text-text-primary tabular-figures">404</p>
        <h1 className="text-lg font-semibold text-text-primary">Page Not Found</h1>
        <p className="text-sm text-text-secondary leading-relaxed">
          The route you requested does not exist or has been moved.
        </p>
      </div>

      <div className="pt-2">
        <span className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-btn-primary-bg text-btn-primary-fg text-sm font-semibold">
          <ArrowLeft size={16} strokeWidth={1.5} />
          Return to Workspace
        </span>
      </div>
    </div>
  );
};

export default RetroTvNotFound;
