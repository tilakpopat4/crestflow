import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  CategoryPersonaIcon,
  ONBOARDING_CATEGORIES,
  type OnboardingCategoryId,
} from './OnboardingPersonaIcons';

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
}

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Renders Step 1 (5 animated category bubbles + smooth GSAP Other field + name), Step 2 (first client),
 * and Step 3 (UPI ID) using Allo Round typography, G2 borderless inputs, and smooth GSAP choreography.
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
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const customWrapRef = useRef<HTMLDivElement | null>(null);
  const customInnerRef = useRef<HTMLDivElement | null>(null);
  const hasMountedOtherRef = useRef(false);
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

  // Smooth GSAP expand / collapse for the optional "Other" craft input without card jump.
  useLayoutEffect(() => {
    if (step !== 1) {
      hasMountedOtherRef.current = false;
      return;
    }
    const wrap = customWrapRef.current;
    const inner = customInnerRef.current;
    if (!wrap || !inner) return;

    if (!hasMountedOtherRef.current || prefersReduced()) {
      hasMountedOtherRef.current = true;
      gsap.set(wrap, { height: isOther ? 'auto' : 0, marginTop: isOther ? 20 : 0, opacity: isOther ? 1 : 0 });
      gsap.set(inner, { y: 0, opacity: isOther ? 1 : 0, clearProps: 'transform' });
      return;
    }

    gsap.killTweensOf([wrap, inner]);
    if (isOther) {
      const curH = wrap.offsetHeight;
      const curMt = parseFloat(getComputedStyle(wrap).marginTop) || 0;
      gsap.fromTo(
        wrap,
        { height: curH, marginTop: curMt, opacity: 1 },
        { height: 'auto', marginTop: 20, opacity: 1, duration: 0.42, ease: 'power3.out' },
      );
      gsap.fromTo(
        inner,
        { y: -10, scale: 0.98, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.36, delay: 0.04, ease: 'power3.out', clearProps: 'transform' },
      );
    } else {
      gsap.to(inner, { y: -8, scale: 0.985, opacity: 0, duration: 0.22, ease: 'power2.in' });
      gsap.to(wrap, { height: 0, marginTop: 0, opacity: 0, duration: 0.32, ease: 'power2.inOut', overwrite: 'auto' });
    }
  }, [isOther, step]);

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
                  className={`cf-onboard-cat-bubble flex flex-col items-center justify-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring ${
                    isSelected ? 'cf-onboard-cat-bubble-active' : ''
                  }`}
                >
                  <div className="cf-onboard-icon-wrap mb-2 flex w-full items-center justify-center">
                    <CategoryPersonaIcon
                      categoryId={cat.id}
                      isHovered={isHovered}
                      isSelected={isSelected}
                    />
                  </div>
                  <span className="text-xs font-semibold leading-tight">{cat.label}</span>
                  <span className="mt-0.5 text-[10px] leading-tight text-text-secondary">
                    {cat.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={customWrapRef}
          aria-hidden={!isOther}
          className="overflow-hidden"
          style={{ height: 0, opacity: 0, marginTop: 0 }}
        >
          <div ref={customInnerRef}>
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
          </div>
        </div>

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
            <input
              id="onboard-rate"
              type="number"
              min="0"
              value={clientRate}
              onChange={(e) => setClientRate(e.target.value)}
              placeholder="2500"
              className={INPUT_CLS}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div key="step-3" ref={stageRef} className="space-y-4">
      <div className="cf-onboard-anim-item">
        <label htmlFor="onboard-upi" className={LBL_CLS}>
          UPI ID / VPA <span className="font-normal text-text-secondary">(for instant invoice QR)</span>
        </label>
        <input
          id="onboard-upi"
          type="text"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          placeholder="e.g. yourname@okicici"
          className={INPUT_CLS}
        />
        <p className="mt-2 text-xs text-text-secondary">
          Clients scan this embedded UPI QR code directly on every invoice with 0% platform commission.
        </p>
      </div>
    </div>
  );
};
