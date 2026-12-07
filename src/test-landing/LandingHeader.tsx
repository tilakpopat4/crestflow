import React from 'react';
import crestflowLogoBlackUrl from './crestflow-logo-black.png';
import { HoverBorderGradient } from './HoverBorderGradient';
import type { FooterPublicRoute } from './StickyFooter';

export interface LandingHeaderProps {
  onScrollTop: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onNavigate?: (route: FooterPublicRoute) => void;
  onSignIn?: () => void;
}

/**
 * Monochrome public landing header displaying the CrestFlow logo mark,
 * exact brand name ("CrestFlow"), and direct links to Overview, Google APIs,
 * Pricing, Privacy Policy, and Sign In.
 */
export const LandingHeader: React.FC<LandingHeaderProps> = ({
  onScrollTop,
  onNavigate,
  onSignIn,
}) => {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[7.5rem]">
      <div className="mx-auto flex h-full w-full max-w-[92rem] items-center justify-between px-4 sm:px-8 lg:px-12">
        <div className="pointer-events-auto flex items-center gap-3.5">
          <HoverBorderGradient
            as="a"
            href="#top"
            onClick={onScrollTop}
            aria-label="CrestFlow home"
            containerClassName="pointer-events-auto rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            className="flex h-[3.75rem] w-[5.25rem] sm:h-[4.25rem] sm:w-[6rem] items-center justify-center bg-[#FFFFFF] px-4 py-2.5"
          >
            <img
              src={crestflowLogoBlackUrl}
              alt="CrestFlow logo"
              width={155}
              height={99}
              loading="eager"
              decoding="async"
              className="h-8 sm:h-9 w-auto object-contain select-none transition-transform duration-300 ease-out"
            />
          </HoverBorderGradient>
          <a
            href="#top"
            onClick={onScrollTop}
            className="lt-font-hero text-[1.375rem] sm:text-[1.5rem] tracking-[-0.02em] text-[#111111]"
          >
            CrestFlow
          </a>
        </div>

        <nav
          aria-label="Public navigation"
          className="pointer-events-auto flex items-center gap-4 sm:gap-6 text-[0.8125rem] font-medium text-[#52525B] lt-font-sub"
        >
          <a href="#overview" className="hidden md:inline hover:text-[#111111] transition-colors">
            Overview
          </a>
          <a href="#google-apis" className="hidden lg:inline hover:text-[#111111] transition-colors">
            Google APIs
          </a>
          <a href="#pricing" className="hidden md:inline hover:text-[#111111] transition-colors">
            Pricing
          </a>
          <a
            href="/privacy"
            onClick={(e) => {
              if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('privacy');
            }}
            className="hover:text-[#111111] transition-colors"
          >
            Privacy Policy
          </a>
          <a
            href="/login"
            onClick={(e) => {
              if (!onSignIn || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onSignIn();
            }}
            className="rounded-full border border-[#E4E4E7] bg-[#FFFFFF] px-4 py-1.5 text-[#111111] transition-colors hover:border-[#111111]"
          >
            Sign In
          </a>
        </nav>
      </div>
    </header>
  );
};
