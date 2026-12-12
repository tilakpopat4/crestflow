import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import Logo from '../Logo';
import { GlareHover } from '../ui/GlareHover';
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
 * Compact American Express-inspired Membership Card synced to CrestFlow main landing palette
 * and active subscription tier, with GSAP interior filigree, medallion, and EMV chip animations.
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
        { opacity: 0, y: 10, scale: 0.985 },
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
      tl.to(el, { y: -3, duration: 0.28, ease: 'power3.out' }, 0)
        .to(emblem, { scale: 1.12, rotation: 8, opacity: 0.14, duration: 0.45, ease: 'power3.out' }, 0)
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
      className="cf-dash-bubble cf-dash-bubble-float overflow-hidden"
      style={{ '--logo-color': palette.ink } as CSSProperties}
    >
      <GlareHover
        width="100%"
        height="100%"
        borderRadius="26px"
        mode="hover"
        variant="twin"
        glareColor={palette.glareColor}
        glareOpacity={palette.glareOpacity}
        glareSize={36}
        softness={0.55}
        glareAngle={-42}
        blendMode="screen"
        rimGlint
        transitionDuration={600}
        background={palette.background}
      >
        <button
          type="button"
          onClick={() => (onOpenPricing ? onOpenPricing() : access.openUpgradeSheet({ action: 'upgrade' }))}
          style={{ color: palette.ink }}
          className="relative w-full h-full min-h-[164px] p-4 sm:p-5 flex flex-col justify-between text-left bg-transparent border-0 cursor-pointer overflow-hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 400 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <rect
              data-card-ring
              x="10"
              y="10"
              width="380"
              height="180"
              rx="18"
              fill="none"
              stroke={palette.filigree}
              strokeWidth="1"
              strokeDasharray="4 3"
            />
            <circle
              data-card-ring
              cx="200"
              cy="100"
              r="64"
              fill="none"
              stroke={palette.filigree}
              strokeWidth="0.9"
              strokeDasharray="3 3"
            />
            <circle
              data-card-ring
              cx="200"
              cy="100"
              r="50"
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
            <Logo className="w-24 h-24" />
          </span>

          <div data-card-reveal className="relative z-[1] flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              <Logo className="w-5 h-5" />
              <span className="cf-dash-allo-heading text-[12px] tracking-[0.22em]">
                CRESTFLOW
              </span>
            </div>

            <span className={`cf-dash-allo-num text-[9.5px] tracking-[0.14em] px-2.5 py-0.5 rounded-full ${palette.badgeClass}`}>
              {statusChip}
            </span>
          </div>

          <div data-card-reveal className="relative z-[1] flex items-center justify-between gap-3 w-full my-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <EmvChipSvg strokeTone={palette.filigree} isDark={access.isLifetime} />
              <span className="cf-dash-allo-heading text-[16px] sm:text-[17px] tracking-[-0.01em] truncate">
                {planLabel}
              </span>
            </div>
            <ContactlessSvg strokeColor={palette.ink} />
          </div>

          <div data-card-reveal className="relative z-[1] flex items-end justify-between gap-4 w-full">
            <span
              style={{ color: palette.muted }}
              className="cf-dash-allo-num block text-[10.5px] tracking-[0.14em] truncate"
            >
              {cardholder}
            </span>

            <div className="flex items-end gap-3.5 shrink-0 text-right">
              {purchasedText && (
                <div>
                  <span style={{ color: palette.muted }} className="cf-dash-allo-sub block text-[7.5px] uppercase tracking-[0.16em]">
                    Since
                  </span>
                  <span className="cf-dash-allo-num mt-0.5 block text-[10.5px] tracking-[0.08em]">
                    {purchasedText}
                  </span>
                </div>
              )}
              <div>
                <span style={{ color: palette.muted }} className="cf-dash-allo-sub block text-[7.5px] uppercase tracking-[0.16em]">
                  Expires
                </span>
                <span className="cf-dash-allo-num mt-0.5 block text-[10.5px] tracking-[0.08em]">
                  {expiresText}
                </span>
              </div>
            </div>
          </div>
        </button>
      </GlareHover>
    </div>
  );
}
