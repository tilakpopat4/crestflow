import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { User } from 'firebase/auth';
import { UserProfile } from '../../types';
import { isValidUpiId } from '../../lib/upiQr';
import { AppRoute } from '../../lib/router';
import { persistOnboardingSetup, type OnboardingPayoutDetails } from './onboardingPersist';
import { useLayoutTuner } from '../../lib/layoutTuner';
import { useViewportScale } from '../../lib/viewportScale';
import '../dashboard/dashboard-hero-kpi.css';
import './onboarding-g2.css';
import {
  ONBOARDING_CATEGORIES,
  type OnboardingCategoryId,
} from './OnboardingPersonaIcons';
import { OnboardingStepFields } from './OnboardingStepFields';

interface UserOnboardingModalProps {
  user: User;
  profile?: UserProfile | null;
  isOpen: boolean;
  onSaveProfile?: (updated: UserProfile) => Promise<void>;
  onComplete: (nextRoute?: AppRoute) => void;
  onLogout?: () => void;
  previewMode?: boolean;
  embedded?: boolean;
  onStepAdvance?: (stepJustCompleted: number) => void;
  onStepChange?: (activeStep: 1 | 2 | 3) => void;
}

function matchCategory(existingTitle: string): OnboardingCategoryId | null {
  const lower = existingTitle.trim().toLowerCase();
  if (!lower) return null;
  const hit = ONBOARDING_CATEGORIES.find(
    (c) => c.label.toLowerCase() === lower || c.defaultRole.toLowerCase() === lower,
  );
  return hit ? hit.id : 'unicorn';
}

/**
 * Trial-start onboarding wizard using Allo Round typography, G2 floating bubbles,
 * and 5 animated persona categories leading straight into first invoice creation.
 */
