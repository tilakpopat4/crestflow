import { motion, useReducedMotion } from 'motion/react';
import Logo from '../Logo';
import { GlareHover } from '../ui/GlareHover';
import { useAccess } from '../../hooks/useAccess';

interface SubscriptionHoverCardProps {
  onOpenPricing?: () => void;
}

const fmtDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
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

/**
 * Premium bank-card style Subscription Hover Card powered by GlareHover,
 * displaying the CrestFlow mark, live plan tier, purchase/start date, and expiration date.
 */
export function SubscriptionHoverCard({ onOpenPricing }: SubscriptionHoverCardProps) {
  const access = useAccess();
  const reduced = useReducedMotion();

  const planLabel = resolvePlanLabel(access.plan, access.state, access.isLifetime);
  const purchasedText = fmtDate(access.trialStartedAt);
  const expiresText = access.isLifetime ? 'Never' : fmtDate(access.validUntil);
  const statusChip = access.isLifetime
    ? 'Lifetime'
    : access.daysLeft > 0
      ? `${access.daysLeft}d left`
      : access.state === 'none'
        ? 'Preview'
        : 'Renew';

  return (
    <motion.div
      initial={reduced ? undefined : { opacity: 0, y: 12, scale: 0.985 }}
      animate={reduced ? undefined : { opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reduced ? undefined : { y: -3, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
      className="cf-dash-bubble cf-dash-bubble-float overflow-hidden"
    >
      <GlareHover
        width="100%"
        height="100%"
        borderRadius="26px"
        mode="hover"
        variant="twin"
        glareColor="#ffffff"
        glareOpacity={0.38}
        glareSize={34}
        softness={0.65}
        glareAngle={-45}
        blendMode="screen"
        rimGlint
        transitionDuration={650}
        background="linear-gradient(135deg, #141418 0%, #0B0B0E 58%, #1C1C22 100%)"
      >
        <button
          type="button"
          onClick={() => (onOpenPricing ? onOpenPricing() : access.openUpgradeSheet({ action: 'upgrade' }))}
          className="w-full h-full min-h-[146px] p-5 flex flex-col justify-between text-left bg-transparent border-0 text-[#F7F7F8] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5">
              <Logo className="h-5 w-auto text-[#F7F7F8]" />
              <span className="cf-dash-allo-heading text-base tracking-[-0.02em] text-[#F7F7F8]">
                {planLabel}
              </span>
            </div>
            <span className="cf-dash-allo-num text-[11px] px-2.5 py-1 rounded-full bg-white/12 text-[#F7F7F8]">
              {statusChip}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 w-full">
            <div>
              <span className="cf-dash-allo-sub block text-[10px] uppercase tracking-[0.12em] text-[#A1A1AA]">
                Purchased
              </span>
              <span className="cf-dash-allo-num mt-0.5 block text-[13px] text-[#F7F7F8]">
                {purchasedText}
              </span>
            </div>
            <div className="text-right">
              <span className="cf-dash-allo-sub block text-[10px] uppercase tracking-[0.12em] text-[#A1A1AA]">
                Expires
              </span>
              <span className="cf-dash-allo-num mt-0.5 block text-[13px] text-[#F7F7F8]">
                {expiresText}
              </span>
            </div>
          </div>
        </button>
      </GlareHover>
    </motion.div>
  );
}
