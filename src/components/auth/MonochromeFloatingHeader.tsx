import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import Logo from '../Logo';
import { HoverBorderGradient } from '../../test-landing/HoverBorderGradient';
import { FernlyMagneticButton } from '../ui/fernly-matte';

const DARK_PILL_BEAM = [
  'radial-gradient(32% 64% at 50% 0%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
  'radial-gradient(28% 54% at 0% 50%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
  'radial-gradient(32% 64% at 50% 100%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
  'radial-gradient(28% 54% at 100% 50%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 100%)',
];

const DarkFloatingLogoPill: React.FC<{
  onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  reduced: boolean | null;
}> = ({ onClick, reduced }) => {
  const [hovered, setHovered] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (hovered || reduced) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % DARK_PILL_BEAM.length), 1100);
    return () => window.clearInterval(id);
  }, [hovered, reduced]);

  return (
    <a
      href="/"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label="Back to CrestFlow overview"
      className="pointer-events-auto relative inline-flex h-[4.25rem] w-[6.125rem] sm:h-[4.75rem] sm:w-[7.125rem] items-center justify-center rounded-full p-[1px] bg-white/[0.08] transition-all duration-300 hover:shadow-[0_0_28px_-4px_rgba(255,255,255,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        animate={{
          background: hovered
            ? 'radial-gradient(95% 180% at 50% 50%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.18) 60%, transparent 100%)'
            : DARK_PILL_BEAM[step],
        }}
        transition={reduced ? { duration: 0 } : { duration: 0.75, ease: 'linear' }}
      />
      <span className="relative z-10 flex h-full w-full items-center justify-center rounded-full bg-[#131318] px-5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <Logo className="h-9 sm:h-[2.625rem] w-auto" />
      </span>
    </a>
  );
};

export interface MonochromeFloatingHeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onGoHome: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  reduced: boolean | null;
  ctaLabel?: string;
  onCtaClick?: () => void;
  positioning?: 'sticky' | 'overlay';
}

/**
 * Floating monochrome top bar with CrestFlow animated logo pill, Light/Dark switcher,
 * and optional magnetic primary CTA pill for public Auth and Legal routes.
 */
export const MonochromeFloatingHeader: React.FC<MonochromeFloatingHeaderProps> = ({
  isDark,
  onToggleTheme,
  onGoHome,
  reduced,
  ctaLabel,
  onCtaClick,
  positioning = 'sticky',
}) => {
  return (
    <header
      className={`pointer-events-none z-30 h-[6rem] sm:h-[7rem] w-full shrink-0 ${
        positioning === 'overlay'
          ? 'absolute inset-x-0 top-0'
          : 'sticky top-0'
      }`}
    >
      <div className="flex h-full w-full items-center justify-between px-4 sm:px-6 lg:px-10">
        {isDark ? (
          <DarkFloatingLogoPill onClick={onGoHome} reduced={reduced} />
        ) : (
          <HoverBorderGradient
            as="a"
            href="/"
            onClick={onGoHome}
            aria-label="Back to CrestFlow overview"
            containerClassName="pointer-events-auto rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            className="flex h-[4.25rem] w-[6.125rem] sm:h-[4.75rem] sm:w-[7.125rem] items-center justify-center bg-[#FFFFFF] px-5 py-3"
          >
            <Logo className="h-9 sm:h-[2.625rem] w-auto" />
          </HoverBorderGradient>
        )}

        <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={onToggleTheme}
            className={`inline-flex h-10 items-center gap-2 rounded-full border-0 px-3.5 text-xs font-medium transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isDark
                ? 'bg-[#141419] text-[#FFFFFF] cf-dark-shadow-control hover:bg-[#1E1E27] focus-visible:outline-[#FFFFFF]'
                : 'bg-[#FFFFFF] text-[#52525B] cf-light-shadow-control hover:bg-[#F3F4F6] hover:text-[#111111] focus-visible:outline-[#111111]'
            }`}
          >
            {isDark ? (
              <Sun className="size-3.5" aria-hidden="true" />
            ) : (
              <Moon className="size-3.5" aria-hidden="true" />
            )}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>

          {ctaLabel && onCtaClick && (
            <FernlyMagneticButton
              type="button"
              variant="primary"
              dark={isDark}
              onClick={onCtaClick}
              className="min-h-[2.5rem] h-10 px-4 sm:px-5 py-0 text-xs font-semibold"
            >
              {ctaLabel}
            </FernlyMagneticButton>
          )}
        </div>
      </div>
    </header>
  );
};
