import React from 'react';
import { Award } from 'lucide-react';

interface DashboardMilestoneBannerProps {
  journey: {
    workedDays: number;
    formattedDuration: string;
    startDateFormatted: string;
    currentAnniversary?: {
      title: string;
      description: string;
    };
    nextMilestone?: {
      badge: string;
    };
  };
}

export const DashboardMilestoneBanner: React.FC<DashboardMilestoneBannerProps> = ({ journey }) => {
  return (
    <div className="bg-bg-surface border border-border-default text-text-primary p-4 sm:p-5 rounded-lg flex items-center justify-between gap-4 relative">
      <div className="flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-lg bg-bg-surface-raised border border-border-default flex items-center justify-center shrink-0 text-text-secondary">
          <Award size={20} strokeWidth={1.5} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider bg-bg-surface-raised text-text-secondary px-2 py-0.5 rounded-full">
              Freelancing Journey
            </span>
            <span className="text-xs text-text-secondary tabular-figures">
              {journey.workedDays} days worked ({journey.formattedDuration})
            </span>
          </div>
          {journey.currentAnniversary ? (
            <>
              <h3 className="text-base font-bold mt-0.5 text-text-primary">{journey.currentAnniversary.title}!</h3>
              <p className="text-xs text-text-secondary max-w-xl">{journey.currentAnniversary.description}</p>
            </>
          ) : (
            <p className="text-xs text-text-secondary mt-0.5">
              Started on {journey.startDateFormatted}. Next milestone: {journey.nextMilestone?.badge || 'Career growth'}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardMilestoneBanner;
