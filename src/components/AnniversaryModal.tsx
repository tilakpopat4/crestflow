import React from 'react';
import { X, Trophy, Award, Calendar, ArrowRight } from 'lucide-react';
import { AnniversaryMilestone, WorkJourneyStats } from '../lib/anniversary';
import MilestoneCelebrationParticles from './MilestoneCelebrationParticles';

interface AnniversaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  milestone: AnniversaryMilestone | null;
  stats: WorkJourneyStats | null;
  freelancerName?: string;
}

export default function AnniversaryModal({
  isOpen,
  onClose,
  milestone,
  stats,
  freelancerName
}: AnniversaryModalProps) {
  if (!isOpen || !milestone || !stats) return null;

  const isExactToday = milestone.diffDays === 0;

  return (
    <div
      id="anniversary-modal-overlay"
      onClick={onClose}
      className="fixed inset-0 bg-bg-app z-50 flex items-center justify-center p-4 cursor-pointer select-none overflow-hidden"
    >
      {/* Background festive celebration crackers animation */}
      <MilestoneCelebrationParticles />

      <div
        id="anniversary-modal-card"
        onClick={(e) => e.stopPropagation()}
        className="bg-bg-surface-raised border border-border-default text-text-primary rounded-xl max-w-md w-full overflow-hidden cursor-default relative z-10"
      >
        {/* Top header banner */}
        <div className="relative bg-bg-surface p-6 text-text-primary text-center border-b border-border-default">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 text-pill-inactive-fg hover:text-pill-hover-fg bg-btn-secondary-bg hover:bg-btn-secondary-hover border border-btn-secondary-border p-1.5 rounded-lg transition-colors duration-150 cursor-pointer"
            title="Close"
          >
            <X size={16} strokeWidth={1.5} />
          </button>

          {/* Milestone Badge Icon */}
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-bg-surface-raised border border-border-default text-text-primary mb-3">
            <Trophy size={28} strokeWidth={1.5} className="text-text-primary" />
          </div>

          <div>
            <div className="inline-block px-3 py-1 rounded-full bg-bg-surface-raised border border-border-default text-text-secondary text-xs font-bold uppercase tracking-wider mb-2">
              {isExactToday ? 'Milestone Reached Today' : 'Recent Career Milestone'}
            </div>
          </div>

          <h2 className="text-xl font-bold tracking-tight text-text-primary">
            {milestone.title}
          </h2>

          <p className="text-text-secondary text-xs mt-1.5 max-w-xs mx-auto leading-relaxed">
            {milestone.description}
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 bg-bg-surface-raised">
          {freelancerName && (
            <p className="text-center text-xs text-text-secondary">
              Honoring <strong className="text-text-primary">{freelancerName}</strong> for dedicated client craftsmanship
            </p>
          )}

          {/* Stats Box */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-bg-surface border border-border-default rounded-lg p-3.5 text-center">
              <span className="text-xs uppercase font-bold tracking-wider text-text-secondary block mb-0.5">
                Days Freelancing
              </span>
              <span className="text-2xl font-bold text-text-primary tabular-figures">
                {stats.workedDays}
              </span>
              <span className="text-xs text-text-secondary block mt-0.5 font-medium">
                {stats.formattedDuration}
              </span>
            </div>

            <div className="bg-bg-surface border border-border-default rounded-lg p-3.5 text-center">
              <span className="text-xs uppercase font-bold tracking-wider text-text-secondary block mb-0.5">
                Started Working
              </span>
              <span className="text-sm font-bold text-text-primary mt-1 block">
                {stats.startDateFormatted}
              </span>
              <span className="text-xs text-text-secondary block mt-0.5 font-medium">
                {milestone.badge} Milestone
              </span>
            </div>
          </div>

          {/* Next milestone preview */}
          {stats.nextMilestone && (
            <div className="bg-bg-surface rounded-lg p-3 border border-border-default flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Award size={15} strokeWidth={1.5} className="text-text-secondary shrink-0" />
                <span className="text-text-secondary">
                  Next target: <strong className="text-text-primary">{stats.nextMilestone.title}</strong>
                </span>
              </div>
              <span className="text-xs font-medium text-text-secondary tabular-figures">
                in {Math.abs(stats.nextMilestone.diffDays)} days
              </span>
            </div>
          )}

          {/* Action button */}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-sm font-semibold rounded-lg border-0 transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Continue</span>
            <ArrowRight size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
