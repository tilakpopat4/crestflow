import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Award, Calendar, CheckCircle2, Flame } from "lucide-react";
import { StreakAndAccountStats, WorkJourneyStats } from "../../lib/anniversary";
import { StreakBadge } from "../ui/streak-badge";

interface JourneyStatusPopoverProps {
  journey: WorkJourneyStats | null;
  streakStats?: StreakAndAccountStats;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onEditProfile?: () => void;
  onOpenAnniversaryModal?: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
  align?: "left" | "right";
}

/**
 * Floating G2 streak bubble using Trophy UI StreakBadge, activity streak rules,
 * account age in days, and milestone achievements.
 */
export default function JourneyStatusPopover({
  journey,
  streakStats,
  isOpen,
  onToggle,
  onClose,
  onEditProfile,
  onOpenAnniversaryModal,
  menuRef,
  align = "right",
}: JourneyStatusPopoverProps) {
  const reduced = useReducedMotion();
  const displayStreakDays = streakStats ? streakStats.streakDays : journey?.workedDays ?? 0;
  const hasPopoverData = Boolean(journey || streakStats);

  const streakSubtitle = streakStats
    ? streakStats.streakStatus === "not_started"
      ? "Log a work item to start your streak"
      : streakStats.streakStatus === "expired"
        ? "Expired (inactive >5 days) · Log work to restart"
        : `Active streak · Expires after 5 inactive days`
    : journey?.formattedDuration;

  return (
    <div className="relative shrink-0" ref={menuRef}>
      {hasPopoverData ? (
        <>
          <motion.button
            type="button"
            onClick={onToggle}
            whileHover={reduced ? undefined : { y: -2, scale: 1.04 }}
            whileTap={reduced ? undefined : { scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ height: "calc(var(--cf-tune-search-h, 44px) * var(--cf-ui-scale, 1))" }}
            className="cf-top-bubble cf-dash-allo-inside flex items-center gap-1.5 px-3.5 text-xs font-semibold cursor-pointer"
            title={
              streakStats?.accountCreatedFormatted
                ? `Streak: ${displayStreakDays} days · Account: ${streakStats.accountAgeDays} days (since ${streakStats.accountCreatedFormatted})`
                : `Started: ${journey?.startDateFormatted} (${displayStreakDays} days streak).`
            }
            aria-label={`${displayStreakDays} days streak`}
          >
            <Flame size={15} strokeWidth={2} className="cf-top-streak-flame shrink-0" aria-hidden="true" />
            <span className="cf-dash-allo-num tabular-figures">{displayStreakDays}</span>
            <span className="hidden md:inline text-text-secondary font-medium">
              {displayStreakDays === 1 ? "day" : "days"}
            </span>
          </motion.button>

          {isOpen && (
            <div
              className={`cf-bubble-g2-popover absolute ${
                align === "left" ? "left-0" : "right-0"
              } top-full mt-2.5 w-80 max-w-[calc(100vw-1.5rem)] p-4 z-50`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-border-default">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-bg-surface text-text-primary">
                    <Award size={15} strokeWidth={1.5} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">Freelancing Streak</h4>
                    <p className="text-xs text-text-secondary">
                      {journey
                        ? `Since ${journey.startDateFormatted}`
                        : streakStats?.accountCreatedFormatted
                          ? `Joined ${streakStats.accountCreatedFormatted}`
                          : "Activity Streak"}
                    </p>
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
                  length={displayStreakDays}
                  frequency="daily"
                  subtitle={streakSubtitle}
                  icon={<Flame className="h-7 w-7 cf-top-streak-flame shrink-0" aria-hidden="true" />}
                  className="w-full border-0 bg-bg-surface py-3"
                />

                {streakStats && (
                  <div className="rounded-xl bg-bg-surface p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-text-secondary">
                        <Calendar size={13} aria-hidden="true" />
                        Account age
                      </span>
                      <span className="font-semibold text-text-primary tabular-nums">
                        {streakStats.accountAgeDays} {streakStats.accountAgeDays === 1 ? "day" : "days"}
                      </span>
                    </div>
                    {streakStats.accountCreatedFormatted && (
                      <p className="text-[11px] text-text-secondary">
                        Created {streakStats.accountCreatedFormatted} ({streakStats.accountDuration})
                      </p>
                    )}

                    <div className="pt-1 border-t border-border-default">
                      <p className="text-[11px] font-semibold text-text-secondary mb-1.5">
                        Achievements
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {streakStats.achievements.map((ach) => (
                          <span
                            key={ach.id}
                            title={ach.title}
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border ${
                              ach.unlocked
                                ? "bg-bg-surface-raised border-border-default text-text-primary"
                                : "bg-transparent border-border-default/60 text-text-secondary opacity-55"
                            }`}
                          >
                            {ach.unlocked && (
                              <CheckCircle2 size={11} className="text-[#2DD4A0] shrink-0" aria-hidden="true" />
                            )}
                            <span>{ach.badge}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {journey?.currentAnniversary && (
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

                {journey?.nextMilestone && (
                  <div className="flex items-center justify-between pt-1 text-xs text-text-secondary">
                    <span>Next: {journey.nextMilestone.title}</span>
                    <span className="font-medium text-text-primary tabular-nums">
                      {Math.max(0, -journey.nextMilestone.diffDays)}{" "}
                      {Math.max(0, -journey.nextMilestone.diffDays) === 1 ? "day" : "days"} left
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
