import React, { useState, useRef, useEffect } from 'react';
import { Calendar, Award } from 'lucide-react';
import { calculateWorkJourney } from '../../lib/anniversary';

interface CareerJourneyMenuProps {
  freelanceStartDate?: string;
  onEditProfile?: () => void;
  onOpenAnniversaryModal?: () => void;
}

/**
 * CareerJourneyMenu renders the worked days streak button and anniversary popover.
 */
export default function CareerJourneyMenu({
  freelanceStartDate,
  onEditProfile,
  onOpenAnniversaryModal
}: CareerJourneyMenuProps) {
  const journey = calculateWorkJourney(freelanceStartDate);
  const [showJourneyMenu, setShowJourneyMenu] = useState(false);
  const journeyMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (journeyMenuRef.current && !journeyMenuRef.current.contains(e.target as Node)) {
        setShowJourneyMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!journey) {
    if (!onEditProfile) return null;
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={onEditProfile}
          className="py-1.5 px-2.5 md:px-3 md:py-2 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary bg-surface-700 hover:bg-surface-600 border border-dashed border-surface-400 hover:border-surface-300 transition-colors flex items-center gap-1.5 cursor-pointer"
          title="Set your freelancing start date to track worked days"
        >
          <Calendar size={14} className="text-text-muted" />
          <span className="hidden sm:inline">+ Start Date</span>
          <span className="sm:hidden">+ Date</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative shrink-0" ref={journeyMenuRef}>
      <button
        type="button"
        onClick={() => setShowJourneyMenu(!showJourneyMenu)}
        className="py-1.5 px-2 md:py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-[#282828] rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 border-none bg-transparent"
        title={`Started: ${journey.startDateFormatted} (${journey.workedDays} days freelancing). Click for details.`}
      >
        <Calendar size={14} className="text-slate-400" />
        <span className="font-medium text-slate-200">{journey.workedDays}</span>
        <span className="hidden sm:inline text-slate-400">days worked</span>
        <span className="sm:hidden text-slate-400">d</span>
      </button>

      {showJourneyMenu && (
        <div className="absolute right-0 top-full mt-2 w-72 md:w-80 max-w-[calc(100vw-1.5rem)] bg-[#212121] text-white rounded-xl shadow-2xl border border-[#333333] p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between pb-3 border-b border-[#333333]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#282828] border border-[#383838] text-white flex items-center justify-center">
                <Award size={16} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Freelancing Journey</h4>
                <p className="text-[10px] text-[#aaaaaa]">Since {journey.startDateFormatted}</p>
              </div>
            </div>
            {onEditProfile && (
              <button
                type="button"
                onClick={() => {
                  setShowJourneyMenu(false);
                  onEditProfile();
                }}
                className="text-[10px] font-semibold text-slate-300 hover:text-white hover:underline cursor-pointer bg-transparent border-none"
              >
                Edit Date
              </button>
            )}
          </div>

          <div className="py-3 space-y-2.5">
            <div className="bg-[#282828] rounded-xl p-3 border border-[#383838] flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#aaaaaa] block">Total Worked</span>
                <span className="text-lg font-black text-white">
                  {journey.workedDays} <span className="text-xs font-normal text-[#888888]">days</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#aaaaaa] block">Duration</span>
                <span className="text-xs font-semibold text-white">{journey.formattedDuration}</span>
              </div>
            </div>

            {journey.currentAnniversary && (
              <div className="bg-[#282828] border border-[#383838] rounded-xl p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Award size={14} className="text-white shrink-0" />
                  <span className="text-xs font-bold text-white">{journey.currentAnniversary.title}</span>
                </div>
                <p className="text-[11px] text-[#aaaaaa] leading-relaxed mb-2">
                  {journey.currentAnniversary.description}
                </p>
                {onOpenAnniversaryModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowJourneyMenu(false);
                      onOpenAnniversaryModal();
                    }}
                    className="w-full py-1.5 bg-[#282828] hover:bg-[#333333] text-white border border-[#444444] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    View Celebration Card
                  </button>
                )}
              </div>
            )}

            {journey.nextMilestone && (
              <div className="bg-[#282828] rounded-xl p-3 border border-[#383838] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Calendar size={14} className="text-[#aaaaaa] shrink-0" />
                  <div className="text-[11px] text-white">
                    Next milestone: <strong className="font-semibold text-white">{journey.nextMilestone.badge}</strong>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#aaaaaa]">
                  in {Math.abs(journey.nextMilestone.diffDays)}d
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
