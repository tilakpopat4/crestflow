import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface UtilsPageProps {
  onBackToDashboard: () => void;
}

/**
 * Blank Utils page placeholder; utilities will be added here in a future phase.
 */
export default function UtilsPage({ onBackToDashboard }: UtilsPageProps) {
  return (
    <div className="p-4 md:p-8 pt-1 md:pt-2 pb-24 max-w-[1440px] mx-auto w-full min-h-[70vh] flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="cf-dash-allo-sub text-[11px] uppercase tracking-[0.12em] opacity-60 block">
            Workspace
          </span>
          <h1 className="cf-dash-allo-heading text-2xl sm:text-3xl text-text-primary">
            Utils
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="cf-dash-allo-inside inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-bg-surface text-text-primary text-xs font-medium shadow-sm hover:opacity-85 transition-opacity cursor-pointer border-0"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </button>
      </div>

      <div className="cf-dash-bubble flex-1 min-h-[360px] flex items-center justify-center p-8">
        <p className="cf-dash-allo-inside text-sm text-text-secondary">
          Utils workspace ready.
        </p>
      </div>
    </div>
  );
}
