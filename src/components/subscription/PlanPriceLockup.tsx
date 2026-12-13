import React from 'react';
import { getPlanDiscountPercent } from '../../shared/pricing';

export interface PlanPriceLockupProps {
  price: number;
  originalPrice?: number;
  discountQualifier?: string;
  highlight?: boolean;
  isDark?: boolean;
  size?: 'card' | 'modal' | 'compact';
}

/**
 * Shared pricing typography lockup rendering the selling price alongside an
 * equally visible full-contrast stroked reference price and inline % OFF label.
 */
export const PlanPriceLockup: React.FC<PlanPriceLockupProps> = ({
  price,
  originalPrice,
  discountQualifier,
  highlight = false,
  isDark = false,
  size = 'card',
}) => {
  const discountPct = getPlanDiscountPercent(price, originalPrice);
  const formattedPrice = price.toLocaleString('en-IN');
  const formattedOriginalPrice = originalPrice ? originalPrice.toLocaleString('en-IN') : null;
  const discountLabel =
    discountPct !== null
      ? discountQualifier
        ? `${discountPct}% OFF · ${discountQualifier}`
        : `${discountPct}% OFF`
      : null;

  if (size === 'compact') {
    return (
      <span className="inline-flex flex-wrap items-baseline justify-end gap-1.5">
        <span className="text-sm font-semibold text-text-primary tabular-nums">
          ₹{formattedPrice}/
        </span>
        {formattedOriginalPrice && (
          <del
            aria-label={`Original price ₹${formattedOriginalPrice}`}
            className="text-xs font-semibold text-text-primary tabular-nums line-through decoration-[1.5px] decoration-current"
          >
            ₹{formattedOriginalPrice}/-
          </del>
        )}
        {discountLabel && (
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-[0.02em] whitespace-nowrap ${
              highlight
                ? 'bg-btn-primary-bg text-btn-primary-fg'
                : 'border border-border-default bg-bg-surface-raised text-text-primary'
            }`}
          >
            {discountLabel}
          </span>
        )}
      </span>
    );
  }

  const sellingSizeClass = size === 'modal' ? 'text-[2.625rem] sm:text-[2.875rem]' : 'text-[2.25rem] xl:text-[2.5rem]';
  const strokedSizeClass = size === 'modal' ? 'text-[1.375rem] sm:text-[1.5rem]' : 'text-[1.1875rem] xl:text-[1.25rem]';
  const badgeSizeClass = size === 'modal' ? 'px-2 py-0.5 text-[0.75rem]' : 'px-1.5 py-0.5 text-[0.6875rem]';

  const strokedInkClass = isDark
    ? 'text-[#FFFFFF] decoration-[#FFFFFF]'
    : 'text-[#111111] decoration-[#111111]';

  const badgeSurfaceClass = highlight
    ? isDark
      ? 'bg-[#FFFFFF] text-[#111111]'
      : 'bg-[#111111] text-[#FFFFFF]'
    : isDark
      ? 'border border-[#FFFFFF]/35 bg-[#FFFFFF]/10 text-[#FFFFFF]'
      : 'border border-[#111111]/30 bg-[#FFFFFF]/80 text-[#111111]';

  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5">
      <span className={`lt-font-number whitespace-nowrap ${sellingSizeClass}`}>
        ₹{formattedPrice}/
      </span>
      {formattedOriginalPrice && (
        <span className="inline-flex flex-wrap items-baseline gap-1.5">
          <del
            aria-label={`Original price ₹${formattedOriginalPrice}`}
            className={`lt-font-number whitespace-nowrap line-through decoration-2 ${strokedSizeClass} ${strokedInkClass}`}
          >
            ₹{formattedOriginalPrice}/-
          </del>
          {discountLabel && (
            <span
              className={`lt-font-other inline-flex items-center rounded-[0.375rem] font-semibold tracking-[0.02em] whitespace-nowrap ${badgeSizeClass} ${badgeSurfaceClass}`}
            >
              {discountLabel}
            </span>
          )}
        </span>
      )}
    </div>
  );
};
