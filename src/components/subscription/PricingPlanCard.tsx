import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import type { PlanPricing } from '../../shared/pricing';
import { PlanPriceLockup } from './PlanPriceLockup';
import {
  TrialModalBg,
  SquishyBgCircles,
  SquishyBgBlocks,
  SquishyBgDiamonds,
} from '../../test-landing/PricingSquishyBg';

interface PricingPlanCardProps {
  plan: PlanPricing;
  onSelect: (plan: PlanPricing) => void;
  isCurrentPlan?: boolean;
  trialDisabled?: boolean;
  isLoading?: boolean;
  isAnyLoading?: boolean;
  dark: boolean;
}

const BG_MAP: Record<PlanPricing['id'], React.FC<{ active?: boolean; dark?: boolean }>> = {
  trial: TrialModalBg,
  monthly: SquishyBgCircles,
  quarterly: SquishyBgBlocks,
  yearly: SquishyBgDiamonds,
};

const getCardSurfaceClass = (plan: PlanPricing, dark: boolean): string => {
  if (plan.id === 'yearly') {
    return dark
      ? 'border-[#3F3F46] bg-[#1C1C22] text-[#F4F5F7] hover:border-[#52525B]'
      : 'border-[#18181B] bg-[#141417] text-[#FFFFFF] hover:border-[#3F3F46]';
  }
  if (plan.id === 'trial') {
    return dark
      ? 'border-[#27272A] bg-[#121215] text-[#F4F5F7] hover:border-[#3F3F46]'
      : 'border-[#E6DFC5] bg-[#FAF6E8] text-[#111111] hover:border-[#CBBF96]';
  }
  if (plan.id === 'monthly') {
    return dark
      ? 'border-[#292930] bg-[#141418] text-[#F4F5F7] hover:border-[#3F3F46]'
      : 'border-[#E4E4E7] bg-[#F7F7F8] text-[#111111] hover:border-[#A1A1AA]';
  }
  return dark
    ? 'border-[#2C2C34] bg-[#16161B] text-[#F4F5F7] hover:border-[#454552]'
    : 'border-[#EAE6D8] bg-[#FAF9F4] text-[#111111] hover:border-[#A1A1AA]';
};

const getBadgeClass = (isBest: boolean, isTrial: boolean, dark: boolean): string => {
  if (isBest) {
    return dark
      ? 'border border-[#F4F5F7]/25 bg-[#F4F5F7]/12 text-[#F4F5F7]'
      : 'border border-[#FFFFFF]/20 bg-[#FFFFFF]/15 text-[#FFFFFF]';
  }
  if (dark) {
    return 'border border-[#2E2E36] bg-[#1D1D23] text-[#D4D4D8]';
  }
  return isTrial
    ? 'border border-[#DFD5B5] bg-[#FFFFFF]/85 text-[#27272A]'
    : 'border border-[#000000]/10 bg-[#FFFFFF]/80 text-[#27272A]';
};

const getCtaClass = (isBest: boolean, isCurrentPlan: boolean, dark: boolean): string => {
  if (isCurrentPlan) {
    return isBest || dark
      ? 'border border-[#FFFFFF]/15 bg-[#FFFFFF]/10 text-[#A1A1AA] cursor-default'
      : 'border border-[#D4D4D8] bg-[#E4E4E7] text-[#52525B] cursor-default';
  }
  if (isBest) {
    return dark
      ? 'bg-[#F4F5F7] text-[#09090B] group-hover:bg-[#FFFFFF]'
      : 'border border-[#3F3F46] bg-[#27272A] text-[#F4F4F5] group-hover:bg-[#3F3F46]';
  }
  return dark
    ? 'border border-[#2E2E36] bg-[#212127] text-[#F4F5F7] group-hover:bg-[#2A2A32]'
    : 'bg-[#111111] text-[#FFFFFF] group-hover:bg-[#27272A]';
};

/**
 * Single shaded squishy bubble plan card matching Landing's monochrome aesthetic
 * while triggering Trial activation or Razorpay Checkout directly on click.
 */
