import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2 } from 'lucide-react';
import type { AppRoute } from '../../lib/router';
import type { UserProfile } from '../../types';
import { createGsapTrainProgress, type GsapTrainProgress } from '../../lib/gsap-train-progress/index.js';
import { UserOnboardingModal } from './UserOnboardingModal';

export interface OnboardingTrainStageProps {
  user: User;
  profile?: UserProfile | null;
  previewMode?: boolean;
  sandboxMode?: boolean;
  runKey?: string | number;
  onSaveProfile?: (updated: UserProfile) => Promise<void>;
  onLogout?: () => void;
  onComplete: (nextRoute?: AppRoute) => void;
  onRestartSandbox?: () => void;
}

/**
 * Shared 3-step onboarding experience paired with CrestFlow's GSAP monochrome steam train track.
 * Used in both live OnboardingGateView and the localhost /dev-onboarding sandbox.
 */
export default function OnboardingTrainStage({
  user,
  profile,
  previewMode = false,
  sandboxMode = false,
  runKey = 0,
  onSaveProfile,
  onLogout,
  onComplete,
  onRestartSandbox,
}: OnboardingTrainStageProps) {
  const [exiting, setExiting] = useState(false);
  const [outcomeLabel, setOutcomeLabel] = useState<string | null>(null);
  const [dashboardRevealed, setDashboardRevealed] = useState(false);

  const trainRef = useRef<GsapTrainProgress | null>(null);
  const completionCardRef = useRef<HTMLDivElement | null>(null);
  const pendingRouteRef = useRef<AppRoute | undefined>('dashboard');
  const finishHandledRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const train = createGsapTrainProgress({
      totalSteps: 3,
      startAtFirstStation: true,
      enterFromLeft: true,
      dashboardElement: sandboxMode ? completionCardRef.current : null,
      onFinished: () => new Promise<void>((resolve) => setTimeout(resolve, 140)),
      onDashboardReady: () => {
        if (sandboxMode) {
          setDashboardRevealed(true);
        } else if (!finishHandledRef.current) {
          finishHandledRef.current = true;
          onCompleteRef.current(pendingRouteRef.current);
        }
      },
    });
    trainRef.current = train;
    return () => {
      train.destroy();
      trainRef.current = null;
    };
  }, [sandboxMode]);

  // Reset train & reveal state cleanly when the parent sandbox restarts.
  const prevRunKeyRef = useRef(runKey);
  useEffect(() => {
    if (prevRunKeyRef.current === runKey) return;
    prevRunKeyRef.current = runKey;
    finishHandledRef.current = false;
    pendingRouteRef.current = 'dashboard';
    setExiting(false);
    setOutcomeLabel(null);
    setDashboardRevealed(false);
    trainRef.current?.reset();
  }, [runKey]);

  return (
    <div className="cf-onboard-allo relative min-h-screen w-full bg-bg-app text-text-primary">
      <div className="min-h-screen w-full flex items-center justify-center p-4 pb-48 sm:p-8 sm:pb-52">
        {!dashboardRevealed && (
          <div className={`w-full flex justify-center ${exiting ? 'opacity-45 pointer-events-none transition-opacity duration-300' : ''}`}>
            <UserOnboardingModal
              key={`onboard-stage-${runKey}`}
              user={user}
              profile={profile}
              isOpen={true}
              previewMode={previewMode}
              embedded={true}
              onSaveProfile={onSaveProfile}
              onLogout={onLogout}
              onStepChange={(activeStep) => {
                if (!exiting) trainRef.current?.goToStep(activeStep - 1);
              }}
              onStepAdvance={(completed) => {
                if (completed >= 3) trainRef.current?.completeStep();
              }}
              onComplete={(nextRoute?: AppRoute) => {
                pendingRouteRef.current = nextRoute;
                setExiting(true);
                const label =
                  nextRoute === 'invoices' ? 'Create First Invoice (/invoices)' : 'Open Dashboard (/dashboard)';
                setOutcomeLabel(`Finished onboarding -> ${label}`);
                // Fallback transition if train already exited or reduced motion skipped it.
                if (!sandboxMode && !trainRef.current) {
                  finishHandledRef.current = true;
                  onCompleteRef.current(nextRoute);
                }
              }}
            />
          </div>
        )}

        {sandboxMode && (
          <div
            ref={completionCardRef}
            hidden
            className="cf-onboard-card w-full max-w-[34rem] p-8 sm:p-10 text-center space-y-5"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-bg-app shadow-sm">
              <CheckCircle2 className="w-6 h-6 text-text-primary" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="cf-onboard-heading text-2xl sm:text-3xl text-text-primary">
                Welcome to CrestFlow
              </h2>
              <p className="text-sm text-text-secondary">
                {outcomeLabel || 'Onboarding complete -> Open Dashboard (/dashboard)'}
              </p>
            </div>
            {onRestartSandbox && (
              <button
                type="button"
                onClick={onRestartSandbox}
                className="cf-dash-action-pill-primary px-6 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Run Onboarding Again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
