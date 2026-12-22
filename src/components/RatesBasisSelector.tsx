import React from 'react';
import { motion } from 'motion/react';
import { FreelancerCraftConfig, getFreelancerCraftConfig } from '../lib/freelancerCraft';

interface RatesBasisSelectorProps {
  paymentBasis: 'per_reel' | 'monthly_retainer';
  onChange: (basis: 'per_reel' | 'monthly_retainer') => void;
  shouldReduceMotion: boolean | null;
  craftConfig?: FreelancerCraftConfig;
}

/**
 * Payment basis switcher with flat light background styling and spring animation.
 */
export const RatesBasisSelector: React.FC<RatesBasisSelectorProps> = ({
  paymentBasis,
  onChange,
  shouldReduceMotion,
  craftConfig: providedCraftConfig,
}) => {
  const craftConfig = providedCraftConfig || getFreelancerCraftConfig(null);
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-text-secondary">
        Payment Basis / Billing Type *
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-bg-surface p-1 rounded-xl">
        <motion.button
          type="button"
          onClick={() => onChange('per_reel')}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          className={`relative p-3 rounded-lg text-left cursor-pointer border-0 select-none transition-colors duration-120 ${
            paymentBasis === 'per_reel'
              ? 'text-text-primary'
              : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised active:bg-bg-surface-raised'
          }`}
        >
          {paymentBasis === 'per_reel' && (
            <motion.div
              layoutId="activePaymentBasisIndicator"
              className="absolute inset-0 bg-bg-surface-raised rounded-lg z-0"
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 500, damping: 35 }
              }
            />
          )}
          <div className="relative z-10">
            <div className="text-xs font-bold">{craftConfig.perUnitTitle}</div>
            <div className="text-[11px] mt-0.5">{craftConfig.perUnitSubtitle}</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => onChange('monthly_retainer')}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          className={`relative p-3 rounded-lg text-left cursor-pointer border-0 select-none transition-colors duration-120 ${
            paymentBasis === 'monthly_retainer'
              ? 'text-text-primary'
              : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface-raised active:bg-bg-surface-raised'
          }`}
        >
          {paymentBasis === 'monthly_retainer' && (
            <motion.div
              layoutId="activePaymentBasisIndicator"
              className="absolute inset-0 bg-bg-surface-raised rounded-lg z-0"
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 500, damping: 35 }
              }
            />
          )}
          <div className="relative z-10">
            <div className="text-xs font-bold">Monthly Fixed Amount</div>
            <div className="text-[11px] mt-0.5">Fixed monthly fee</div>
          </div>
        </motion.button>
      </div>
    </div>
  );
};

export default RatesBasisSelector;

