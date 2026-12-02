import React from 'react';
import { Award, Calendar } from 'lucide-react';
import { WorkJourneyStats } from '../../lib/anniversary';

interface JourneyStatusPopoverProps {
  journey: WorkJourneyStats | null;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onEditProfile?: () => void;
  onOpenAnniversaryModal?: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Displays worked-days streak button and career milestone popover in GlobalHeader.
 */
export default function JourneyStatusPopover({
  journey,
  isOpen,
  onToggle,
  onClose,
  onEditProfile,
  onOpenAnniversaryModal,
  menuRef,
}: JourneyStatusPopoverProps) {
  return (
    <div className="relative shrink-0" ref={menuRef}>
      {journey ? (
        <>
          <button
            type="button"
            onClick={onToggle}
            className="py-1.5 px-2 md:py-2 text-xs font-medium text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg rounded-lg transition-colors duration-150 cursor-pointer flex items-center gap-1.5 border-0 bg-transparent"
            title={`Started: ${journey.startDateFormatted} (${journey.workedDays} days freelancing).`}
          >
            <Calendar size={14} strokeWidth={1.5} className="text-text-secondary" />
            <span className="font-medium text-text-primary tabular-figures">{journey.workedDays}</span>
            <span className="hidden sm:inline text-text-secondary">days worked</span>
            <span className="sm:hidden text-text-secondary">d</span>
          </button>

          {isOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 md:w-80 max-w-[calc(100vw-1.5rem)] bg-bg-surface-raised text-text-primary rounded-lg border border-border-default p-4 z-50">
              <div className="flex items-center justify-between pb-3 border-b border-border-default">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-bg-surface border border-border-default text-text-primary flex items-center justify-center">
                    <Award size={15} strokeWidth={1.5} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">Freelancing Journey</h4>
                    <p className="text-xs text-text-secondary">Since {journey.startDateFormatted}</p>
                  </div>
                </div>
                {onEditProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditProfile();
                    }}
                    className="text-xs font-semibold text-text-secondary hover:text-text-primary hover:underline cursor-pointer bg-transparent border-0"
                  >
                    Edit Date
                  </button>
                )}
              </div>

              <div className="py-3 space-y-2.5">
                <div className="bg-bg-surface rounded-lg p-3 border border-border-default flex items-center justify-between">
                  <div>
                    <span className="text-xs uppercase font-bold tracking-wider text-text-secondary block">
                      Total Worked
                    </span>
                    <span className="text-lg font-bold text-text-primary tabular-figures">
                      {journey.workedDays} <span className="text-xs font-normal text-text-secondary">days</span>
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs uppercase font-bold tracking-wider text-text-secondary block">
                      Duration
                    </span>
                    <span className="text-xs font-semibold text-text-primary">{journey.formattedDuration}</span>
                  </div>
                </div>

                {journey.currentAnniversary && (
                  <div className="bg-bg-surface border border-border-default rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Award size={14} strokeWidth={1.5} className="text-text-primary shrink-0" />
                      <span className="text-xs font-bold text-text-primary">{journey.currentAnniversary.title}</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed mb-2">
                      {journey.currentAnniversary.description}
                    </p>
                    {onOpenAnniversaryModal && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAnniversaryModal();
                        }}
                        className="w-full py-1.5 bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer"
                      >
                        View Celebration Card
                      </button>
                    )}
                  </div>
                )}

                {journey.nextMilestone && (
                  <div className="bg-bg-surface rounded-lg p-3 border border-border-default flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} strokeWidth={1.5} className="text-text-secondary shrink-0" />
                      <div className="text-xs text-text-primary">
                        Next milestone: <strong className="font-semibold">{journey.nextMilestone.badge}</strong>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-text-secondary tabular-figures">
                      in {Math.abs(journey.nextMilestone.diffDays)}d
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : onEditProfile ? (
        <button
          type="button"
          onClick={onEditProfile}
          className="py-1.5 px-2.5 md:px-3 md:py-2 rounded-lg text-xs font-medium text-btn-secondary-fg bg-btn-secondary-bg hover:bg-btn-secondary-hover border border-btn-secondary-border transition-colors duration-150 flex items-center gap-1.5 cursor-pointer"
          title="Set your freelancing start date to track worked days"
        >
          <Calendar size={14} strokeWidth={1.5} className="text-text-secondary" />
          <span className="hidden sm:inline">+ Start Date</span>
          <span className="sm:hidden">+ Date</span>
        </button>
      ) : null}
    </div>
  );
}
