import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  CategoryPersonaIcon,
  ONBOARDING_CATEGORIES,
  type OnboardingCategoryId,
} from './OnboardingPersonaIcons';
import type { OnboardingPayoutDetails } from './onboardingPersist';

const INPUT_CLS =
  'cf-onboard-input w-full px-4 py-3 text-sm text-text-primary placeholder:text-text-secondary';
const LBL_CLS = 'block text-xs font-semibold text-text-primary mb-2';

interface OnboardingStepFieldsProps {
  step: 1 | 2 | 3;
  stepDirection?: 1 | -1;
  selectedCategory: OnboardingCategoryId | null;
  hoveredCategory: OnboardingCategoryId | null;
  setHoveredCategory: React.Dispatch<React.SetStateAction<OnboardingCategoryId | null>>;
  onSelectCategory: (id: OnboardingCategoryId) => void;
  customCraft: string;
  setCustomCraft: (val: string) => void;
  displayName: string;
  setDisplayName: (val: string) => void;
  clientName: string;
  setClientName: (val: string) => void;
  clientEmail: string;
  setClientEmail: (val: string) => void;
  clientRate: string;
  setClientRate: (val: string) => void;
  upiId: string;
  setUpiId: (val: string) => void;
  paymentApps: string[];
  onTogglePaymentApp: (appId: string) => void;
  payoutDetails: OnboardingPayoutDetails;
  onChangePayoutDetail: <K extends keyof OnboardingPayoutDetails>(key: K, val: string) => void;
}

const PAYMENT_APP_OPTIONS = [
  { id: 'upi', label: 'UPI (GPay / PhonePe / Paytm)' },
  { id: 'paypal', label: 'PayPal' },
  { id: 'razorpay', label: 'Razorpay / Cards' },
  { id: 'bank', label: 'Bank Transfer' },
  { id: 'wise', label: 'Wise / Stripe' },
] as const;

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Shared GSAP smooth height + vertical reveal container for optional onboarding fields.
 */
const AnimatedFieldReveal: React.FC<{
  show: boolean;
  marginTop?: number;
  children: React.ReactNode;
}> = ({ show, marginTop = 0, children }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;

    if (!mountedRef.current || prefersReduced()) {
      mountedRef.current = true;
      gsap.set(wrap, { height: show ? 'auto' : 0, marginTop: show ? marginTop : 0, opacity: show ? 1 : 0 });
      gsap.set(inner, { y: 0, opacity: show ? 1 : 0, clearProps: 'transform' });
      return;
    }

    gsap.killTweensOf([wrap, inner]);
    if (show) {
      const curH = wrap.offsetHeight;
      const curMt = parseFloat(getComputedStyle(wrap).marginTop) || 0;
      gsap.fromTo(
        wrap,
        { height: curH, marginTop: curMt, opacity: 1 },
        { height: 'auto', marginTop, opacity: 1, duration: 0.36, ease: 'power3.out' },
      );
      gsap.fromTo(
        inner,
        { y: -8, scale: 0.985, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.3, delay: 0.03, ease: 'power3.out', clearProps: 'transform' },
      );
    } else {
      gsap.to(inner, { y: -6, scale: 0.99, opacity: 0, duration: 0.18, ease: 'power2.in' });
      gsap.to(wrap, { height: 0, marginTop: 0, opacity: 0, duration: 0.28, ease: 'power2.inOut', overwrite: 'auto' });
    }
  }, [show, marginTop]);

  return (
    <div
      ref={wrapRef}
      aria-hidden={!show}
      className="overflow-hidden px-[3px] -mx-[3px]"
      style={{ height: 0, opacity: 0, marginTop: 0 }}
    >
      <div ref={innerRef} className="py-[3px]">
        {children}
      </div>
    </div>
  );
};

/**
 * Renders Step 1 (5 animated category bubbles + smooth GSAP Other field + name), Step 2 (first client),
 * and Step 3 (payment apps + dynamic detail fields) using Allo Round typography and G2 inputs.
 */
