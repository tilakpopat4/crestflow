import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Award, Flame } from "lucide-react";
import { WorkJourneyStats } from "../../lib/anniversary";
import { StreakBadge } from "../ui/streak-badge";

interface JourneyStatusPopoverProps {
  journey: WorkJourneyStats | null;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onEditProfile?: () => void;
  onOpenAnniversaryModal?: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
  align?: "left" | "right";
}

/**
 * Floating G2 streak bubble using Trophy UI StreakBadge and career milestone popover.
 */
export default function JourneyStatusPopover({
  journey,
  isOpen,
  onToggle,
  onClose,
  onEditProfile,
  onOpenAnniversaryModal,
  menuRef,
  align = "right",
}: JourneyStatusPopoverProps) {
  const reduced = useReducedMotion();

  return (
    <div className="relative shrink-0" ref={menuRef}>
      {journey ? (
        <>
          <motion.button
            type="button"
            onClick={onToggle}
            whileHover={reduced ? undefined : { y: -2, scale: 1.04 }}
            whileTap={reduced ? undefined : { scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ height: "calc(var(--cf-tune-search-h, 44px) * var(--cf-ui-scale, 1))" }}
            className="cf-top-bubble cf-dash-allo-inside flex items-center gap-1.5 px-3.5 text-xs font-semibold cursor-pointer"
            title={`Started: ${journey.startDateFormatted} (${journey.workedDays} days streak).`}
            aria-label={`${journey.workedDays} days streak`}
          >
            <Flame size={15} strokeWidth={2} className="cf-top-streak-flame shrink-0" aria-hidden="true" />
            <span className="cf-dash-allo-num tabular-figures">{journey.workedDays}</span>
            <span className="hidden md:inline text-text-secondary font-medium">
              {journey.workedDays === 1 ? "day" : "days"}
            </span>
          </motion.button>

          {isOpen && (
            <div
              className={`cf-bubble-g2-popover absolute ${
                align === "left" ? "left-0" : "right-0"
              } top-full mt-2.5 w-72 md:w-80 max-w-[calc(100vw-1.5rem)] p-4 z-50`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-border-default">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-bg-surface text-text-primary">
                    <Award size={15} strokeWidth={1.5} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">Freelancing Streak</h4>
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
                    className="cursor-pointer border-0 bg-transparent text-xs font-semibold text-text-secondary hover:text-text-primary hover:underline"
                  >
                    Edit Date
                  </button>
                )}
              </div>

              <div className="py-3 flex flex-col gap-2.5">
                <StreakBadge
                  size="sm"
                  length={journey.workedDays}
                  frequency="daily"
                  subtitle={journey.formattedDuration}
                  icon={<Flame className="h-7 w-7 cf-top-streak-flame shrink-0" aria-hidden="true" />}
                  className="w-full border-0 bg-bg-surface py-3"
                />

                {journey.currentAnniversary && (
                  <div className="rounded-xl bg-bg-surface p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <Award size={14} strokeWidth={1.5} className="shrink-0 text-text-primary" />
                      <span className="text-xs font-bold text-text-primary">
                        {journey.currentAnniversary.title}
                      </span>
                    </div>
                    <p className="mb-2 text-xs leading-relaxed text-text-secondary">
                      {journey.currentAnniversary.description}
                    </p>
                    {onOpenAnniversaryModal && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAnniversaryModal();
                        }}
                        className="cursor-pointer border-0 bg-transparent text-xs font-semibold text-text-primary hover:underline"
                      >
                        View Celebration
                      </button>
                    )}
                  </div>
                )}

                {journey.nextMilestone && (
                  <div className="flex items-center justify-between pt-1 text-xs text-text-secondary">
                    <span>Next: {journey.nextMilestone.title}</span>
                    <span className="font-medium text-text-primary">
                      {Math.max(0, journey.nextMilestone.diffDays)} days left
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        onEditProfile && (
          <motion.button
            type="button"
            onClick={onEditProfile}
            whileHover={reduced ? undefined : { y: -2, scale: 1.04 }}
            whileTap={reduced ? undefined : { scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="cf-top-bubble cf-dash-allo-inside flex h-11 items-center gap-1.5 px-3.5 text-xs font-medium cursor-pointer"
            title="Set when you started freelancing to track your streak"
          >
            <Flame size={15} strokeWidth={2} className="cf-top-streak-flame shrink-0" aria-hidden="true" />
            <span>Start Streak</span>
          </motion.button>
        )
      )}
    </div>
  );
}
