import * as React from 'react';
import { Cpu } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FlippableCreditCardProps extends React.HTMLAttributes<HTMLDivElement> {
  cardholderName: string;
  planLabel: string;
  badgeText?: string;
  sinceDate?: string | null;
  expiryDate: string;
  brandLogo?: React.ReactNode;
  surfaceClassName?: string;
  nameColorClassName?: string;
  stripClassName?: string;
}

/**
 * Compact flippable membership card that flips 180deg in 3D on hover to reveal
 * plan validity dates without card numbers or internal element animations.
 */
const FlippableCreditCard = React.forwardRef<HTMLDivElement, FlippableCreditCardProps>(
  (
    {
      className,
      cardholderName,
      planLabel,
      badgeText,
      sinceDate,
      expiryDate,
      brandLogo,
      surfaceClassName,
      nameColorClassName,
      stripClassName,
      ...props
    },
    ref,
  ) => {
    return (
      <div
        className={cn('group h-[104px] w-[176px] shrink-0 [perspective:1000px]', className)}
        ref={ref}
        {...props}
      >
        <div className="relative h-full w-full rounded-2xl shadow-[0_6px_18px_-6px_rgba(17,17,17,0.22)] transition-transform duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
          {/* --- CARD FRONT --- */}
          <div
            className={cn(
              'absolute inset-0 h-full w-full rounded-2xl [backface-visibility:hidden] overflow-hidden',
              surfaceClassName || 'bg-card text-card-foreground',
            )}
          >
            <div className="relative flex h-full flex-col justify-between px-3 py-2.5">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {brandLogo}
                  <span className="cf-dash-allo-heading text-[10px] tracking-[0.14em] uppercase truncate">
                    CrestFlow
                  </span>
                </div>
                <Cpu className="h-3.5 w-3.5 opacity-60 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              </div>

              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="cf-dash-allo-sub text-[8px] uppercase tracking-[0.1em] opacity-65 truncate">
                    {planLabel}
                  </p>
                  <p
                    className={cn(
                      'cf-dash-allo-num text-[11px] font-semibold tracking-[0.06em] uppercase truncate mt-0.5',
                      nameColorClassName,
                    )}
                  >
                    {cardholderName}
                  </p>
                </div>
                {badgeText && (
                  <span className="cf-dash-allo-num text-[8.5px] uppercase tracking-[0.08em] opacity-85 shrink-0">
                    {badgeText}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* --- CARD BACK (HOVER REVEAL) --- */}
          <div
            className={cn(
              'absolute inset-0 h-full w-full rounded-2xl [backface-visibility:hidden] [transform:rotateY(180deg)] overflow-hidden',
              surfaceClassName || 'bg-card text-card-foreground',
            )}
          >
            <div className="flex h-full flex-col justify-between pb-2.5">
              <div className={cn('mt-2.5 h-5 w-full', stripClassName || 'bg-neutral-900')} />
              <div className="px-3 flex items-end justify-between gap-2">
                {sinceDate ? (
                  <div className="text-left">
                    <p className="cf-dash-allo-sub text-[7.5px] uppercase tracking-[0.1em] opacity-65">
                      Since
                    </p>
                    <p className="cf-dash-allo-num text-[10px] font-medium">{sinceDate}</p>
                  </div>
                ) : (
                  <div className="text-left">
                    <p className="cf-dash-allo-sub text-[7.5px] uppercase tracking-[0.1em] opacity-65">
                      Tier
                    </p>
                    <p className={cn('cf-dash-allo-num text-[10px] font-medium truncate max-w-[78px]', nameColorClassName)}>
                      {planLabel}
                    </p>
                  </div>
                )}
                <div className="text-right">
                  <p className="cf-dash-allo-sub text-[7.5px] uppercase tracking-[0.1em] opacity-65">
                    Expires
                  </p>
                  <p className={cn('cf-dash-allo-num text-[10px] font-medium', nameColorClassName)}>
                    {expiryDate}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

FlippableCreditCard.displayName = 'FlippableCreditCard';

export { FlippableCreditCard };
