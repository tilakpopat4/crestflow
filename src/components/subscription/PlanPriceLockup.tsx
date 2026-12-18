/**
 * Shared price lockup displaying current INR price, optional struck-through original price,
 * and optional intro discount qualifier across pricing cards, zoom modal, and upgrade sheet.
 */

import React from 'react';

export interface PlanPriceLockupProps {
  price: number;
  originalPrice?: number;
  discountQualifier?: string;
  highlight?: boolean;
  isDark?: boolean;
  size?: 'compact' | 'card' | 'modal';
}

/**
 * Formats an INR price integer consistently with Indian digit grouping.
 */
function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

/**
 * Renders the pricing lockup in compact, card, or modal display scales.
 */
export const PlanPriceLockup: React.FC<PlanPriceLockupProps> = ({
  price,
  originalPrice,
  discountQualifier,
  highlight = false,
  isDark = false,
  size = 'card',
}) => {
  const hasDiscount = typeof originalPrice === 'number' && originalPrice > price;

  if (size === 'compact') {
    return (
      <span className="inline-flex items-baseline gap-1.5 tabular-figures">
        {hasDiscount && (
          <span className="text-xs font-medium text-text-secondary line-through">
            {formatInr(originalPrice)}
          </span>
        )}
        <span
          className={`text-sm font-semibold ${
            highlight ? 'text-text-primary' : 'text-text-primary'
          }`}
        >
          {formatInr(price)}
        </span>
        {discountQualifier && (
          <span className="text-[11px] font-medium text-text-secondary">
            {discountQualifier}
          </span>
        )}
      </span>
    );
  }

  const priceSizeClass =
    size === 'modal'
      ? 'lt-font-number font-bold text-[3.25rem] leading-none tracking-tight'
      : 'lt-font-number font-bold text-[2.75rem] leading-none tracking-tight';

  const mutedClass = isDark ? 'text-[#A1A1AA]' : 'text-[#71717A]';

  return (
    <div className="flex flex-wrap items-baseline gap-2.5 tabular-figures">
      <span className={`${priceSizeClass} text-current`}>
        {formatInr(price)}
      </span>
      {hasDiscount && (
        <span className={`text-base font-medium line-through ${mutedClass}`}>
          {formatInr(originalPrice)}
        </span>
      )}
      {discountQualifier && (
        <span className={`text-[11px] font-medium uppercase tracking-wider ${mutedClass}`}>
          {discountQualifier}
        </span>
      )}
    </div>
  );
};

export default PlanPriceLockup;
