import crestflowLockupBlackUrl from '../../test-landing/brand-assets/crestflow-lockup-black-transparent.png';
import crestflowLockupLightUrl from '../../test-landing/brand-assets/crestflow-lockup-cream-transparent.png';

export const AUTH_MODE_OPTIONS = [
  { id: 'signup' as const, label: 'Sign Up' },
  { id: 'signin' as const, label: 'Sign In' },
];

export const AUTH_CARD_THEME = {
  light: {
    cardTone: 'white' as const,
    logoSrc: crestflowLockupBlackUrl,
    logoFilter: '',
    title: 'text-[#111111]',
    muted: 'text-[#71717A]',
    label: 'text-[#27272A]',
    alert: 'bg-[#F3F4F6] text-[#111111]',
    alertIcon: 'text-[#111111]',
    dividerLine: 'bg-[#E4E4E7]',
    dividerText: 'text-[#A1A1AA]',
    eyeBtn: 'text-[#71717A] hover:text-[#111111] focus-visible:outline-[#111111]',
    footerDivider: 'border-[#F3F4F6]',
    link: 'text-[#111111] hover:text-[#52525B]',
    btnLink: 'text-[#111111] hover:text-[#52525B] focus-visible:outline-[#111111]',
  },
  dark: {
    cardTone: 'dark' as const,
    logoSrc: crestflowLockupLightUrl,
    logoFilter: 'brightness-0 invert',
    title: 'text-[#FFFFFF]',
    muted: 'text-[#B4B4BE]',
    label: 'text-[#E4E4E7]',
    alert: 'bg-[#1E1E27] text-[#FFFFFF] shadow-[0_0_0_1px_rgba(255,255,255,0.08)]',
    alertIcon: 'text-[#FFFFFF]',
    dividerLine: 'bg-[#2B2B36]',
    dividerText: 'text-[#8E8E98]',
    eyeBtn: 'text-[#B4B4BE] hover:text-[#FFFFFF] focus-visible:outline-[#FFFFFF]',
    footerDivider: 'border-[#22222C]',
    link: 'text-[#FFFFFF] hover:text-[#D4D4D8]',
    btnLink: 'text-[#FFFFFF] hover:text-[#D4D4D8] focus-visible:outline-[#FFFFFF]',
  },
};
