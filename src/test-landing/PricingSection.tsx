import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, useReducedMotion, type Transition } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { ALL_DISPLAY_PLANS, type PlanPricing } from '../shared/pricing';
import { PlanPriceLockup } from '../components/subscription/PlanPriceLockup';
import {
  SquishyBgBlocks,
  SquishyBgCircles,
  SquishyBgDiamonds,
  TrialModalBg,
} from './PricingSquishyBg';

gsap.registerPlugin(ScrollTrigger);

export interface PricingZoomPayload {
  plan: PlanPricing;
  sourceRect: DOMRect;
}

export interface PricingSectionProps {
  /** Triggers the crisp GSAP single-card zoom overlay without disturbing page layout. */
  onZoomPlan: (payload: PricingZoomPayload) => void;
  /** Optional SPA callback for switching directly into the Sign In form. */
  onSignIn?: () => void;
}

const CARD_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 30,
  mass: 0.6,
};

const LANDING_CARD_TAGLINES: Record<string, string> = {
  trial: '7 Day Trial, No Card Needed.',
  monthly: 'Starter Pack For Beginners.',
  quarterly: '3 Monthly Saver Pack.',
  yearly: 'Yearly Mega Saver Pack.',
};

const BG_COMPONENTS: Record<string, React.FC<{ active?: boolean }>> = {
  trial: TrialModalBg,
  monthly: SquishyBgCircles,
  quarterly: SquishyBgBlocks,
  yearly: SquishyBgDiamonds,
};

/**
 * 4-column side-by-side pricing showcase (7-Day Trial, Monthly, Quarterly, Yearly)
 * with identical card geometry, snappy GSAP ScrollTrigger staggered reveal,
 * persistent post-click ambient motion, and single-card click-to-zoom.
 */