export const UserOnboardingModal: React.FC<UserOnboardingModalProps> = ({
  user,
  profile,
  isOpen,
  onComplete,
  onLogout,
  previewMode = false,
  embedded = false,
  onStepAdvance,
  onStepChange,
}) => {
  useViewportScale(true);
  useLayoutTuner();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(profile?.name || user.displayName || '');
  const [selectedCategory, setSelectedCategory] = useState<OnboardingCategoryId | null>(
    () => matchCategory(profile?.professionalTitle || ''),
  );
  const [customCraft, setCustomCraft] = useState(() => {
    const existing = profile?.professionalTitle || '';
    return (
      matchCategory(existing) === 'unicorn' &&
      existing.toLowerCase() !== 'unicorn' &&
      existing.toLowerCase() !== 'other'
        ? existing
        : ''
    );
  });
  const [hoveredCategory, setHoveredCategory] = useState<OnboardingCategoryId | null>(null);

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientRate, setClientRate] = useState('2500');
  const [upiId, setUpiId] = useState(profile?.upiId || '');
  const [paymentApps, setPaymentApps] = useState<string[]>(() =>
    profile?.paymentApps?.length ? profile.paymentApps : ['upi'],
  );
  const [payoutDetails, setPayoutDetails] = useState<OnboardingPayoutDetails>(() => ({
    paypalHandle: profile?.paypalHandle || '',
    cardPaymentLink: profile?.cardPaymentLink || '',
    wiseHandle: profile?.wiseHandle || '',
    bankName: profile?.bankName || '',
    accountNumber: profile?.accountNumber || '',
    ifscCode: profile?.ifscCode || '',
  }));
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const prevHeightRef = useRef<number | null>(null);
  const prevStepRef = useRef<1 | 2 | 3>(1);

  const transitionToStep = (next: 1 | 2 | 3, dir: 1 | -1) => {
    prevHeightRef.current = cardRef.current?.getBoundingClientRect().height ?? null;
    setStepDirection(dir);
    setStep(next);
    onStepChange?.(next);
  };

  useLayoutEffect(() => {
    const card = cardRef.current;
    const heading = headingRef.current;
    const stepChanged = prevStepRef.current !== step;
    prevStepRef.current = step;
    if (!card || !stepChanged) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const prevH = prevHeightRef.current;
    if (prevH) {
      gsap.set(card, { height: 'auto' });
      const nextH = card.getBoundingClientRect().height;
      gsap.fromTo(card, { height: prevH }, { height: nextH, duration: 0.38, ease: 'power3.inOut', clearProps: 'height' });
    }
    if (heading) {
      gsap.fromTo(heading, { y: stepDirection * 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
  }, [step, stepDirection]);

  useLayoutEffect(() => {
    const el = errorRef.current;
    if (!el || !error) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(el, { height: 0, opacity: 0, y: -6 }, { height: 'auto', opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'height,transform' });
  }, [error]);

  if (!isOpen) return null;

  const resolvedCategory = ONBOARDING_CATEGORIES.find((c) => c.id === selectedCategory);
  const resolvedTitle =
    selectedCategory === 'unicorn'
      ? customCraft.trim() || 'Other'
      : resolvedCategory?.defaultRole || '';

  const isStepOneValid = Boolean(displayName.trim() && selectedCategory);

  const handleSelectCategory = (id: OnboardingCategoryId) => {
    setSelectedCategory(id);
    setError(null);
  };

  const handleTogglePaymentApp = (appId: string) => {
    setPaymentApps((prev) =>
      prev.includes(appId) ? (prev.length > 1 ? prev.filter((id) => id !== appId) : prev) : [...prev, appId],
    );
  };

  const handleFinish = async (targetRoute: AppRoute) => {
    if (!isStepOneValid) {
      setError('Please pick a category and enter your name.');
      transitionToStep(1, -1);
      return;
    }
    const cleanUpi = paymentApps.includes('upi') ? upiId.trim() : '';
    if (cleanUpi && !isValidUpiId(cleanUpi)) {
      setError('Please enter a valid UPI ID (e.g. yourname@okicici) or clear it for now.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (!previewMode) {
        await persistOnboardingSetup({
          user, profile, displayName, resolvedTitle, cleanUpi, paymentApps, payoutDetails, clientName, clientEmail, clientRate,
        });
      }
      onStepAdvance?.(3);
      onComplete(targetRoute);
    } catch (err: any) {
      setError(err?.message || 'Failed to save workspace setup. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const stepTitle =
    step === 1
      ? 'Who are you?'
      : step === 2
      ? 'Add your first client'
      : paymentApps.includes('upi') && paymentApps.length === 1
      ? 'Add UPI ID for instant invoices'
      : 'Set up payment details for invoices';

  const cardContent = (
    <div ref={cardRef} className="cf-onboard-card overflow-hidden space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div ref={headingRef} className="space-y-1.5">
            <h1 className="cf-onboard-heading text-3xl sm:text-[34px] text-text-primary leading-tight">
              {stepTitle}
            </h1>
            {step === 1 && (
              <p className="text-xs sm:text-[13.5px] text-text-secondary">
                Step into CrestFlow and make your life simpler
              </p>
            )}
          </div>
          {onLogout && (
            <button type="button" onClick={onLogout} className="text-xs font-medium text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer shrink-0">
              Sign out
            </button>
          )}
        </div>

        <OnboardingStepFields
          step={step} stepDirection={stepDirection}
          selectedCategory={selectedCategory} hoveredCategory={hoveredCategory} setHoveredCategory={setHoveredCategory} onSelectCategory={handleSelectCategory}
          customCraft={customCraft} setCustomCraft={setCustomCraft} displayName={displayName} setDisplayName={setDisplayName}
          clientName={clientName} setClientName={setClientName} clientEmail={clientEmail} setClientEmail={setClientEmail} clientRate={clientRate} setClientRate={setClientRate}
          upiId={upiId} setUpiId={setUpiId} paymentApps={paymentApps} onTogglePaymentApp={handleTogglePaymentApp}
          payoutDetails={payoutDetails} onChangePayoutDetail={(key, val) => setPayoutDetails((prev) => ({ ...prev, [key]: val }))}
        />

        {error && (
          <div ref={errorRef} className="cf-onboard-input overflow-hidden px-4 py-3 text-xs font-medium text-[#F0607A]">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          {step > 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setError(null);
                transitionToStep(step === 3 ? 2 : 1, -1);
              }}
              className="cf-dash-action-pill px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              Back
            </button>
          ) : (
            <span className="text-xs text-text-secondary">Takes under 30 seconds</span>
          )}

          <div className="flex items-center gap-2.5">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  if (step === 1 && !isStepOneValid) return setError('Please pick a category and enter your name.');
                  onStepAdvance?.(step);
                  transitionToStep(step === 1 ? 2 : 3, 1);
                }}
                className="cf-dash-action-pill-primary px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Continue
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinish('dashboard')}
                  className="cf-dash-action-pill px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinish('invoices')}
                  className="cf-dash-action-pill-primary px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  {saving ? 'Saving...' : 'Create First Invoice'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
  );

  if (embedded) return cardContent;

  return (
    <div className="cf-onboard-allo min-h-screen w-full bg-bg-app text-text-primary flex items-center justify-center p-4 sm:p-8">
      {cardContent}
    </div>
  );
};

export default UserOnboardingModal;
