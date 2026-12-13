import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Check, X } from 'lucide-react';
import {
  SquishyBgBlocks,
  SquishyBgCircles,
  SquishyBgDiamonds,
  TrialModalBg,
} from './PricingSquishyBg';
import type { PricingZoomPayload } from './PricingSection';
import { PlanPriceLockup } from '../components/subscription/PlanPriceLockup';

interface PricingZoomModalProps {
  payload: PricingZoomPayload | null;
  onClose: () => void;
  /** Optional SPA callback to switch directly into signup flow when a plan CTA is clicked. */
  onStartTrial?: (planId: string) => void;
}

const STATIC_BG: Record<string, React.FC> = {
  trial: TrialModalBg,
  monthly: SquishyBgCircles,
  quarterly: SquishyBgBlocks,
  yearly: SquishyBgDiamonds,
};

/**
 * Single-card GSAP zoom modal rendered outside #smooth-wrapper. Uses pure alpha
 * scrim (no backdrop-blur) and zero background animation contention during the
 * open/close zoom so animations run at a locked 120fps without lag.
 */
export const PricingZoomModal: React.FC<PricingZoomModalProps> = ({ payload, onClose, onStartTrial }) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);

  const handleClose = useCallback(() => {
    if (closingRef.current || !payload) return;
    const cardEl = cardRef.current;
    const backdropEl = backdropRef.current;

    if (!cardEl || !backdropEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }

    closingRef.current = true;
    const endRect = cardEl.getBoundingClientRect();
    const { sourceRect } = payload;
    const dx = (sourceRect.left + sourceRect.width / 2 - (endRect.left + endRect.width / 2)) * 0.42;
    const dy = (sourceRect.top + sourceRect.height / 2 - (endRect.top + endRect.height / 2)) * 0.42;

    const tl = gsap.timeline({
      onComplete: () => {
        closingRef.current = false;
        onClose();
      },
    });
    tl.to(backdropEl, { opacity: 0, duration: 0.16, ease: 'power3.inOut' }, 0);
    tl.to(cardEl, { x: dx, y: dy, scale: 0.88, opacity: 0, duration: 0.16, ease: 'power3.inOut' }, 0);
  }, [onClose, payload]);

  useLayoutEffect(() => {
    if (!payload) return;
    closingRef.current = false;
    const cardEl = cardRef.current;
    const backdropEl = backdropRef.current;
    if (!cardEl || !backdropEl) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(backdropEl, { opacity: 1 });
      gsap.set(cardEl, { x: 0, y: 0, scale: 1, opacity: 1 });
      return;
    }

    const endRect = cardEl.getBoundingClientRect();
    const { sourceRect } = payload;
    const dx = (sourceRect.left + sourceRect.width / 2 - (endRect.left + endRect.width / 2)) * 0.42;
    const dy = (sourceRect.top + sourceRect.height / 2 - (endRect.top + endRect.height / 2)) * 0.42;

    const ctx = gsap.context(() => {
      gsap.fromTo(backdropEl, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'power2.out' });
      gsap.fromTo(
        cardEl,
        { x: dx, y: dy, scale: 0.88, opacity: 0 },
        { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.24, ease: 'expo.out', clearProps: 'transform' }
      );
    });

    return () => ctx.revert();
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, payload]);

  if (!payload) return null;

  const { plan } = payload;
  const badge = plan.savingsBadge ?? plan.name;
  const isDark = plan.id === 'yearly';
  const BgComponent = STATIC_BG[plan.id] ?? SquishyBgCircles;

  const surfaceClass = isDark
    ? 'border-[#27272A] bg-[#141417] text-[#FFFFFF]'
    : plan.id === 'trial'
      ? 'border-[#E6DFC5] bg-[#FAF6E8] text-[#111111]'
      : plan.id === 'monthly'
        ? 'border-[#E4E4E7] bg-[#F7F7F8] text-[#111111]'
        : 'border-[#EAE6D8] bg-[#FAF9F4] text-[#111111]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${plan.name} details`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Pure alpha scrim without backdrop-filter blur eliminates zoom frame drops */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="absolute inset-0 bg-[#111111]/78"
      />

      <div
        ref={cardRef}
        style={{
          boxShadow: '0 32px 64px -16px rgba(0, 0, 0, 0.42)',
          willChange: 'transform, opacity',
        }}
        className={`relative z-10 w-full max-w-[28.75rem] overflow-hidden rounded-[1.25rem] border p-7 sm:p-8 ${surfaceClass}`}
      >
        <BgComponent />

        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4">
            <span
              className={`lt-font-other inline-flex items-center rounded-full px-3 py-1 text-[0.75rem] ${
                isDark
                  ? 'border border-[#FFFFFF]/20 bg-[#FFFFFF]/15 text-[#FFFFFF]'
                  : plan.isTrial
                    ? 'bg-[#111111] text-[#FFFFFF]'
                    : 'border border-[#000000]/10 bg-[#FFFFFF]/85 text-[#27272A]'
              }`}
            >
              {badge}
            </span>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close plan details"
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                isDark
                  ? 'border-[#FFFFFF]/20 bg-[#FFFFFF]/10 text-[#FFFFFF]/80 hover:border-[#FFFFFF] hover:bg-[#FFFFFF]/20 hover:text-[#FFFFFF]'
                  : 'border-[#000000]/10 bg-[#FFFFFF]/85 text-[#52525B] hover:border-[#111111] hover:bg-[#FFFFFF] hover:text-[#111111]'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5">
            <PlanPriceLockup
              price={plan.price}
              originalPrice={plan.originalPrice}
              discountQualifier={plan.discountQualifier}
              highlight={isDark}
              isDark={isDark}
              size="modal"
            />
            <div className="lt-font-other mt-1.5 text-[2.125rem]">
              {plan.interval}
            </div>
          </div>

          <p className={`lt-font-inside mt-4 text-[0.90625rem] leading-[1.55] ${isDark ? 'text-[#FFFFFF]/80' : 'text-[#52525B]'}`}>
            {plan.description}{' '}
            <span className={`spectral-semibold-italic ${isDark ? 'text-[#FFFFFF]' : 'text-[#111111]'}`}>
              ({plan.dailyEquivalent})
            </span>
          </p>

          <ul className={`mt-6 space-y-2.5 border-t pt-5 ${isDark ? 'border-[#FFFFFF]/15' : 'border-[#000000]/10'}`}>
            {plan.features.map((feature) => (
              <li
                key={feature}
                className={`lt-font-inside flex items-start gap-2.5 text-[0.84375rem] leading-[1.45] ${
                  isDark ? 'text-[#FFFFFF]/90' : 'text-[#27272A]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    isDark ? 'border-[#FFFFFF]/20 bg-[#FFFFFF]/10' : 'border-[#000000]/15 bg-[#FFFFFF]/85'
                  }`}
                >
                  <Check className={`h-2.5 w-2.5 ${isDark ? 'text-[#FFFFFF]' : 'text-[#111111]'}`} />
                </span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7">
            <a
              href={`/signup?plan=${plan.id}`}
              onClick={(e) => {
                if (!onStartTrial || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onClose();
                onStartTrial(plan.id);
              }}
              className={`lt-font-other flex h-12 w-full items-center justify-center rounded-[0.625rem] text-[0.8125rem] uppercase tracking-[0.08em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                isDark
                  ? 'border border-[#3F3F46] bg-[#27272A] text-[#F4F4F5] hover:bg-[#3F3F46]'
                  : 'bg-[#111111] text-[#FFFFFF] hover:bg-[#27272A]'
              }`}
            >
              {plan.ctaLabel ?? 'Get Started'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