export const PricingPlanCard: React.FC<PricingPlanCardProps> = ({
  plan,
  onSelect,
  isCurrentPlan = false,
  trialDisabled = false,
  isLoading = false,
  isAnyLoading = false,
  dark,
}) => {
  const isDisabled = isCurrentPlan || trialDisabled || isLoading || isAnyLoading;
  const isTrial = Boolean(plan.isTrial || plan.id === 'trial');
  const isBest = Boolean(plan.isBestValue);
  const BgComponent = BG_MAP[plan.id] || SquishyBgCircles;

  const badgeText = isCurrentPlan
    ? 'Current Plan'
    : trialDisabled
      ? 'Used'
      : plan.savingsBadge || (isTrial ? 'Free Trial · No Card' : 'Monthly');

  const shortActionLabel = isTrial
    ? 'START FREE TRIAL'
    : (plan.ctaLabel || `Choose ${plan.name.replace(/^Pro\s+/i, '')}`).toUpperCase();
  const buttonLabel = isLoading
    ? isTrial
      ? 'STARTING TRIAL...'
      : 'OPENING CHECKOUT...'
    : isCurrentPlan
      ? 'CURRENT PLAN'
      : trialDisabled
        ? 'TRIAL ALREADY USED'
        : shortActionLabel;

  return (
    <motion.article
      initial="rest"
      whileHover={isDisabled ? 'rest' : 'hover'}
      animate={isLoading ? 'hover' : 'rest'}
      onClick={() => {
        if (!isDisabled) onSelect(plan);
      }}
      className={`group relative flex h-full min-h-[23.25rem] flex-col justify-between overflow-hidden rounded-[1.125rem] border p-6 xl:p-7 transition-colors duration-200 ${
        isDisabled ? 'cursor-default' : 'cursor-pointer'
      } ${getCardSurfaceClass(plan, dark)}`}
      style={{
        boxShadow: isBest || dark ? 'var(--lt-shadow-dark-3d)' : 'var(--lt-shadow-3d)',
      }}
    >
      <BgComponent active={isLoading} dark={dark} />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <span
          className={`lt-font-other inline-flex items-center rounded-full px-3 py-1 text-[0.6875rem] tracking-wide ${getBadgeClass(
            isBest,
            isTrial,
            dark,
          )}`}
        >
          {badgeText}
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            isCurrentPlan ? 'opacity-40' : 'group-hover:-translate-y-0.5 group-hover:translate-x-0.5'
          } ${isBest || dark ? 'text-[#A1A1AA] group-hover:text-[#FFFFFF]' : 'text-[#52525B] group-hover:text-[#111111]'}`}
        />
      </div>

      <div className="relative z-10 mt-9 mb-auto">
        <PlanPriceLockup
          price={plan.price}
          originalPrice={plan.originalPrice}
          discountQualifier={plan.discountQualifier}
          highlight={isBest}
          isDark={isBest || dark}
          size="card"
        />
        <div className="lt-font-other mt-1.5 text-[1.9375rem]">
          {plan.interval}
        </div>
        <p
          className={`lt-font-inside mt-5 min-h-[2.8125rem] text-[0.84375rem] leading-[1.58] ${
            isBest || dark ? 'text-[#D4D4D8]' : 'text-[#3F3F46]'
          }`}
        >
          {plan.description}{' '}
          <span
            className={`spectral-regular-italic ${
              isBest || dark ? 'text-[#A1A1AA]' : 'text-[#52525B]'
            }`}
          >
            {plan.dailyEquivalent}
          </span>
        </p>
      </div>

      <div className="relative z-10 pt-7">
        <button
          type="button"
          disabled={isDisabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!isDisabled) onSelect(plan);
          }}
          className={`lt-font-other flex h-11 w-full items-center justify-center gap-2 rounded-[0.625rem] text-[0.75rem] tracking-[0.04em] transition-colors ${getCtaClass(
            isBest,
            isCurrentPlan,
            dark,
          )}`}
        >
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{buttonLabel}</span>
        </button>
      </div>
    </motion.article>
  );
};
