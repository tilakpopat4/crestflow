import React from 'react';
import { Moon, Sun } from 'lucide-react';
import Logo from '../Logo';
import { FernlyMagneticButton } from '../ui/fernly-matte';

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
 * Floating monochrome top bar with minimal drop-shadow CrestFlow logo pill,
 * Light/Dark switcher, and optional magnetic primary CTA pill for public Auth and Legal routes.
 */
export const MonochromeFloatingHeader: React.FC<MonochromeFloatingHeaderProps> = ({
  isDark,
  onToggleTheme,
  onGoHome,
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
        <a
          href="/"
          onClick={onGoHome}
          aria-label="Back to CrestFlow overview"
          className={`pointer-events-auto inline-flex h-[4.25rem] w-[6.125rem] sm:h-[4.75rem] sm:w-[7.125rem] items-center justify-center rounded-full px-5 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 ${
            isDark
              ? 'bg-[#131318] text-[#FFFFFF] cf-dark-shadow-control focus-visible:outline-[#FFFFFF]'
              : 'bg-[#FFFFFF] text-[#111111] cf-light-shadow-control focus-visible:outline-[#111111]'
          }`}
        >
          <Logo className="h-9 sm:h-[2.625rem] w-auto" />
        </a>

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
