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
      <div className="cf-client-form-track grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1.5">
        <motion.button
          type="button"
          onClick={() => onChange('per_reel')}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          className={`relative p-3 rounded-[14px] text-left cursor-pointer border-0 bg-transparent select-none transition-colors duration-150 ${
            paymentBasis === 'per_reel'
              ? 'text-text-primary'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {paymentBasis === 'per_reel' && (
            <motion.div
              layoutId="activePaymentBasisIndicator"
              className="cf-client-form-segment-active absolute inset-0 z-0"
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 500, damping: 35 }
              }
            />
          )}
          <div className="relative z-10">
            <div className="text-xs font-semibold">{craftConfig.perUnitTitle}</div>
            <div className="text-[11px] mt-0.5 text-text-secondary">{craftConfig.perUnitSubtitle}</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => onChange('monthly_retainer')}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
          className={`relative p-3 rounded-[14px] text-left cursor-pointer border-0 bg-transparent select-none transition-colors duration-150 ${
            paymentBasis === 'monthly_retainer'
              ? 'text-text-primary'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {paymentBasis === 'monthly_retainer' && (
            <motion.div
              layoutId="activePaymentBasisIndicator"
              className="cf-client-form-segment-active absolute inset-0 z-0"
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 500, damping: 35 }
              }
            />
          )}
          <div className="relative z-10">
            <div className="text-xs font-semibold">Monthly Fixed Amount</div>
            <div className="text-[11px] mt-0.5 text-text-secondary">Fixed monthly fee</div>
          </div>
        </motion.button>
      </div>
    </div>
  );
};

export default RatesBasisSelector;

