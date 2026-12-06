import React, { useEffect, useRef, useState } from 'react';
import { useActiveInViewport } from './animationCache';
import { BlurFade } from './BlurFade';
import {
  ClientsManagementPreview,
  InvoiceManagementPreview,
  PersonalizedPortfolioPreview,
  ToolIntegrationsPreview,
} from './BubbleAnimations';

interface TextSegment {
  text: string;
  highlight?: boolean;
  ulDelayMs?: number;
}

interface BubbleCardProps {
  title: string;
  paragraphs: readonly (readonly TextSegment[])[];
  closingNote: string;
  spanClass: string;
  delay?: number;
  cacheKey: string;
  borderlessSurface?: boolean;
  children: React.ReactNode;
}

/**
 * Feature Bento tile with fixed min-height and uniform 14px radius.
 * Mock UI is pinned to the bottom via margin-top: auto; hover/focus-within
 * reveals Spectral copy inside the tile bounds without resizing or overlapping.
 */
const BubbleCard: React.FC<BubbleCardProps> = ({
  title,
  paragraphs,
  closingNote,
  spanClass,
  delay = 0,
  cacheKey,
  borderlessSurface = false,
  children,
}) => {
  const cardRef = useRef<HTMLElement>(null);
  const [tappedOpen, setTappedOpen] = useState(false);

  // Close touch-tapped cards when tapping anywhere outside the card.
  useEffect(() => {
    if (!tappedOpen) return;
    const onOutsideTap = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setTappedOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutsideTap);
    return () => document.removeEventListener('pointerdown', onOutsideTap);
  }, [tappedOpen]);

  return (
    <BlurFade
      delay={delay}
      duration={0.2}
      blur="0px"
      inView
      cacheKey={cacheKey}
      className={`relative z-10 flex h-full w-full hover:z-30 focus-within:z-30 ${
        tappedOpen ? 'z-30' : ''
      } ${spanClass}`}
    >
      <article
        ref={cardRef}
        tabIndex={0}
        aria-expanded={tappedOpen}
        onClick={() => setTappedOpen((prev) => !prev)}
        onMouseLeave={(e) => {
          setTappedOpen(false);
          e.currentTarget.blur();
        }}
        className={`lt-bubble-card group relative flex min-h-[24.5rem] h-full w-full cursor-pointer rounded-[0.875rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3F3F46] ${
          tappedOpen ? 'lt-card-open' : ''
        }`}
      >
        <div
          className={`relative flex h-full w-full flex-col overflow-hidden rounded-[0.875rem] ${
            borderlessSurface
              ? 'bg-[#F3F4F6]'
              : 'border border-[#E4E4E7] bg-gradient-to-b from-[#FFFFFF] via-[#F7F7F8] to-[#ECECEF] transition-colors duration-200 group-hover:border-[#D4D4D8]'
          }`}
        >
          {/* Full-card solid white wash when opened so header & body share one clean surface */}
          <div
            className="lt-card-surface pointer-events-none absolute inset-0 z-10 bg-[#FFFFFF]"
            aria-hidden="true"
          />

          <h2 className="lt-font-sub relative z-20 flex-none px-7 pt-7 text-left text-[1.5rem] sm:text-[1.625rem] lg:text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#3F3F46]">
            {title}
          </h2>

          {/* Uniform stage below heading: vertically centers mock UI; hover fades/blurs UI & fades in info copy */}
          <div className="relative z-20 flex min-h-0 flex-1 items-center justify-center px-7 pb-7">
            <div className="lt-preview-stage flex w-full items-center justify-center">{children}</div>

            <div className="lt-reveal-sheet pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto px-7 pt-4 pb-7">
              <div>
                <div className="lt-reveal-rule mb-3.5 h-px w-full bg-[#E4E4E7]" aria-hidden="true" />
                <div className="space-y-2.5 max-w-[40ch]">
                  {paragraphs.map((segments, pIdx) => (
                    <p
                      key={pIdx}
                      style={{ '--lt-delay': `${20 + pIdx * 45}ms` } as React.CSSProperties}
                      className="lt-reveal-line spectral-regular-italic text-[1rem] sm:text-[1.0625rem] leading-[1.52] text-[#27272A]"
                    >
                      {segments.map((seg, sIdx) =>
                        seg.highlight ? (
                          <span
                            key={sIdx}
                            style={{ '--lt-ul-delay': `${seg.ulDelayMs ?? 150}ms` } as React.CSSProperties}
                            className="lt-accent-underline spectral-semibold-italic text-[#111111]"
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                        )
                      )}
                    </p>
                  ))}
                </div>
              </div>

              <span
                style={{ '--lt-delay': '110ms' } as React.CSSProperties}
                className="lt-reveal-line spectral-medium-italic mt-3 block max-w-[40ch] text-[0.875rem] sm:text-[0.9375rem] text-[#52525B]"
              >
                {closingNote}
              </span>
            </div>
          </div>
        </div>
      </article>
    </BlurFade>
  );
};

