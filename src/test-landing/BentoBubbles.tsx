import React, { useEffect, useRef, useState } from 'react';
import { BlurFade } from './BlurFade';
import { BENTO_CARDS_COPY, type BentoTextSegment } from './bentoCardsData';
import {
  ClientsManagementPreview,
  InvoiceManagementPreview,
  PersonalizedPortfolioPreview,
  ToolIntegrationsPreview,
} from './BubbleAnimations';
import { useBentoHoverReveal, type BentoTileKey } from './useBentoGsap';

interface BubbleCardProps {
  tileKey: BentoTileKey;
  title: string;
  paragraphs: readonly (readonly BentoTextSegment[])[];
  closingNote: string;
  spanClass: string;
  delay?: number;
  cacheKey: string;
  borderlessSurface?: boolean;
  preview: React.ReactNode;
}

/**
 * Feature Bento tile with fixed min-height and uniform 14px radius.
 * Stationary at rest; hovering fires an ultra-snappy (~0.35s) GSAP vector snap
 * that enlarges the card and reveals the white Spectral editorial details sheet.
 */
const BubbleCard: React.FC<BubbleCardProps> = ({
  tileKey,
  title,
  paragraphs,
  closingNote,
  spanClass,
  delay = 0,
  cacheKey,
  borderlessSurface = false,
  preview,
}) => {
  const cardRef = useRef<HTMLElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useBentoHoverReveal(cardRef, tileKey, isOpen);

  // Close opened cards on outside click or Escape key.
  useEffect(() => {
    if (!isOpen) return;
    const onOutsideTap = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutsideTap);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onOutsideTap);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    setIsOpen(true);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    setIsOpen(false);
  };

  const handleCardClick = () => {
    setIsOpen((prev) => !prev);
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsOpen((prev) => !prev);
    }
  };

  return (
    <BlurFade
      delay={delay}
      duration={0.2}
      blur="0px"
      inView
      cacheKey={cacheKey}
      className={`relative z-10 flex h-full w-full hover:z-30 focus-within:z-30 ${
        isOpen ? 'z-30' : ''
      } ${spanClass}`}
    >
      <article
        ref={cardRef}
        data-bento-tile={tileKey}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onClick={handleCardClick}
        onKeyDown={handleCardKeyDown}
        className={`lt-bubble-card group relative flex min-h-[24.5rem] h-full w-full cursor-pointer rounded-[0.875rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3F3F46] ${
          isOpen ? 'lt-card-open' : ''
        }`}
      >
        <div
          className="lt-card-hover-shadow pointer-events-none absolute inset-0 rounded-[inherit] opacity-0"
          aria-hidden="true"
        />

        <div
          className={`relative flex h-full w-full flex-col overflow-hidden rounded-[0.875rem] ${
            borderlessSurface
              ? 'bg-[#F3F4F6]'
              : 'border border-[#E4E4E7] bg-gradient-to-b from-[#FFFFFF] via-[#F7F7F8] to-[#ECECEF] transition-colors duration-200 group-hover:border-[#D4D4D8]'
          }`}
        >
          {/* Full-card solid white wash when details reveal so header & body share one clean surface */}
          <div
            className="lt-card-surface pointer-events-none absolute inset-0 z-10 bg-[#FFFFFF]"
            aria-hidden="true"
          />

          <h2 className="lt-font-sub relative z-20 flex-none px-7 pt-7 text-left text-[1.5rem] sm:text-[1.625rem] lg:text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#3F3F46]">
            {title}
          </h2>

          {/* Uniform stage below heading: stationary crisp vector at rest; hover snaps artwork into details */}
          <div className="relative z-20 flex min-h-0 flex-1 items-center justify-center px-6 pt-2 pb-6">
            <div className="lt-preview-stage flex h-full w-full items-center justify-center">
              {preview}
            </div>

            <div className="lt-reveal-sheet pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto px-7 pt-4 pb-7">
              <div>
                <div className="lt-reveal-rule mb-3.5 h-px w-full bg-[#E4E4E7]" aria-hidden="true" />
                <div className="space-y-2.5 max-w-[40ch]">
                  {paragraphs.map((segments, pIdx) => (
                    <p
                      key={pIdx}
                      className="lt-reveal-line spectral-regular-italic text-[1rem] sm:text-[1.0625rem] leading-[1.52] text-[#27272A]"
                    >
                      {segments.map((seg, sIdx) =>
                        seg.highlight ? (
                          <span
                            key={sIdx}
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

              <span className="lt-reveal-line spectral-medium-italic mt-3 block max-w-[40ch] text-[0.875rem] sm:text-[0.9375rem] text-[#52525B]">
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
  /** Reserved prop for intro overlay synchronization. */
  paused?: boolean;
}

const BENTO_PREVIEWS: readonly { key: BentoTileKey; node: React.ReactNode }[] = [
  { key: 'clients', node: <ClientsManagementPreview /> },
  { key: 'invoice', node: <InvoiceManagementPreview /> },
  { key: 'portfolio', node: <PersonalizedPortfolioPreview /> },
  { key: 'integrations', node: <ToolIntegrationsPreview /> },
];

/**
 * Staggered 2-column Bento grid: four minimal 2D inline SVG illustrations stationary at rest,
 * triggering snappy ~0.35s GSAP + DrawSVG hover animations that flow into the editorial details reveal.
 */
export const BentoBubbles: React.FC<BentoBubblesProps> = () => (
  <section className="lt-bento-grid" aria-label="CrestFlow feature cards">
    {BENTO_CARDS_COPY.map((card, idx) => (
      <BubbleCard
        key={card.cacheKey}
        tileKey={BENTO_PREVIEWS[idx].key}
        title={card.title}
        spanClass={card.spanClass}
        cacheKey={card.cacheKey}
        borderlessSurface
        paragraphs={card.paragraphs}
        closingNote={card.closingNote}
        preview={BENTO_PREVIEWS[idx].node}
      />
    ))}
  </section>
);
