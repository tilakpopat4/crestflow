import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import Logo from '../Logo';
import { GlareHover } from '../ui/GlareHover';
import { useAccess } from '../../hooks/useAccess';

interface SubscriptionHoverCardProps {
  memberName?: string | null;
  onOpenPricing?: () => void;
}

const fmtShortDate = (iso?: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: '2-digit', year: '2-digit' });
};

function resolvePlanLabel(plan: string, state: string, isLifetime: boolean): string {
  if (isLifetime) return 'Founder Lifetime';
  if (state === 'trialing' || plan === 'pro_trial') return '7-Day Pro Trial';
  if (plan === 'pro_yearly') return 'Pro Yearly';
  if (plan === 'pro_quarterly') return 'Pro Quarterly';
  if (plan === 'pro_monthly') return 'Pro Monthly';
  if (state === 'grace') return 'Grace Period';
  if (state === 'expired') return 'Expired';
  return 'Free Preview';
}

function EmvChipSvg() {
  return (
    <svg width="40" height="29" viewBox="0 0 40 29" fill="none" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id="cf-amex-chip" x1="0" y1="0" x2="40" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4F4F5" />
          <stop offset="48%" stopColor="#A1A1AA" />
          <stop offset="100%" stopColor="#52525B" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="38.5" height="27.5" rx="5.5" fill="url(#cf-amex-chip)" stroke="rgba(255,255,255,0.4)" strokeWidth="0.9" />
      <path d="M13 1V28M27 1V28M1 10H13M27 10H39M1 19H13M27 19H39M13 14.5H27" stroke="rgba(11,11,14,0.44)" strokeWidth="1" />
      <rect x="15" y="10" width="10" height="9" rx="2" stroke="rgba(11,11,14,0.44)" strokeWidth="1" fill="none" />
    </svg>
  );
}

function ContactlessSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="opacity-70 shrink-0">
      <path d="M6.5 15.5a6.5 6.5 0 0 0 0-7" stroke="#E4E4E7" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M10.2 17.5a10 10 0 0 0 0-11" stroke="#E4E4E7" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M13.9 19.5a13.5 13.5 0 0 0 0-15" stroke="#E4E4E7" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Monochrome American Express Centurion / Platinum inspired Membership Card
 * with GlareHover sheen, CrestFlow brand mark, guilloche filigree SVG frame, EMV chip, and live dates.
 */
export function SubscriptionHoverCard({ memberName, onOpenPricing }: SubscriptionHoverCardProps) {
  const access = useAccess();
  const reduced = useReducedMotion();

  const planLabel = resolvePlanLabel(access.plan, access.state, access.isLifetime);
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

  return (
    <motion.div
      initial={reduced ? undefined : { opacity: 0, y: 12, scale: 0.985 }}
      animate={reduced ? undefined : { opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reduced ? undefined : { y: -3, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
      className="cf-dash-bubble cf-dash-bubble-float overflow-hidden"
      style={{ '--logo-color': '#F7F7F8' } as CSSProperties}
    >
      <GlareHover
        width="100%"
        height="100%"
        borderRadius="26px"
        mode="hover"
        variant="twin"
        glareColor="#ffffff"
        glareOpacity={0.44}
        glareSize={36}
        softness={0.55}
        glareAngle={-42}
        blendMode="screen"
        rimGlint
        transitionDuration={620}
        background="linear-gradient(138deg, #212128 0%, #09090C 52%, #191920 100%)"
      >
        <button
          type="button"
          onClick={() => (onOpenPricing ? onOpenPricing() : access.openUpgradeSheet({ action: 'upgrade' }))}
          className="relative w-full h-full min-h-[208px] p-6 flex flex-col justify-between text-left bg-transparent border-0 text-[#F7F7F8] cursor-pointer overflow-hidden"
        >
          {/* SVG American Express guilloche inner filigree & concentric texture */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 240"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
          >
            <rect x="10" y="10" width="380" height="220" rx="18" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" strokeDasharray="3 2" />
            <rect x="14" y="14" width="372" height="212" rx="15" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.75" />
            <circle cx="200" cy="120" r="76" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
            <circle cx="200" cy="120" r="64" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="0.75" strokeDasharray="2 3" />
          </svg>

          {/* Centered watermark CrestFlow emblem (Amex Centurion motif) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.09]"
          >
            <Logo className="w-28 h-28" />
          </span>

          {/* Top Bar: Crisp CF Logo + CRESTFLOW brand + Tier Chip */}
          <div className="relative z-[1] flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              <Logo className="w-6 h-6" />
              <span className="cf-dash-allo-heading text-[13px] tracking-[0.22em] text-[#F7F7F8]">
                CRESTFLOW
              </span>
            </div>

            <span className="cf-dash-allo-num text-[10px] tracking-[0.14em] px-2.5 py-1 rounded-full bg-white/10 text-[#F4F4F5]">
              {statusChip}
            </span>
          </div>

          {/* Middle Bar: Metallic EMV Chip + Plan Tier + Contactless */}
          <div className="relative z-[1] flex items-center justify-between gap-3 w-full my-2">
            <div className="flex items-center gap-3 min-w-0">
              <EmvChipSvg />
              <span className="cf-dash-allo-heading text-[17px] sm:text-[18px] tracking-[-0.01em] text-[#F7F7F8] truncate">
                {planLabel}
              </span>
            </div>
            <ContactlessSvg />
          </div>

          {/* Bottom Bar: Engraved Cardholder + Purchase / Expiry Dates */}
          <div className="relative z-[1] flex items-end justify-between gap-4 w-full pt-1">
            <span className="cf-dash-allo-num block text-[11.5px] tracking-[0.14em] text-[#D4D4D8] truncate">
              {cardholder}
            </span>

            <div className="flex items-end gap-4 shrink-0 text-right">
              {purchasedText && (
                <div>
                  <span className="cf-dash-allo-sub block text-[8px] uppercase tracking-[0.18em] text-[#A1A1AA]">
                    Since
                  </span>
                  <span className="cf-dash-allo-num mt-0.5 block text-[11px] tracking-[0.08em] text-[#F7F7F8]">
                    {purchasedText}
                  </span>
                </div>
              )}
              <div>
                <span className="cf-dash-allo-sub block text-[8px] uppercase tracking-[0.18em] text-[#A1A1AA]">
                  Expires
                </span>
                <span className="cf-dash-allo-num mt-0.5 block text-[11px] tracking-[0.08em] text-[#F7F7F8]">
                  {expiresText}
                </span>
              </div>
            </div>
          </div>
        </button>
      </GlareHover>
    </motion.div>
  );
}
