import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { RotateCcw, ArrowLeft } from 'lucide-react';
import type { UserProfile } from '../../types';
import OnboardingTrainStage from './OnboardingTrainStage';

interface DevOnboardingSandboxProps {
  onExit: () => void;
}

const MOCK_DEV_USER = {
  uid: 'dev-onboarding-sandbox',
  displayName: null,
  email: 'aarav@localhost.dev',
  photoURL: null,
} as unknown as User;

const SAMPLE_PROFILE: UserProfile = {
  id: 'dev-onboarding-sandbox',
  userId: 'dev-onboarding-sandbox',
  name: 'Aarav Mehta',
  professionalTitle: 'Video Editor',
  servicesDescription: 'Video Editor Services',
  phone: '+91 98765 43210',
  upiId: 'aarav@okicici',
  email: 'aarav@localhost.dev',
  createdAt: 0,
};

/**
 * Localhost-only standalone runner wrapping OnboardingTrainStage for login-free iteration.
 */
export default function DevOnboardingSandbox({ onExit }: DevOnboardingSandboxProps) {
  const [runCount, setRunCount] = useState(0);
  const [prefill, setPrefill] = useState(false);

  useEffect(() => {
    document.title = 'Onboarding Preview | CrestFlow';
  }, []);

  const handleRestart = (useSample: boolean) => {
    setPrefill(useSample);
    setRunCount((c) => c + 1);
  };

  return (
    <div className="relative min-h-screen w-full bg-bg-app">
      <OnboardingTrainStage
        user={MOCK_DEV_USER}
        profile={prefill ? SAMPLE_PROFILE : null}
        previewMode={true}
        sandboxMode={true}
        runKey={`${runCount}-${prefill ? 'prefill' : 'blank'}`}
        onComplete={() => undefined}
        onRestartSandbox={() => handleRestart(prefill)}
      />

      {/* Top-left floating sandbox controls kept clear of the bottom train strip */}
      <div className="fixed top-4 left-4 z-50 flex flex-wrap items-center gap-2 rounded-full bg-bg-surface border border-border-default px-2.5 py-1.5 shadow-lg">
        <span className="px-2 text-[11px] font-semibold text-text-secondary">
          Local Sandbox #{runCount + 1}
        </span>
        <button
          type="button"
          onClick={() => handleRestart(false)}
          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Restart Blank</span>
        </button>
        <button
          type="button"
          onClick={() => handleRestart(true)}
          className="rounded-full px-3 py-1 text-xs font-medium bg-bg-surface-raised border border-border-default text-text-primary hover:bg-pill-hover-bg cursor-pointer"
        >
          Prefill Sample
        </button>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-pill-hover-bg cursor-pointer"
        >
          <ArrowLeft className="w-3 h-3" aria-hidden="true" />
          <span>Back to Auth</span>
        </button>
      </div>
    </div>
  );
}
