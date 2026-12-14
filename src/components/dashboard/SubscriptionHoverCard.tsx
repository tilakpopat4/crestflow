import type { CSSProperties } from 'react';
import Logo from '../Logo';
import { FlippableCreditCard } from '../ui/credit-debit-card';
import { useAccess } from '../../hooks/useAccess';
import { fmtShortDate, resolvePlanLabel } from './subscriptionCardTheme';

interface SubscriptionHoverCardProps {
  memberName?: string | null;
  onOpenPricing?: () => void;
}

interface CompactCardTheme {
  surfaceClass: string;
  nameColorClass: string;
  stripClass: string;
  logoColor: string;
}

function resolveCompactTheme(state: string, isLifetime: boolean): CompactCardTheme {
  if (isLifetime) {
    return {
      surfaceClass: 'bg-[#111111] text-[#F7F7F8]',
      nameColorClass: 'text-[#FFFFFF]',
      stripClass: 'bg-[#27272A]',
      logoColor: '#F7F7F8',
    };
  }
  if (state === 'active') {
    return {
      surfaceClass: 'bg-[#F7F7F8] text-[#111111]',
      nameColorClass: 'text-[#111111]',
      stripClass: 'bg-[#111111]',
      logoColor: '#111111',
    };
  }
  if (state === 'trialing') {
    return {
      surfaceClass: 'bg-[#FFFFFF] text-[#111111]',
      nameColorClass: 'text-[#52525B]',
      stripClass: 'bg-[#18181B]',
      logoColor: '#111111',
    };
  }
  if (state === 'grace' || state === 'expired') {
    return {
      surfaceClass: 'bg-[#EFEFF1] text-[#111111]',
      nameColorClass: 'text-[#E1002D]',
      stripClass: 'bg-[#E1002D]',
      logoColor: '#111111',
    };
  }
  return {
    surfaceClass: 'bg-[#F7F7F8] text-[#111111]',
    nameColorClass: 'text-[#52525B]',
    stripClass: 'bg-[#27272A]',
    logoColor: '#111111',
  };
}

/**
 * Fixed-size compact FlippableCreditCard placed at the top-left of the workspace bar.
 * Displays CrestFlow logo, tier name, dynamic name color by subscription theme, and hover-flip reveal.
 */
export function SubscriptionHoverCard({ memberName, onOpenPricing }: SubscriptionHoverCardProps) {
  const access = useAccess();
  const planLabel = resolvePlanLabel(access.plan, access.state, access.isLifetime);
  const theme = resolveCompactTheme(access.state, access.isLifetime);
  const sinceDate = fmtShortDate(access.trialStartedAt);
  const expiryDate = access.isLifetime ? 'Never' : (fmtShortDate(access.validUntil) ?? 'Active');
  const badgeText = access.isLifetime
    ? 'Lifetime'
    : access.daysLeft > 0
      ? `${access.daysLeft}d`
      : access.state === 'none'
        ? 'Preview'
        : 'Renew';

  const handleOpen = () => {
    if (onOpenPricing) {
      onOpenPricing();
      return;
    }
    access.openUpgradeSheet({ action: 'upgrade' });
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      aria-label={`${planLabel} membership card`}
      style={{ '--logo-color': theme.logoColor } as CSSProperties}
      className="bg-transparent border-0 p-0 cursor-pointer text-left shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary rounded-2xl"
    >
      <FlippableCreditCard
        cardholderName={memberName?.trim() || 'CrestFlow Member'}
        planLabel={planLabel}
        badgeText={badgeText}
        sinceDate={sinceDate}
        expiryDate={expiryDate}
        brandLogo={<Logo className="w-4 h-4" />}
        surfaceClassName={theme.surfaceClass}
        nameColorClassName={theme.nameColorClass}
        stripClassName={theme.stripClass}
      />
    </button>
  );
}
