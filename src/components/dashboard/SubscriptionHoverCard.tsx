import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import Logo from '../Logo';
import { CreditCard3D } from '../ui/CreditCard3D';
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
 * ISO credit-card ratio (1.586:1) American Express-inspired Membership Card combining
 * 3D pointer tilt, original React Bits GlareHover sheen, brushed metal finish by tier,
 * CrestFlow logo, EMV chip, and GSAP interior guilloche/emblem animations.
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
      const frame = el.querySelector('[data-card-frame]');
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
        [frame, ...Array.from(rings)].filter(Boolean),
        { strokeDashoffset: 32, opacity: 0.45 },
        { strokeDashoffset: 0, opacity: 0.85, duration: 0.85, stagger: 0.06, ease: 'power3.out' },
      );

      const tl = gsap.timeline({ paused: true });
      tl.to(emblem, { scale: 1.04, opacity: 0.13, duration: 0.38, ease: 'power3.out' }, 0)
        .to(frame, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0)
        .to(rings, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0)
        .fromTo(chipSheen, { xPercent: -40 }, { xPercent: 320, duration: 0.72, ease: 'power2.inOut' }, 0.04);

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
      className="w-full aspect-[1.586/1] rounded-[24px]"
      style={{ '--logo-color': palette.ink } as CSSProperties}
    >
      <CreditCard3D
        background={palette.background}
        borderRadius={24}
        maxTilt={11}
        glareOpacity={0.28}
        className="w-full h-full"
      >
        <GlareHover
          width="100%"
          height="100%"
          borderRadius="24px"
          mode="hover"
          variant="twin"
          glareColor={palette.glareColor}
          glareOpacity={palette.glareOpacity}
          glareSize={36}
          softness={0.58}
          glareAngle={-42}
          blendMode="screen"
          rimGlint
          transitionDuration={650}
          background="transparent"
          style={{ boxShadow: palette.bevelShadow }}
        >
          <button
            type="button"
            onClick={() => (onOpenPricing ? onOpenPricing() : access.openUpgradeSheet({ action: 'upgrade' }))}
            style={{ color: palette.ink }}
            className="relative w-full h-full p-5 flex flex-col justify-between text-left bg-transparent border-0 cursor-pointer overflow-hidden"
          >
            {/* Geometric Amex guilloche frame calibrated strictly to 380x240 ISO card ratio */}
            <svg
              aria-hidden="true"
              viewBox="0 0 380 240"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <rect
                data-card-frame
                x="10"
                y="10"
                width="360"
                height="220"
                rx="16"
                fill="none"
                stroke={palette.filigree}
                strokeWidth="1"
                strokeDasharray="4 3"
              />
              <circle
                data-card-ring
                cx="190"
                cy="120"
                r="76"
                fill="none"
                stroke={palette.filigree}
                strokeWidth="0.9"
                strokeDasharray="3 3"
              />
              <circle
                data-card-ring
                cx="190"
                cy="120"
                r="58"
                fill="none"
                stroke={palette.filigree}
                strokeWidth="0.75"
                strokeDasharray="2 4"
              />
            </svg>

            {/* Centered embossed CrestFlow emblem */}
            <span
              data-card-emblem
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.08]"
            >
              <Logo className="w-28 h-28" />
            </span>

            {/* Top Bar: CrestFlow logo + wordmark & Member Badge */}
            <div data-card-reveal className="relative z-[1] flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2">
                <Logo className="w-6 h-6" />
                <span className="cf-dash-allo-heading text-[13px] tracking-[0.22em]">
                  CRESTFLOW
                </span>
              </div>

              <span className={`cf-dash-allo-num text-[10px] tracking-[0.14em] px-2.5 py-1 rounded-full ${palette.badgeClass}`}>
                {statusChip}
              </span>
            </div>

            {/* Middle Bar: Brushed Metallic EMV Chip & Contactless Wave */}
            <div data-card-reveal className="relative z-[1] flex items-center justify-between gap-3 w-full">
              <div className="flex items-center gap-3 min-w-0">
                <EmvChipSvg strokeTone={palette.filigree} isDark={access.isLifetime} />
                <span className="cf-dash-allo-heading text-[17px] tracking-[-0.01em] truncate">
                  {planLabel}
                </span>
              </div>
              <ContactlessSvg strokeColor={palette.ink} />
            </div>

            {/* Bottom Bar: Cardholder & Real Subscription Dates */}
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
        </GlareHover>
      </CreditCard3D>
    </div>
  );
}
