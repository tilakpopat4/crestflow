import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import '../../test-landing/landing-styles.css';
import { UserProfile } from '../../types';
import { AppRoute } from '../../lib/router';
import { PaidPlanKey, PlanPricing } from '../../shared/pricing';
import { computeBestPlanDiscount } from '../../shared/discounts';
import { usePublicDiscounts, type ValidatedCouponBundle } from '../../lib/discountsApi';
import { usePricingConfig } from '../../lib/pricingConfig';
import { useAccess } from '../../hooks/useAccess';
import { useToast } from '../../context/ToastContext';
import { launchPlanCheckout } from '../../lib/razorpay';
import { clearChosenPlan, readChosenPlan, saveChosenPlan, type ChosenPlanKey } from '../../lib/chosenPlan';
import { hasLocalDeviceTrialClaimed } from '../../lib/deviceId';
import { FernlyMagneticButton } from '../ui/fernly-matte';
import { getLegalTheme } from '../legal/MonochromeLegalPrimitives';
import { PricingPlanCard } from './PricingPlanCard';
import { CouponCodeInput } from './CouponCodeInput';

export interface MonochromeComparePlansProps {
  user?: User | null;
  profile?: UserProfile | null;
  dark?: boolean;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  showHeader?: boolean;
  onNavigate?: (route: AppRoute) => void;
  onRequireAuth?: (planId?: string) => void;
  onActivated?: () => void;
}

/**
 * Shared monochrome Light & Dark 4-tier compare-plan showcase wired directly to
 * 7-day trial activation and live Razorpay checkout.
 */