export const OnboardingStepFields: React.FC<OnboardingStepFieldsProps> = ({
  step,
  stepDirection = 1,
  selectedCategory,
  hoveredCategory,
  setHoveredCategory,
  onSelectCategory,
  customCraft,
  setCustomCraft,
  displayName,
  setDisplayName,
  clientName,
  setClientName,
  clientEmail,
  setClientEmail,
  clientRate,
  setClientRate,
  upiId,
  setUpiId,
  paymentApps,
  onTogglePaymentApp,
  payoutDetails,
  onChangePayoutDetail,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const prevStepRef = useRef(step);
  const bubbleRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const isOther = step === 1 && selectedCategory === 'unicorn';

  // Smoothly stagger step entries cleanly forward or backward.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const isStepSwitch = prevStepRef.current !== step;
    prevStepRef.current = step;
    if (prefersReduced()) return;

    const ctx = gsap.context(() => {
      const items = stage.querySelectorAll('.cf-onboard-anim-item');
      if (isStepSwitch) {
        gsap.fromTo(
          items,
          { opacity: 0, x: stepDirection * 22 },
          { opacity: 1, x: 0, duration: 0.36, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity' },
        );
      } else if (step === 1) {
        const bubbles = stage.querySelectorAll('.cf-onboard-cat-bubble');
        gsap.fromTo(
          bubbles,
          { opacity: 0, y: 10, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.38, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity' },
        );
      }
    }, stage);
    return () => ctx.revert();
  }, [step, stepDirection]);

  const handleCategoryPick = (id: OnboardingCategoryId) => {
    const btn = bubbleRefs.current[id];
    if (btn && !prefersReduced()) {
      gsap.fromTo(btn, { scale: 0.95 }, { scale: 1, duration: 0.36, ease: 'back.out(2.1)', clearProps: 'transform' });
    }
    onSelectCategory(id);
  };

  if (step === 1) {
    return (
      <div key="step-1" ref={stageRef}>
        <div className="cf-onboard-anim-item">
          <span className={LBL_CLS}>Are you a</span>
          <div className="cf-onboard-cat-grid grid grid-cols-2 sm:grid-cols-5">
            {ONBOARDING_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              const isHovered = hoveredCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  ref={(el) => { bubbleRefs.current[cat.id] = el; }}
                  type="button"
                  aria-pressed={isSelected}
                  onMouseEnter={() => setHoveredCategory(cat.id)}
                  onMouseLeave={() => setHoveredCategory((prev) => (prev === cat.id ? null : prev))}
                  onFocus={() => setHoveredCategory(cat.id)}
                  onBlur={() => setHoveredCategory((prev) => (prev === cat.id ? null : prev))}
                  onClick={() => handleCategoryPick(cat.id)}
                  className={`group cf-onboard-cat-bubble flex flex-col items-center justify-between text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring ${
                    isSelected ? 'cf-onboard-cat-bubble-active' : ''
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-text-primary text-bg-app"
                    >
                      <Check size={10} strokeWidth={2.75} />
                    </span>
                  )}
                  <div className="cf-onboard-icon-wrap mb-2.5 flex w-full items-center justify-center transition-transform duration-200 group-hover:scale-[1.04]">
                    <CategoryPersonaIcon
                      categoryId={cat.id}
                      isHovered={isHovered}
                      isSelected={isSelected}
                    />
                  </div>
                  <div className="w-full px-0.5">
                    <span className="block text-[12.5px] font-semibold leading-tight text-text-primary">
                      {cat.label}
                    </span>
                    <span className="mt-1 block text-[10.5px] leading-tight text-text-secondary">
                      {cat.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatedFieldReveal show={isOther} marginTop={20}>
          <label htmlFor="onboard-unicorn-craft" className={LBL_CLS}>Custom craft label (optional)</label>
          <input
            id="onboard-unicorn-craft"
            type="text"
            tabIndex={isOther ? 0 : -1}
            disabled={!isOther}
            value={customCraft}
            onChange={(e) => setCustomCraft(e.target.value)}
            placeholder="e.g. Creative Director & Editor"
            className={INPUT_CLS}
          />
        </AnimatedFieldReveal>

        <div className="cf-onboard-anim-item mt-5">
          <label htmlFor="onboard-name" className={LBL_CLS}>What should we call you?</label>
          <input
            id="onboard-name"
            type="text"
            required
            aria-required="true"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Example: Aarav Mehta"
            className={INPUT_CLS}
          />
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div key="step-2" ref={stageRef} className="space-y-4">
        <div className="cf-onboard-anim-item">
          <label htmlFor="onboard-client" className={LBL_CLS}>Client or brand name</label>
          <input
            id="onboard-client"
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="e.g. Studio Craft Media"
            className={INPUT_CLS}
          />
        </div>
        <div className="cf-onboard-anim-item grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="onboard-cemail" className={LBL_CLS}>Client email</label>
            <input
              id="onboard-cemail"
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="billing@client.com"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label htmlFor="onboard-rate" className={LBL_CLS}>Default rate (INR)</label>
            <div className="relative flex items-center">
              <input
                id="onboard-rate"
                type="number"
                min="0"
                step="100"
                value={clientRate}
                onChange={(e) => setClientRate(e.target.value)}
                placeholder="2500"
                className={`${INPUT_CLS} pr-10 tabular-nums`}
              />
              <div className="absolute right-1.5 inset-y-1.5 flex flex-col justify-center gap-0.5">
                <button
                  type="button"
                  aria-label="Increase rate"
                  onClick={() => setClientRate(String((Number(clientRate) || 0) + 100))}
                  className="flex h-4 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-bg-surface hover:text-text-primary transition-colors cursor-pointer"
                >
                  <ChevronUp size={12} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  aria-label="Decrease rate"
                  onClick={() => setClientRate(String(Math.max(0, (Number(clientRate) || 0) - 100)))}
                  className="flex h-4 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-bg-surface hover:text-text-primary transition-colors cursor-pointer"
                >
                  <ChevronDown size={12} strokeWidth={2.2} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div key="step-3" ref={stageRef} className="space-y-4">
      <div className="cf-onboard-anim-item">
        <span className={LBL_CLS}>Payment apps you accept</span>
        <div className="flex flex-wrap gap-2">
          {PAYMENT_APP_OPTIONS.map((app) => {
            const active = paymentApps.includes(app.id);
            return (
              <button
                key={app.id}
                type="button"
                aria-pressed={active}
                onClick={() => onTogglePaymentApp(app.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer border ${
                  active
                    ? 'border-text-primary bg-text-primary text-bg-app shadow-xs'
                    : 'border-border-default bg-bg-app text-text-secondary hover:border-border-strong hover:text-text-primary'
                }`}
              >
                {active && <Check size={11} strokeWidth={2.5} aria-hidden="true" />}
                <span>{app.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatedFieldReveal show={paymentApps.includes('upi')} marginTop={14}>
        <label htmlFor="onboard-upi" className={LBL_CLS}>
          UPI ID / VPA <span className="font-normal text-text-secondary">(for instant invoice QR)</span>
        </label>
        <input
          id="onboard-upi"
          type="text"
          tabIndex={paymentApps.includes('upi') ? 0 : -1}
          disabled={!paymentApps.includes('upi')}
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          placeholder="e.g. yourname@okicici"
          className={INPUT_CLS}
        />
        <p className="mt-2 text-xs text-text-secondary">
          Clients scan this embedded UPI QR code directly on every invoice with 0% platform commission.
        </p>
      </AnimatedFieldReveal>

      <AnimatedFieldReveal show={paymentApps.includes('razorpay')} marginTop={14}>
        <label htmlFor="onboard-card-link" className={LBL_CLS}>
          Razorpay / Card payment link <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <input
          id="onboard-card-link"
          type="text"
          tabIndex={paymentApps.includes('razorpay') ? 0 : -1}
          disabled={!paymentApps.includes('razorpay')}
          value={payoutDetails.cardPaymentLink}
          onChange={(e) => onChangePayoutDetail('cardPaymentLink', e.target.value)}
          placeholder="e.g. https://razorpay.me/@yourname or checkout URL"
          className={INPUT_CLS}
        />
        <p className="mt-2 text-xs text-text-secondary">
          Clients click this link on invoices to pay you by debit/credit card or netbanking.
        </p>
      </AnimatedFieldReveal>

      <AnimatedFieldReveal show={paymentApps.includes('paypal')} marginTop={14}>
        <label htmlFor="onboard-paypal" className={LBL_CLS}>
          PayPal.me link or PayPal email <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <input
          id="onboard-paypal"
          type="text"
          tabIndex={paymentApps.includes('paypal') ? 0 : -1}
          disabled={!paymentApps.includes('paypal')}
          value={payoutDetails.paypalHandle}
          onChange={(e) => onChangePayoutDetail('paypalHandle', e.target.value)}
          placeholder="e.g. paypal.me/yourname or you@domain.com"
          className={INPUT_CLS}
        />
      </AnimatedFieldReveal>

      <AnimatedFieldReveal show={paymentApps.includes('bank')} marginTop={14}>
        <span className={LBL_CLS}>
          Bank transfer details <span className="font-normal text-text-secondary">(optional)</span>
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            id="onboard-bank-name"
            type="text"
            aria-label="Bank name"
            tabIndex={paymentApps.includes('bank') ? 0 : -1}
            disabled={!paymentApps.includes('bank')}
            value={payoutDetails.bankName}
            onChange={(e) => onChangePayoutDetail('bankName', e.target.value)}
            placeholder="Bank name (e.g. HDFC)"
            className={INPUT_CLS}
          />
          <input
            id="onboard-bank-account"
            type="text"
            aria-label="Account number"
            tabIndex={paymentApps.includes('bank') ? 0 : -1}
            disabled={!paymentApps.includes('bank')}
            value={payoutDetails.accountNumber}
            onChange={(e) => onChangePayoutDetail('accountNumber', e.target.value)}
            placeholder="Account number"
            className={`${INPUT_CLS} tabular-nums`}
          />
          <input
            id="onboard-bank-ifsc"
            type="text"
            aria-label="IFSC code"
            tabIndex={paymentApps.includes('bank') ? 0 : -1}
            disabled={!paymentApps.includes('bank')}
            value={payoutDetails.ifscCode}
            onChange={(e) => onChangePayoutDetail('ifscCode', e.target.value.toUpperCase())}
            placeholder="IFSC code"
            className={`${INPUT_CLS} uppercase`}
          />
        </div>
      </AnimatedFieldReveal>

      <AnimatedFieldReveal show={paymentApps.includes('wise')} marginTop={14}>
        <label htmlFor="onboard-wise" className={LBL_CLS}>
          Wise tag or Stripe payment link <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <input
          id="onboard-wise"
          type="text"
          tabIndex={paymentApps.includes('wise') ? 0 : -1}
          disabled={!paymentApps.includes('wise')}
          value={payoutDetails.wiseHandle}
          onChange={(e) => onChangePayoutDetail('wiseHandle', e.target.value)}
          placeholder="e.g. wise.com/pay/yourname or buy.stripe.com/..."
          className={INPUT_CLS}
        />
      </AnimatedFieldReveal>
    </div>
  );
};
