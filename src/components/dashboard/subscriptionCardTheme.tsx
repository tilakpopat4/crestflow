export interface CardPalette {
  background: string;
  bevelShadow: string;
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

const BRUSHED_DARK_METAL = [
  'repeating-linear-gradient(96deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 3px)',
  'linear-gradient(125deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 24%, rgba(255,255,255,0.11) 48%, rgba(0,0,0,0.28) 70%, rgba(255,255,255,0.13) 88%, rgba(0,0,0,0.2) 100%)',
  'linear-gradient(132deg, #1b1b20 0%, #2a2a32 28%, #101014 55%, #25252d 82%, #121216 100%)',
].join(', ');

const BRUSHED_PLATINUM_METAL = [
  'repeating-linear-gradient(96deg, rgba(17,17,17,0.025) 0px, rgba(17,17,17,0.025) 1px, transparent 1px, transparent 3px)',
  'linear-gradient(125deg, rgba(255,255,255,0.85) 0%, rgba(212,212,216,0.45) 28%, rgba(255,255,255,0.92) 50%, rgba(161,161,170,0.4) 74%, rgba(244,244,245,0.85) 100%)',
  'linear-gradient(145deg, #f4f4f5 0%, #d4d4d8 52%, #e4e4e7 100%)',
].join(', ');

const BRUSHED_PEARL_METAL = [
  'repeating-linear-gradient(96deg, rgba(17,17,17,0.018) 0px, rgba(17,17,17,0.018) 1px, transparent 1px, transparent 3px)',
  'linear-gradient(125deg, #ffffff 0%, #f1f1f4 28%, #ffffff 52%, #e4e4e7 76%, #fafafa 100%)',
].join(', ');

export function resolveCardPalette(state: string, isLifetime: boolean): CardPalette {
  if (isLifetime) {
    return {
      background: BRUSHED_DARK_METAL,
      bevelShadow:
        'inset 0 1px 0 rgba(255,255,255,0.34), inset 0 -1px 0 rgba(0,0,0,0.7), 0 18px 38px -14px rgba(11,11,14,0.55)',
      ink: '#F4F4F5',
      muted: '#A1A1AA',
      filigree: 'rgba(228,228,231,0.22)',
      badgeClass: 'bg-gradient-to-b from-zinc-700/80 to-zinc-900/90 text-zinc-100 ring-1 ring-white/25',
      glareColor: '#ffffff',
      glareOpacity: 0.52,
    };
  }
  if (state === 'active') {
    return {
      background: BRUSHED_PLATINUM_METAL,
      bevelShadow:
        'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(113,113,122,0.35), 0 18px 38px -14px rgba(17,17,17,0.22)',
      ink: '#111111',
      muted: '#52525B',
      filigree: 'rgba(17,17,17,0.18)',
      badgeClass: 'bg-[#111111] text-[#FFFFFF] shadow-sm',
      glareColor: '#ffffff',
      glareOpacity: 0.62,
    };
  }
  if (state === 'trialing') {
    return {
      background: BRUSHED_PEARL_METAL,
      bevelShadow:
        'inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(212,212,216,0.6), 0 16px 34px -14px rgba(17,17,17,0.16)',
      ink: '#111111',
      muted: '#52525B',
      filigree: 'rgba(17,17,17,0.14)',
      badgeClass: 'bg-[#111111] text-[#FFFFFF]',
      glareColor: '#ffffff',
      glareOpacity: 0.56,
    };
  }
  if (state === 'grace' || state === 'expired') {
    return {
      background: BRUSHED_PLATINUM_METAL,
      bevelShadow:
        'inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(225,0,45,0.25), 0 16px 34px -14px rgba(17,17,17,0.18)',
      ink: '#111111',
      muted: '#52525B',
      filigree: 'rgba(225,0,45,0.22)',
      badgeClass: 'bg-[#E1002D] text-[#FFFFFF]',
      glareColor: '#ffffff',
      glareOpacity: 0.45,
    };
  }
  return {
    background: BRUSHED_PEARL_METAL,
    bevelShadow:
      'inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(212,212,216,0.5), 0 14px 30px -14px rgba(17,17,17,0.14)',
    ink: '#111111',
    muted: '#52525B',
    filigree: 'rgba(17,17,17,0.12)',
    badgeClass: 'bg-[#111111]/10 text-[#111111]',
    glareColor: '#ffffff',
    glareOpacity: 0.5,
  };
}

export function EmvChipSvg({ strokeTone, isDark }: { strokeTone: string; isDark: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[6px] shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_2px_4px_rgba(0,0,0,0.28)]">
      <svg width="38" height="28" viewBox="0 0 38 28" fill="none" aria-hidden="true" className="block">
        <defs>
          <linearGradient id="cf-amex-chip" x1="0" y1="0" x2="38" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? '#FAFAFA' : '#E4E4E7'} />
            <stop offset="48%" stopColor="#A1A1AA" />
            <stop offset="100%" stopColor={isDark ? '#52525B' : '#71717A'} />
          </linearGradient>
        </defs>
        <rect x="0.5" y="0.5" width="37" height="27" rx="5.5" fill="url(#cf-amex-chip)" stroke={strokeTone} strokeWidth="0.9" />
        <path d="M12.5 1V27M25.5 1V27M1 9.5H12.5M25.5 9.5H37M1 18.5H12.5M25.5 18.5H37M12.5 14H25.5" stroke="rgba(17,17,17,0.45)" strokeWidth="1" />
        <rect x="14.5" y="9.5" width="9" height="9" rx="2" stroke="rgba(17,17,17,0.45)" strokeWidth="1" fill="none" />
      </svg>
      <span
        data-card-chip-sheen
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-full w-3/4 bg-gradient-to-r from-transparent via-white/80 to-transparent skew-x-[-22deg]"
      />
    </div>
  );
}

export function ContactlessSvg({ strokeColor }: { strokeColor: string }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="opacity-70 shrink-0">
      <path d="M6.5 15.5a6.5 6.5 0 0 0 0-7" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.2 17.5a10 10 0 0 0 0-11" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M13.9 19.5a13.5 13.5 0 0 0 0-15" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
