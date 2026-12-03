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
  headerClassName?: string;
  originClass?: string;
  fadeEdge?: 'top' | 'bottom';
  delay?: number;
  cacheKey: string;
  borderlessSurface?: boolean;
  children: React.ReactNode;
}

/**
 * Portrait Bento card with fixed grid footprint: enlarges over siblings on hover/tap
 * without shifting layout, revealing rich Spectral serif/italic copy with crimson
 * underlines under key creator benefits.
 */
const BubbleCard: React.FC<BubbleCardProps> = ({
  title,
  paragraphs,
  closingNote,
  headerClassName = 'pt-6',
  originClass = 'origin-center',
  fadeEdge,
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

  const padMaskClass =
    fadeEdge === 'top'
      ? 'self-stretch -mx-28 px-28 -mt-12 pt-12 -mb-32 pb-32 [mask-image:linear-gradient(to_bottom,transparent_0%,transparent_4.5%,rgba(0,0,0,0.75)_7.5%,#000_9.5%)]'
      : fadeEdge === 'bottom'
        ? 'self-stretch -mx-28 px-28 -mt-32 pt-32 -mb-14 pb-14 [mask-image:linear-gradient(to_top,transparent_0%,transparent_9%,rgba(0,0,0,0.65)_14%,#000_19%)]'
        : 'w-full';

  return (
    <BlurFade
      delay={delay}
      inView
      cacheKey={cacheKey}
      className={`pointer-events-none relative z-10 flex min-h-0 lg:flex-1 hover:z-30 focus-visible:z-30 ${tappedOpen ? 'z-30' : ''} ${padMaskClass}`}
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
        className={`lt-bubble-card group pointer-events-auto relative flex h-[300px] lg:h-auto lg:flex-1 w-full cursor-pointer rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3F3F46] ${originClass} ${
          tappedOpen ? 'lt-card-open' : ''
        }`}
      >
        <div
          className={`relative flex h-full w-full flex-col overflow-hidden rounded-[14px] ${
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

          <h2
            className={`lt-font-sub relative z-20 shrink-0 px-5 text-left text-[24px] sm:text-[26px] lg:text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#3F3F46] ${headerClassName}`}
          >
            {title}
          </h2>

          {/* Stage below heading: fades out cleanly while Spectral sheet glides in */}
          <div className="relative z-20 min-h-0 flex-1">
            <div className="lt-preview-stage h-full w-full">{children}</div>

            <div className="lt-reveal-sheet pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto px-5 pt-3.5 pb-5">
              <div>
                <div className="lt-reveal-rule mb-3 h-px w-full bg-[#E4E4E7]" aria-hidden="true" />
                <div className="space-y-2.5">
                  {paragraphs.map((segments, pIdx) => (
                    <p
                      key={pIdx}
                      style={{ '--lt-delay': `${35 + pIdx * 55}ms` } as React.CSSProperties}
                      className="lt-reveal-line spectral-regular-italic text-[16px] sm:text-[17px] leading-[1.52] text-[#27272A]"
                    >
                      {segments.map((seg, sIdx) =>
                        seg.highlight ? (
                          <span
                            key={sIdx}
                            style={
                              { '--lt-ul-delay': `${seg.ulDelayMs ?? 190}ms` } as React.CSSProperties
                            }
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
                style={{ '--lt-delay': '150ms' } as React.CSSProperties}
                className="lt-reveal-line spectral-medium-italic mt-3 block text-[14px] sm:text-[15px] text-[#52525B]"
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
      className={`grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:h-full ${isActive ? '' : 'lt-paused'}`}
      aria-label="CrestFlow feature cards"
    >
      {/* Column 1 */}
      <div className="relative flex flex-col gap-5 lg:h-full lg:pb-12">
        <BubbleCard
          title="Clients Management"
          headerClassName="pt-11"
          originClass="origin-top"
          fadeEdge="top"
          delay={0.02}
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
          closingNote="Built so editors spend time cutting—not chasing emails."
        >
          <ClientsManagementPreview />
        </BubbleCard>

        <BubbleCard
          title="Personalized Portfolio"
          originClass="origin-center"
          delay={0.12}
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
      </div>

      {/* Column 2 */}
      <div className="relative flex flex-col gap-5 sm:mt-14 lg:mt-0 lg:h-full lg:pt-14">
        <BubbleCard
          title="Invoice Management"
          originClass="origin-center"
          delay={0.07}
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

        <BubbleCard
          title="Tool Integrations"
          originClass="origin-bottom"
          fadeEdge="bottom"
          delay={0.17}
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
          closingNote="Every creator essential wired together—zero tab switching."
        >
          <ToolIntegrationsPreview />
        </BubbleCard>
      </div>
    </section>
  );
};
