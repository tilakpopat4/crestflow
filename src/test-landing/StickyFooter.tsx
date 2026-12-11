import React, { forwardRef, useId } from 'react';
import crestflowLockupCreamUrl from './brand-assets/crestflow-lockup-cream-transparent.png';
import { FooterStickerIcons } from './FooterStickerIcons';
import { TeamRgbMascot } from './TeamRgbMascot';

const LEGAL_LINKS = [
  { label: 'Privacy', href: '/privacy', route: 'privacy' },
  { label: 'Terms', href: '/terms', route: 'terms' },
  { label: 'Refund Policy', href: '/refund', route: 'refund' },
  { label: 'Cookies', href: '/cookies', route: 'cookies' },
  { label: 'Contact', href: '/contact', route: 'contact' },
] as const;

export type FooterPublicRoute = 'privacy' | 'terms' | 'refund' | 'cookies' | 'contact';

interface StickyFooterProps {
  onScrollTop?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onNavigate?: (route: FooterPublicRoute) => void;
  positioning?: 'fixed' | 'sticky';
  className?: string;
}

/**
 * Concise Ref-3-aligned sticky curtain-reveal footer featuring crisp transparent
 * CrestFlow lockup artwork, workspace summary, Team RGB dev mascot, and sticker badges below.
 */
export const StickyFooter = forwardRef<HTMLElement, StickyFooterProps>(({
  onScrollTop,
  onNavigate,
  positioning = 'fixed',
  className = '',
}, ref) => {
  const grainId = useId();
  const positionClass = positioning === 'sticky' ? 'sticky bottom-0 z-0 w-full' : 'fixed inset-x-0 bottom-0 z-0';

  return (
    <footer
      ref={ref}
      aria-label="Site footer"
      className={`${positionClass} overflow-hidden border-t border-[#1E1E24] bg-[#141417] text-[#F7F7F8] [&_a]:no-underline [&_a:hover]:font-normal ${className}`.trim()}
    >
      {/* Subtle monochrome film-grain texture via procedural SVG fractalNoise */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09] mix-blend-overlay"
      >
        <filter id={grainId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grainId})`} />
      </svg>

      <div className="relative z-10 mx-auto w-full max-w-[78.75rem] px-6 sm:px-10 lg:px-12">
        {/* Top Row: Crisp CrestFlow Brand Lockup on Left, Team RGB dev Mascot on Right */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#27272A] py-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 flex-col justify-between gap-2.5">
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
                <span className="lt-font-sub inline-flex items-center gap-1 rounded-full bg-[#1B1B20] px-3 py-1 text-[0.71875rem] text-[#D4D4D8]">
                  Built by <span className="font-semibold text-[#FFFFFF]">Team RGB dev</span>
                </span>
              </div>

              <p className="lt-font-sub mt-2 max-w-[33.75rem] text-[0.8125rem] leading-[1.5] text-[#A1A1AA]">
                CrestFlow is an end-to-end freelancer CRM and invoicing workspace for solo video editors &amp; creators — manage clients, track deliverables with optional Google Drive uploads, send PDF invoices via Gmail, and collect zero-commission UPI payouts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#27272A]/80 pt-2.5 text-[0.75rem] text-[#A1A1AA] lt-font-sub">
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
                  className="text-[#A1A1AA] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8]"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>

          <TeamRgbMascot />
        </div>

        {/* Bottom Row: Tilted Sticker Badges below + Support & Origin metadata */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-3">
          <FooterStickerIcons />

          <div className="lt-font-sub flex flex-wrap items-center gap-4 text-[0.75rem] text-[#A1A1AA]">
            <a
              href="mailto:support.crestflow@gmail.com"
              className="text-[#A1A1AA] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6E8]"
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