export const MonochromeComparePlans: React.FC<MonochromeComparePlansProps> = ({
  user,
  profile,
  dark = false,
  eyebrow = 'CrestFlow Pro Pricing',
  title = 'Simple, Transparent Pricing',
  subtitle = '',
  showHeader = false,
  onNavigate,
  onRequireAuth,
  onActivated,
}) => {
  const t = getLegalTheme(dark);
  const reduced = useReducedMotion();
  const { trialPlan, proPlans } = usePricingConfig();
  const access = useAccess();
  const { showToast } = useToast();

  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
  const [activatingTimedOut, setActivatingTimedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chosenPlan, setChosenPlan] = useState<ChosenPlanKey | null>(() => readChosenPlan());
  const [deviceTrialClaimed, setDeviceTrialClaimed] = useState(false);
  const [appliedBundle, setAppliedBundle] = useState<ValidatedCouponBundle | null>(null);
  const { campaigns } = usePublicDiscounts();
  const [autoProceeding, setAutoProceeding] = useState<boolean>(() => Boolean(user && readChosenPlan()));
  const autoTriggeredRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    void hasLocalDeviceTrialClaimed().then(setDeviceTrialClaimed);
  }, []);

  useEffect(() => () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
  }, []);

  const orderedPlans: PlanPricing[] = [trialPlan, ...proPlans].filter(Boolean).map((plan) => {
    if (plan.isTrial || plan.id === 'trial') return plan;
    const pk = plan.id as PaidPlanKey;
    const camp = computeBestPlanDiscount({ planKey: pk, campaigns });
    const coup = appliedBundle?.plans?.[pk];
    const best = coup && coup.discountPaise >= camp.discountPaise ? coup : camp;
    if (!best || best.discountPaise <= 0) return plan;
    const finalInr = Math.round(best.finalAmountPaise / 100);
    const savedInr = Math.round(best.discountPaise / 100);
    const label = plan.tabLabel || plan.name.replace('Pro ', '');
    return {
      ...plan,
      price: finalInr,
      originalPrice: plan.price,
      discountQualifier: undefined,
      savingsBadge: `${best.discountName || 'Discount'} · Save ₹${savedInr.toLocaleString('en-IN')}`,
      ctaLabel: `${pk === 'yearly' ? 'Get' : 'Choose'} ${label} — ₹${finalInr.toLocaleString('en-IN')}`,
    };
  });
  const isReturningExpired = Boolean(user && (access.isExpired || access.trialUsed));

  useEffect(() => {
    if (!user || access.isLoading || access.canWrite || !chosenPlan || autoTriggeredRef.current) return;
    if (chosenPlan === 'trial' && (isReturningExpired || access.state === 'active')) {
      clearChosenPlan();
      setChosenPlan(null);
      setAutoProceeding(false);
      setError('Your 7-day free trial has already been used. Choose a Pro plan below.');
      return;
    }
    const targetPlan = orderedPlans.find((p) => (p.isTrial ? 'trial' : p.id) === chosenPlan);
    if (!targetPlan) return;
    autoTriggeredRef.current = true;
    setAutoProceeding(true);
    void handleSelectPlan(targetPlan);
  }, [user, access.isLoading, access.canWrite, access.state, chosenPlan, isReturningExpired, orderedPlans.length]);

  const handleSelectPlan = async (plan: PlanPricing) => {
    setError(null);

    if (!user) {
      saveChosenPlan(plan.isTrial ? 'trial' : plan.id);
      if (onRequireAuth) {
        onRequireAuth(plan.isTrial ? 'trial' : plan.id);
      } else {
        const dest = `/signup?plan=${encodeURIComponent(plan.isTrial ? 'trial' : plan.id)}`;
        window.history.pushState({}, '', dest);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      return;
    }

    if (plan.isTrial || plan.id === 'trial') {
      setLoadingPlanId('trial');
      const res = await access.activateTrial();
      setLoadingPlanId(null);
      setAutoProceeding(false);
      if (!res.success) {
        setError(res.error || 'Could not start free trial.');
        return;
      }
      clearChosenPlan();
      setChosenPlan(null);
      showToast('7-day free trial activated.', 'success');
      onActivated?.();
      onNavigate?.('dashboard');
      return;
    }

    if (access.state === 'active' || access.state === 'grace') {
      setError('You already have an active paid plan. Mid-period switching is disabled in this release.');
      return;
    }

    const paidKey = plan.id as PaidPlanKey;
    const applicableCoupon =
      appliedBundle && appliedBundle.applicablePlans.includes(paidKey) ? appliedBundle.code : undefined;

    setLoadingPlanId(plan.id);
    setActivatingTimedOut(false);
    try {
      await launchPlanCheckout({
        planKey: paidKey,
        couponCode: applicableCoupon,
        name: profile?.name || user?.displayName || 'CrestFlow Creator',
        email: user.email || '',
        phone: profile?.phone || '',
        uid: user.uid,
        onActivating: () => {
          access.setActivatingPlan(true);
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          timeoutRef.current = window.setTimeout(() => setActivatingTimedOut(true), 10000);
        },
        onDismiss: () => {
          setLoadingPlanId(null);
          setAutoProceeding(false);
          access.setActivatingPlan(false);
          window.setTimeout(() => void access.refreshAccess(), 300);
        },
        onFailure: (msg) => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          setLoadingPlanId(null);
          setAutoProceeding(false);
          access.setActivatingPlan(false);
          setActivatingTimedOut(false);
          setError(msg);
          window.setTimeout(() => void access.refreshAccess(), 300);
        },
        onSuccess: async () => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          clearChosenPlan();
          setChosenPlan(null);
          await access.refreshAccess();
          setLoadingPlanId(null);
          access.setActivatingPlan(false);
          setActivatingTimedOut(false);
          showToast(`${plan.name} activated.`, 'success');
          onActivated?.();
          onNavigate?.('dashboard');
        },
      });
    } catch (err) {
      setLoadingPlanId(null);
      setAutoProceeding(false);
      access.setActivatingPlan(false);
      setError(err instanceof Error ? err.message : 'Unable to start Razorpay checkout.');
    }
  };

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-[76.25rem] mx-auto space-y-8 sm:space-y-10"
    >
      {showHeader && (
        <div className="max-w-2xl mx-auto text-center space-y-3">
          <span
            className={`lt-font-sub inline-flex items-center rounded-full px-3.5 py-1 text-[0.6875rem] font-medium tracking-[0.06em] uppercase ${t.eyebrow}`}
          >
            {eyebrow}
          </span>
          <h1
            className={`lt-font-hero text-[2.25rem] sm:text-[3rem] lg:text-[3.375rem] font-normal leading-[1.06] tracking-[-0.02em] ${t.title}`}
          >
            {title}
          </h1>
          {subtitle && (
            <p className={`lt-font-sub text-sm sm:text-[0.96875rem] leading-relaxed ${t.muted}`}>
              {subtitle}
            </p>
          )}
        </div>
      )}

      {access.activatingPlan && (
        <div className={`max-w-md mx-auto rounded-[1rem] p-5 text-center space-y-3 ${t.softCard}`}>
          <div className={`flex items-center justify-center gap-2.5 text-sm font-semibold ${t.strong}`}>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Activating your plan...</span>
          </div>
          <p className={`text-xs ${t.body}`}>Confirming payment signature and syncing access.</p>
          {activatingTimedOut && (
            <FernlyMagneticButton
              type="button"
              variant="primary"
              dark={dark}
              onClick={async () => {
                await access.refreshAccess();
                if (access.canWrite) {
                  access.setActivatingPlan(false);
                  onNavigate?.('dashboard');
                }
              }}
              className="min-h-[2.375rem] px-4 py-1.5 text-xs font-semibold"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Refresh status</span>
            </FernlyMagneticButton>
          )}
        </div>
      )}

      {user && !access.canWrite && access.duePayment && (
        <div
          role="status"
          className="max-w-xl mx-auto rounded-[0.75rem] border border-[#F0607A]/40 bg-[#1B1B22] px-4 py-3 flex items-start gap-2.5 text-xs font-medium text-[#F0607A]"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5 text-[#F0607A]" aria-hidden="true" />
          <span>Payment is due on this account. Complete checkout below to unlock your workspace.</span>
        </div>
      )}

      {user && !access.canWrite && chosenPlan && !error && (
        <div
          className={`max-w-xl mx-auto rounded-[0.75rem] px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium ${t.softCard}`}
        >
          <span className={`inline-flex items-center gap-2 ${t.body}`}>
            {autoProceeding && <Loader2 className="size-3.5 animate-spin shrink-0" aria-hidden="true" />}
            <span>
              {autoProceeding
                ? `Continuing with your selected ${chosenPlan.toUpperCase()} plan...`
                : `Selected plan: ${chosenPlan.toUpperCase()} — click below to retry or choose another plan.`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              clearChosenPlan();
              setChosenPlan(null);
              setAutoProceeding(false);
            }}
            className={`text-[0.6875rem] underline ${t.body}`}
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className={`max-w-xl mx-auto rounded-[0.875rem] px-4 py-3 flex items-start gap-2.5 text-xs font-medium ${t.softCard}`}
        >
          <AlertCircle className={`size-4 shrink-0 mt-0.5 ${t.strong}`} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!autoProceeding && user && access.state !== 'active' && (
        <div className="max-w-md mx-auto w-full">
          <CouponCodeInput
            appliedBundle={appliedBundle}
            onApplyBundle={setAppliedBundle}
            onClear={() => setAppliedBundle(null)}
            dark={dark}
          />
        </div>
      )}

      {!autoProceeding && (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 items-stretch">
        {orderedPlans.map((plan) => {
          const isTrial = Boolean(plan.isTrial || plan.id === 'trial');
          const isCurrent = Boolean(
            user &&
              ((isTrial && access.state === 'trialing') ||
                (!isTrial && access.state === 'active' && access.billingCycle === plan.id)),
          );
          const trialDisabled = isTrial && (isReturningExpired || access.state === 'active' || deviceTrialClaimed);

          return (
            <PricingPlanCard
              key={plan.id}
              plan={plan}
              dark={dark}
              isCurrentPlan={isCurrent}
              trialDisabled={trialDisabled}
              isLoading={loadingPlanId === plan.id}
              isAnyLoading={Boolean(loadingPlanId)}
              onSelect={(selected) => void handleSelectPlan(selected)}
            />
          );
        })}
      </div>
      )}
    </motion.div>
  );
};
