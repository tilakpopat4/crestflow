import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { PlanPricing, TRIAL_PROMISE_COPY } from '../../shared/pricing';

interface PricingCardProps {
  plan: PlanPricing;
  isCurrentPlan?: boolean;
  isTrialUsed?: boolean;
  isSelected?: boolean;
  loading?: boolean;
  disclosureText?: string;
  onSelect: (plan: PlanPricing) => void;
}

/**
 * Pricing tier card styled in obsidian Section 9 tokens.
 * Yearly Best-Value card receives subtle permitted #E1002D border highlight & badge.
 */
export const PricingCard: React.FC<PricingCardProps> = ({
  plan,
  isCurrentPlan = false,
  isTrialUsed = false,
  isSelected = false,
  loading = false,
  disclosureText,
  onSelect,
}) => {
  const isTrial = Boolean(plan.isTrial || plan.id === 'trial');
  const isBestValue = Boolean(plan.isBestValue);
  const perDayText =
    !isTrial && plan.durationDays > 0
      ? `~₹${Math.max(1, Math.round(plan.price / plan.durationDays))}/day`
      : null;

  const isDisabled = loading || isCurrentPlan || (isTrial && isTrialUsed);

  return (
    <div
      className={`rounded-xl p-5 flex flex-col justify-between transition-colors ${
        isBestValue
          ? 'bg-bg-surface-raised border best-value-glow'
          : isSelected
          ? 'bg-bg-surface-raised border border-input-border-error'
          : 'bg-bg-surface border border-border-default'
      }`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2 min-h-[1.5rem]">
          <span className="text-sm font-semibold text-text-primary">{plan.name}</span>
          {isBestValue ? (
            <span className="px-[9px] py-[3px] rounded bg-bg-app text-[10px] font-semibold uppercase tracking-wider text-text-primary shrink-0">
              Best value
            </span>
          ) : (
            plan.savingsBadge && (
              <span className="px-[9px] py-[3px] rounded bg-bg-surface-raised text-[10px] font-semibold text-text-primary shrink-0">
                {plan.savingsBadge}
              </span>
            )
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-baseline gap-1.5">
            <span className="font-anton-display text-3xl text-text-primary tabular-figures">
              ₹{plan.price}
            </span>
            <span className="text-xs text-text-secondary">{plan.periodLabel}</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-text-secondary tabular-figures min-h-[1rem]">
            {isTrial ? (
              <span>No card needed · 7 days full access</span>
            ) : (
              <>
                <span>~₹{plan.monthlyEquivalent}/mo</span>
                {perDayText && <span>· {perDayText}</span>}
                {plan.savingsBadge && isBestValue && (
                  <span className="text-text-primary font-semibold">· {plan.savingsBadge}</span>
                )}
              </>
            )}
          </div>
        </div>

        <p className="text-xs text-text-secondary leading-relaxed min-h-[2.25rem]">
          {isTrial ? TRIAL_PROMISE_COPY : plan.description}
        </p>

        <ul className="space-y-2 pt-2 border-t border-border-default">
          {plan.features.slice(0, 4).map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-xs text-text-primary">
              <Check size={13} className="text-text-primary shrink-0 mt-0.5" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 space-y-2.5">
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onSelect(plan)}
          className={`w-full py-[11px] px-[17px] rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 border-0 transition-colors duration-150 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg ${
            isBestValue || isTrial
              ? 'bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg'
              : isSelected
              ? 'bg-bg-surface hover:bg-btn-secondary-hover text-text-primary'
              : 'bg-bg-surface-raised hover:bg-btn-secondary-hover text-text-primary'
          }`}
        >
          {loading && <Loader2 size={13} className="animate-spin" />}
          <span>
            {isCurrentPlan
              ? 'Current plan'
              : isTrial && isTrialUsed
              ? 'Trial already used'
              : isTrial
              ? 'Start 7-day free trial'
              : `Choose ${plan.name.replace('Pro ', '')}`}
          </span>
        </button>

        {disclosureText && (
          <p className="text-[11px] text-text-secondary text-center leading-snug">
            {disclosureText}
          </p>
        )}
      </div>
    </div>
  );
};

export default PricingCard;