export interface BentoBubblesProps {
  /** Temporarily pauses continuous animations (e.g. while intro curtain is closed). */
  paused?: boolean;
}

/**
 * Staggered 2-column Bento grid: enlarged hover expansion over siblings,
 * rich Spectral serif & italic highlights with crimson underlines, zero layout shift.
 */
export const BentoBubbles: React.FC<BentoBubblesProps> = ({ paused = false }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const isActive = useActiveInViewport(sectionRef) && !paused;

  return (
    <section
      ref={sectionRef}
      className={`lt-bento-grid ${isActive ? '' : 'lt-paused'}`}
      aria-label="CrestFlow feature cards"
    >
      {/* Row 1: Big (7 cols) + Small (5 cols) */}
      <BubbleCard
        title="Clients Management"
        spanClass="lt-tile-wide"
        cacheKey="lt-bubble-1"
        borderlessSurface
        paragraphs={[
          [
            { text: 'Keep every brief, cut revision, and ' },
            { text: 'client approval unified', highlight: true, ulDelayMs: 200 },
            { text: ' inside one calm studio timeline.' },
          ],
          [
            { text: 'Track retainers, deliverables, and feedback with ' },
            { text: 'zero scattered threads', highlight: true, ulDelayMs: 310 },
            { text: '.' },
          ],
        ]}
        closingNote="Built so editors spend time cutting - not chasing emails."
      >
        <ClientsManagementPreview />
      </BubbleCard>

      <BubbleCard
        title="Invoice Management"
        spanClass="lt-tile-narrow"
        cacheKey="lt-bubble-2"
        borderlessSurface
        paragraphs={[
          [
            { text: 'Issue clean ' },
            { text: 'UPI QR and Razorpay', highlight: true, ulDelayMs: 200 },
            { text: ' invoices in seconds with server-verified status.' },
          ],
          [
            { text: 'Monitor ' },
            { text: 'real-time paid settlement', highlight: true, ulDelayMs: 310 },
            { text: ' and print-ready PDFs without extra apps.' },
          ],
        ]}
        closingNote="From approved deliverable to settled payout in two clicks."
      >
        <InvoiceManagementPreview />
      </BubbleCard>

      {/* Row 2: Small (5 cols) + Big (7 cols) */}
      <BubbleCard
        title="Personalized Portfolio"
        spanClass="lt-tile-narrow"
        cacheKey="lt-bubble-3"
        borderlessSurface
        paragraphs={[
          [
            { text: 'Turn delivered cuts into a ' },
            { text: 'curated public showcase', highlight: true, ulDelayMs: 200 },
            { text: ' hosted right on your own CrestFlow link.' },
          ],
          [
            { text: 'Pair sample Drive reels with ' },
            { text: 'verified client reviews', highlight: true, ulDelayMs: 310 },
            { text: ' automatically.' },
          ],
        ]}
        closingNote="One clean portfolio link ready to win your next retainer."
      >
        <PersonalizedPortfolioPreview />
      </BubbleCard>

      <BubbleCard
        title="Tool Integrations"
        spanClass="lt-tile-wide"
        cacheKey="lt-bubble-4"
        paragraphs={[
          [
            { text: 'Connect ' },
            { text: 'Google Drive folders', highlight: true, ulDelayMs: 200 },
            { text: ', Razorpay billing, and UPI QR in one unified workflow.' },
          ],
          [
            { text: 'Sync briefs and assets through ' },
            { text: 'branded onboarding links', highlight: true, ulDelayMs: 310 },
            { text: ' seamlessly.' },
          ],
        ]}
        closingNote="Every creator essential wired together - zero tab switching."
      >
        <ToolIntegrationsPreview />
      </BubbleCard>
    </section>
  );
};
