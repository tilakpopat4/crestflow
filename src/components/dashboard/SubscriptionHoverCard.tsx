import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import Logo from '../Logo';
import { CreditCard3D } from '../ui/CreditCard3D';
import { useAccess } from '../../hooks/useAccess';
import {
  ContactlessSvg,
  EmvChipSvg,
  fmtShortDate,
  resolveCardPalette,
  resolvePlanLabel,
} from './subscriptionCardTheme';

interface SubscriptionHoverCardProps {
  memberName?: string | null;
  onOpenPricing?: () => void;
}

/**
 * 3D-tilting American Express-inspired Membership Card synced to CrestFlow main landing palette
 * and active subscription tier, featuring our CrestFlow Logo and GSAP interior animations.
 */
export function SubscriptionHoverCard({ memberName, onOpenPricing }: SubscriptionHoverCardProps) {
  const access = useAccess();
  const rootRef = useRef<HTMLDivElement>(null);
  const hoverTlRef = useRef<gsap.core.Timeline | null>(null);

  const planLabel = resolvePlanLabel(access.plan, access.state, access.isLifetime);
  const palette = resolveCardPalette(access.state, access.isLifetime);
  const purchasedText = fmtShortDate(access.trialStartedAt);
  const expiresText = access.isLifetime ? 'NEVER' : (fmtShortDate(access.validUntil) ?? 'ACTIVE');
  const statusChip = access.isLifetime
    ? 'LIFETIME'
    : access.daysLeft > 0
      ? `${access.daysLeft}D LEFT`
      : access.state === 'none'
        ? 'PREVIEW'
        : 'RENEW';
  const cardholder = (memberName?.trim() || 'CRESTFLOW MEMBER').toUpperCase();

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      const rings = el.querySelectorAll('[data-card-ring]');
      const emblem = el.querySelector('[data-card-emblem]');
      const chipSheen = el.querySelector('[data-card-chip-sheen]');
      const meta = el.querySelectorAll('[data-card-reveal]');

      if (reduced) {
        gsap.set(meta, { opacity: 1, y: 0 });
        return;
      }

      gsap.fromTo(
        el,
        { opacity: 0, y: 12, scale: 0.985 },
        { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' },
      );

      gsap.fromTo(
        meta,
        { opacity: 0, y: 5 },
        { opacity: 1, y: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out', delay: 0.08 },
      );

      gsap.fromTo(
        rings,
        { strokeDashoffset: 38, opacity: 0.4 },
        { strokeDashoffset: 0, opacity: 0.9, duration: 0.95, stagger: 0.08, ease: 'power3.out' },
      );

      const tl = gsap.timeline({ paused: true });
      tl.to(emblem, { scale: 1.12, rotation: 8, opacity: 0.14, duration: 0.45, ease: 'power3.out' }, 0)
        .to(rings, { scale: 1.04, rotation: -6, transformOrigin: '50% 50%', opacity: 1, duration: 0.45, ease: 'power3.out' }, 0)
        .fromTo(chipSheen, { xPercent: -40 }, { xPercent: 320, duration: 0.7, ease: 'power2.inOut' }, 0.04);

      hoverTlRef.current = tl;
    }, rootRef);

    return () => {
      hoverTlRef.current = null;
      ctx.revert();
    };
  }, [access.state, access.plan, access.isLifetime]);

  return (
    <div
      ref={rootRef}
      onMouseEnter={() => hoverTlRef.current?.play()}
      onMouseLeave={() => hoverTlRef.current?.reverse()}
      className="cf-dash-bubble-float rounded-[26px]"
      style={{ '--logo-color': palette.ink } as CSSProperties}
    >
      <CreditCard3D
        background={palette.background}
        borderRadius={26}
        maxTilt={11}
        glareOpacity={palette.glareOpacity}
      >
        <button
          type="button"
          onClick={() => (onOpenPricing ? onOpenPricing() : access.openUpgradeSheet({ action: 'upgrade' }))}
          style={{ color: palette.ink }}
          className="relative w-full h-full min-h-[192px] p-5 sm:p-6 flex flex-col justify-between text-left bg-transparent border-0 cursor-pointer overflow-hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 400 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <rect
              data-card-ring
              x="10"
              y="10"
              width="380"
              height="200"
              rx="18"
              fill="none"
              stroke={palette.filigree}
              strokeWidth="1"
              strokeDasharray="4 3"
            />
            <circle
              data-card-ring
              cx="200"
              cy="110"
              r="70"
              fill="none"
              stroke={palette.filigree}
              strokeWidth="0.9"
              strokeDasharray="3 3"
            />
            <circle
              data-card-ring
              cx="200"
              cy="110"
              r="54"
              fill="none"
              stroke={palette.filigree}
              strokeWidth="0.75"
              strokeDasharray="2 4"
            />
          </svg>

          <span
            data-card-emblem
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.075]"
          >
            <Logo className="w-28 h-28" />
          </span>

          <div data-card-reveal className="relative z-[1] flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              <Logo className="w-6 h-6" />
              <span className="cf-dash-allo-heading text-[13px] tracking-[0.22em]">
                CRESTFLOW
              </span>
            </div>

            <span className={`cf-dash-allo-num text-[10px] tracking-[0.14em] px-2.5 py-0.5 rounded-full ${palette.badgeClass}`}>
              {statusChip}
            </span>
          </div>

          <div data-card-reveal className="relative z-[1] flex items-center justify-between gap-3 w-full my-2">
            <div className="flex items-center gap-3 min-w-0">
              <EmvChipSvg strokeTone={palette.filigree} isDark={access.isLifetime} />
              <span className="cf-dash-allo-heading text-[17px] sm:text-[18px] tracking-[-0.01em] truncate">
                {planLabel}
              </span>
            </div>
            <ContactlessSvg strokeColor={palette.ink} />
          </div>

          <div data-card-reveal className="relative z-[1] flex items-end justify-between gap-4 w-full">
            <span
              style={{ color: palette.muted }}
              className="cf-dash-allo-num block text-[11px] tracking-[0.14em] truncate"
            >
              {cardholder}
            </span>

            <div className="flex items-end gap-4 shrink-0 text-right">
              {purchasedText && (
                <div>
                  <span style={{ color: palette.muted }} className="cf-dash-allo-sub block text-[8px] uppercase tracking-[0.16em]">
                    Since
                  </span>
                  <span className="cf-dash-allo-num mt-0.5 block text-[11px] tracking-[0.08em]">
                    {purchasedText}
                  </span>
                </div>
              )}
              <div>
                <span style={{ color: palette.muted }} className="cf-dash-allo-sub block text-[8px] uppercase tracking-[0.16em]">
                  Expires
                </span>
                <span className="cf-dash-allo-num mt-0.5 block text-[11px] tracking-[0.08em]">
                  {expiresText}
                </span>
              </div>
            </div>
          </div>
        </button>
      </CreditCard3D>
    </div>
  );
}