export const PricingSection: React.FC<PricingSectionProps> = ({ onZoomPlan, onSignIn }) => {
  const [persistedId, setPersistedId] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const steps = gsap.utils.toArray<HTMLElement>('.lt-pricing-step', root);
      if (!steps.length) return;

      gsap.fromTo(
        steps,
        { y: 20, opacity: 0, scale: 0.985 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.36,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: root,
            start: 'top 86%',
            once: true,
          },
        }
      );
    }, root);

    return () => ctx.revert();
  }, []);

  const openFromElement = (plan: PlanPricing, el: HTMLElement | null) => {
    if (!el) return;
    setPersistedId(plan.id);
    onZoomPlan({ plan, sourceRect: el.getBoundingClientRect() });
  };

  return (
    <section
      id="pricing"
      ref={sectionRef}
      aria-label="Pricing plans"
      className="mx-auto w-full max-w-[76.25rem] bg-[#FFFFFF] px-6 pt-6 pb-12 sm:px-10 sm:pt-10 sm:pb-16"
    >
      {/* 4 side-by-side pricing cards sharing identical height & shape */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {ALL_DISPLAY_PLANS.map((plan) => {
          const isDark = Boolean(plan.isBestValue);
          const isTrial = Boolean(plan.isTrial);
          const isMonthly = plan.id === 'monthly';
          const isPersisted = persistedId === plan.id;
          const badgeLabel = plan.savingsBadge ?? plan.tabLabel ?? plan.name;
          const BgComponent = BG_COMPONENTS[plan.id] ?? SquishyBgCircles;

          const surfaceClass = isDark
            ? 'border-[#18181B] bg-[#141417] text-[#FFFFFF]'
            : isTrial
              ? 'border-[#E6DFC5] bg-[#FAF6E8] text-[#111111]'
              : isMonthly
                ? 'border-[#E4E4E7] bg-[#F7F7F8] text-[#111111]'
                : 'border-[#EAE6D8] bg-[#FAF9F4] text-[#111111]';

          return (
            <div key={plan.id} className="lt-pricing-step h-full">
              <motion.article
                ref={(el) => {
                  cardRefs.current[plan.id] = el;
                }}
                initial="rest"
                animate="rest"
                whileHover={reduced ? undefined : 'hover'}
                variants={{
                  rest: { scale: 1 },
                  hover: { scale: 1.02 },
                }}
                transition={CARD_SPRING}
                onClick={(e) => {
                  e.currentTarget.blur();
                  openFromElement(plan, cardRefs.current[plan.id]);
                }}
                role="button"
                tabIndex={0}
                aria-pressed={isPersisted}
                aria-label={`Inspect ${plan.name} — ₹${plan.price} ${plan.periodLabel}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openFromElement(plan, cardRefs.current[plan.id]);
                  }
                }}
                className={`group relative flex h-full min-h-[23.25rem] cursor-pointer flex-col justify-between overflow-hidden rounded-[1.125rem] border p-6 xl:p-7 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${surfaceClass} ${
                  isPersisted
                    ? isDark
                      ? 'border-[#3F3F46]'
                      : isTrial
                        ? 'border-[#CBBF96]'
                        : 'border-[#A1A1AA] ring-1 ring-[#111111]/15'
                    : ''
                }`}
                style={{
                  boxShadow: isDark
                    ? isPersisted
                      ? 'var(--lt-shadow-dark-3d-hover)'
                      : 'var(--lt-shadow-dark-3d)'
                    : isPersisted
                      ? 'var(--lt-shadow-3d-hover)'
                      : 'var(--lt-shadow-3d)',
                  willChange: 'transform',
                }}
              >
                {!reduced && <BgComponent active={isPersisted} />}

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`lt-font-sub inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.65rem] font-semibold tracking-[0.04em] uppercase ${
                        isDark
                          ? 'border border-[#FFFFFF]/20 bg-[#FFFFFF]/15 text-[#FFFFFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                          : isTrial
                            ? 'border border-[#D8CBA0] bg-[#FFFFFF]/95 text-[#18181B] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_3px_rgba(17,17,17,0.06)]'
                            : 'border border-[#000000]/10 bg-[#FFFFFF]/85 text-[#27272A] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(17,17,17,0.04)]'
                      }`}
                    >
                      {isTrial ? 'Free Trial · No Card' : badgeLabel}
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        isDark ? 'text-[#FFFFFF]/60 group-hover:text-[#FFFFFF]' : 'text-[#71717A] group-hover:text-[#111111]'
                      }`}
                    />
                  </div>

                  {/* Smoothly scaled price typography */}
                  <motion.div
                    variants={{
                      rest: { scale: 0.94 },
                      hover: { scale: 1.02 },
                    }}
                    transition={CARD_SPRING}
                    className="mt-6 origin-top-left"
                  >
                    <PlanPriceLockup
                      price={plan.price}
                      originalPrice={plan.originalPrice}
                      discountQualifier={plan.discountQualifier}
                      highlight={isDark}
                      isDark={isDark}
                      size="card"
                    />
                    <div className="lt-font-other mt-1 text-[1.9375rem]">
                      {plan.interval}
                    </div>
                  </motion.div>

                  <p
                    className={`lt-font-inside mt-5 min-h-[2.8125rem] text-[0.84375rem] leading-[1.58] ${
                      isDark ? 'text-[#FFFFFF]/80' : 'text-[#52525B]'
                    }`}
                  >
                    {LANDING_CARD_TAGLINES[plan.id] ?? plan.description}{' '}
                    <span
                      className={`spectral-regular-italic ${
                        isDark ? 'text-[#FFFFFF]' : 'text-[#111111]'
                      }`}
                    >
                      {plan.dailyEquivalent}
                    </span>
                  </p>
                </div>

                {/* Consistent high-contrast rectangular CTA across all 4 cards */}
                <div className="relative z-20 mt-7 pt-2">
                  <span
                    className={`lt-font-other flex h-11 w-full items-center justify-center rounded-[0.625rem] text-[0.75rem] uppercase tracking-[0.08em] transition-colors duration-200 ${
                      isDark
                        ? 'border border-[#3F3F46] bg-[#27272A] text-[#F4F4F5] group-hover:bg-[#3F3F46]'
                        : 'bg-[#111111] text-[#FFFFFF] group-hover:bg-[#27272A]'
                    }`}
                  >
                    {isTrial ? 'Start Free Trial' : 'View Details'}
                  </span>
                </div>
              </motion.article>
            </div>
          );
        })}
      </div>

      {/* Bottom centered action buttons */}
      <div className="lt-pricing-step mt-9 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => {
            const target = ALL_DISPLAY_PLANS.find((p) => p.id === persistedId) ?? ALL_DISPLAY_PLANS[3];
            openFromElement(target, cardRefs.current[target.id]);
          }}
          className="lt-font-other inline-flex h-11 min-w-[10.25rem] cursor-pointer items-center justify-center rounded-[0.625rem] bg-[#111111] px-6 text-[0.875rem] text-[#FFFFFF] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#27272A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          style={{ boxShadow: 'var(--lt-shadow-sm)' }}
        >
          Choose Plan
        </button>
        <a
          href="/signin"
          onClick={(e) => {
            if (!onSignIn || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            onSignIn();
          }}
          className="lt-font-other inline-flex h-11 min-w-[10.25rem] items-center justify-center rounded-[0.625rem] border border-[#D4D4D8] bg-[#FAF9F4] px-6 text-[0.875rem] text-[#111111] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#111111] hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          style={{ boxShadow: 'var(--lt-shadow-sm)' }}
        >
          Sign In
        </a>
      </div>
    </section>
  );
};
