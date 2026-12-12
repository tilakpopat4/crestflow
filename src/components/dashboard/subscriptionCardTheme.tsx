export interface CardPalette {
  background: string;
  ink: string;
  muted: string;
  filigree: string;
  badgeClass: string;
  glareColor: string;
  glareOpacity: number;
}

export const fmtShortDate = (iso?: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: '2-digit', year: '2-digit' });
};

export function resolvePlanLabel(plan: string, state: string, isLifetime: boolean): string {
  if (isLifetime) return 'Founder Lifetime';
  if (state === 'trialing' || plan === 'pro_trial') return '7-Day Pro Trial';
  if (plan === 'pro_yearly') return 'Pro Yearly';
  if (plan === 'pro_quarterly') return 'Pro Quarterly';
  if (plan === 'pro_monthly') return 'Pro Monthly';
  if (state === 'grace') return 'Grace Period';
  if (state === 'expired') return 'Expired';
  return 'Free Preview';
}

export function resolveCardPalette(state: string, isLifetime: boolean): CardPalette {
  if (isLifetime) {
    return {
      background: 'linear-gradient(138deg, #27272A 0%, #111111 54%, #18181B 100%)',
      ink: '#FFFFFF',
      muted: '#A1A1AA',
      filigree: 'rgba(255,255,255,0.16)',
      badgeClass: 'bg-white/15 text-white',
      glareColor: '#ffffff',
      glareOpacity: 0.42,
    };
  }
  if (state === 'active') {
    return {
      background: 'linear-gradient(138deg, #FFFFFF 0%, #EFEFF1 52%, #E4E4E7 100%)',
      ink: '#111111',
      muted: '#52525B',
      filigree: 'rgba(17,17,17,0.14)',
      badgeClass: 'bg-[#111111] text-[#FFFFFF]',
      glareColor: '#ffffff',
      glareOpacity: 0.52,
    };
  }
  if (state === 'trialing') {
    return {
      background: 'linear-gradient(138deg, #FFFFFF 0%, #F7F7F8 60%, #EFEFF1 100%)',
      ink: '#111111',
      muted: '#52525B',
      filigree: 'rgba(17,17,17,0.12)',
      badgeClass: 'bg-[#111111] text-[#FFFFFF]',
      glareColor: '#ffffff',
      glareOpacity: 0.48,
    };
  }
  if (state === 'grace' || state === 'expired') {
    return {
      background: 'linear-gradient(138deg, #F7F7F8 0%, #EFEFF1 55%, #E4E4E7 100%)',
      ink: '#111111',
      muted: '#52525B',
      filigree: 'rgba(225,0,45,0.22)',
      badgeClass: 'bg-[#E1002D] text-[#FFFFFF]',
      glareColor: '#ffffff',
      glareOpacity: 0.4,
    };
  }
  return {
    background: 'linear-gradient(138deg, #F7F7F8 0%, #EFEFF1 100%)',
    ink: '#111111',
    muted: '#52525B',
    filigree: 'rgba(17,17,17,0.11)',
    badgeClass: 'bg-[#111111]/10 text-[#111111]',
    glareColor: '#ffffff',
    glareOpacity: 0.45,
  };
}

export function EmvChipSvg({ strokeTone, isDark }: { strokeTone: string; isDark: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[6px] shrink-0">
      <svg width="34" height="24" viewBox="0 0 38 28" fill="none" aria-hidden="true" className="block">
        <defs>
          <linearGradient id="cf-amex-chip" x1="0" y1="0" x2="38" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? '#F4F4F5' : '#D4D4D8'} />
            <stop offset="50%" stopColor="#A1A1AA" />
            <stop offset="100%" stopColor={isDark ? '#52525B' : '#71717A'} />
          </linearGradient>
        </defs>
        <rect x="0.75" y="0.75" width="36.5" height="26.5" rx="5.5" fill="url(#cf-amex-chip)" stroke={strokeTone} strokeWidth="0.9" />
        <path d="M12.5 1V27M25.5 1V27M1 9.5H12.5M25.5 9.5H37M1 18.5H12.5M25.5 18.5H37M12.5 14H25.5" stroke="rgba(17,17,17,0.45)" strokeWidth="1" />
        <rect x="14.5" y="9.5" width="9" height="9" rx="2" stroke="rgba(17,17,17,0.45)" strokeWidth="1" fill="none" />
      </svg>
      <span
        data-card-chip-sheen
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-full w-3/4 bg-gradient-to-r from-transparent via-white/70 to-transparent skew-x-[-22deg]"
      />
    </div>
  );
}

export function ContactlessSvg({ strokeColor }: { strokeColor: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="opacity-65 shrink-0">
      <path d="M6.5 15.5a6.5 6.5 0 0 0 0-7" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.2 17.5a10 10 0 0 0 0-11" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M13.9 19.5a13.5 13.5 0 0 0 0-15" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
