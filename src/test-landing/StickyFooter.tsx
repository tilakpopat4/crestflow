import React, { forwardRef } from 'react';
import crestflowLockupCreamUrl from './brand-assets/crestflow-lockup-cream-transparent.png';
import { FooterStickerIcons } from './FooterStickerIcons';
import { TeamRgbMascot } from './TeamRgbMascot';

// Lightweight static SVG micro-dot pattern (zero live feTurbulence filter cost)
const GRAIN_PATTERN_URL =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Cg fill='%23ffffff' fill-opacity='0.04'%3E%3Ccircle cx='11' cy='14' r='0.9'/%3E%3Ccircle cx='47' cy='8' r='0.7'/%3E%3Ccircle cx='81' cy='21' r='0.8'/%3E%3Ccircle cx='29' cy='43' r='0.7'/%3E%3Ccircle cx='66' cy='52' r='0.9'/%3E%3Ccircle cx='9' cy='77' r='0.8'/%3E%3Ccircle cx='54' cy='83' r='0.7'/%3E%3Ccircle cx='87' cy='68' r='0.8'/%3E%3Ccircle cx='38' cy='19' r='0.6'/%3E%3Ccircle cx='74' cy='37' r='0.6'/%3E%3Ccircle cx='18' cy='61' r='0.6'/%3E%3Ccircle cx='42' cy='67' r='0.7'/%3E%3C/g%3E%3C/svg%3E\")";

const LEGAL_LINKS = [
  { label: 'Privacy', href: '/privacy', route: 'privacy' },
  { label: 'Terms', href: '/terms', route: 'terms' },
  { label: 'Refund Policy', href: '/refund', route: 'refund' },
  { label: 'Cookies', href: '/terms', route: 'terms' },
] as const;

export type FooterPublicRoute = 'privacy' | 'terms' | 'refund' | 'contact' | 'pricing';

interface StickyFooterProps {
  onScrollTop?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onNavigate?: (route: FooterPublicRoute) => void;
}

/**
 * Concise Ref-3-aligned sticky curtain-reveal footer featuring crisp transparent
 * CrestFlow lockup artwork, workspace summary, Team RGB dev mascot, and sticker badges below.
 */
export const StickyFooter = forwardRef<HTMLElement, StickyFooterProps>(({ onScrollTop, onNavigate }, ref) => {
  return (
    <footer
      ref={ref}
      aria-label="Site footer"
      className="fixed inset-x-0 bottom-0 z-0 overflow-hidden bg-[#141417] text-[#F7F7F8]"
    >
      {/* Cached monochrome film-grain texture with zero runtime SVG filter rasterization */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: GRAIN_PATTERN_URL, backgroundSize: '96px 96px' }}
      />

      <div className="relative z-10 mx-auto w-full max-w-[1600px] px-6 sm:px-10 lg:px-12">
        {/* Top Row: Crisp CrestFlow Brand Lockup on Left, Team RGB dev Mascot on Right */}
        <div className="flex flex-col justify-between gap-6 border-b border-[#27272A] py-7 sm:flex-row sm:items-center">
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#top"
                  onClick={onScrollTop}
                  aria-label="CrestFlow top"
                  className="inline-flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8]"
                >
                  <img
                    src={crestflowLockupCreamUrl}
                    alt="CrestFlow"
                    width={216}
                    height={38}
                    className="h-8 sm:h-9 w-auto select-none object-contain"
                  />
                </a>
                <span className="lt-font-sub inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#1B1B20] px-3 py-1 text-[11.5px] text-[#D4D4D8]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FAF6E8]" aria-hidden="true" />
                  Built by <span className="font-semibold text-[#FFFFFF]">Team RGB dev</span>
                </span>
              </div>

              <p className="lt-font-sub mt-3 max-w-[540px] text-[13px] leading-[1.55] text-[#A1A1AA]">
                End-to-end client workspace for solo video editors &amp; creators — unified briefs,
                cut approvals, and zero-commission UPI invoicing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#27272A]/80 pt-3.5 text-[12px] text-[#A1A1AA] lt-font-sub">
              <span>© 2026 CrestFlow · Version 1.1.0</span>
              {LEGAL_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(e) => {
                    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    onNavigate(link.route);
                  }}
                  className="transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8]"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>

          <TeamRgbMascot />
        </div>

        {/* Bottom Row: Tilted Sticker Badges below + Support & Origin metadata */}
        <div className="flex flex-wrap items-center justify-between gap-5 py-5">
          <FooterStickerIcons />

          <div className="lt-font-sub flex flex-wrap items-center gap-4 text-[12px] text-[#A1A1AA]">
            <a
              href="mailto:support.crestflow@gmail.com"
              className="transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8]"
            >
              support.crestflow@gmail.com
            </a>
            <span className="text-[#3F3F46]" aria-hidden="true">
              •
            </span>
            <span className="text-[#71717A]">All rights reserved · Built in India</span>
          </div>
        </div>
      </div>
    </footer>
  );
});

StickyFooter.displayName = 'StickyFooter';
