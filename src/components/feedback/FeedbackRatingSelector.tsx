import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface FeedbackRatingSelectorProps {
  rating: number;
  hoveredRating: number;
  onRatingChange: (val: number) => void;
  onHoverChange: (val: number) => void;
}

const RATING_LABELS: Record<number, string> = {
  5: 'Exceptional Work! (5/5)',
  4: 'Great Service (4/5)',
  3: 'Average Service (3/5)',
  2: 'Needs Improvement (2/5)',
  1: 'Poor Experience (1/5)',
};

const CoffeeMugIcon: React.FC<{ index: number; isLit: boolean }> = ({ index, isLit }) => (
  <svg
    viewBox="0 0 36 36"
    className="w-10 h-10 overflow-visible"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <clipPath id={`cf-mug-clip-${index}`}>
        <path d="M8.5 13.2h16v7.5a7.5 7.5 0 0 1-7.5 7.5h-1a7.5 7.5 0 0 1-7.5-7.5v-7.5Z" />
      </clipPath>
    </defs>
    {/* Steam wisps */}
    <g className="cf-mug-steam" opacity={isLit ? 0.8 : 0.2}>
      <path
        d="M12 7.5c0-1.5 1.2-2 1.2-3.5M16.5 7c0-1.7 1.2-2.2 1.2-3.8M21 7.5c0-1.5 1.2-2 1.2-3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
    {/* Liquid fill clipped to mug interior, animated by GSAP */}
    <g clipPath={`url(#cf-mug-clip-${index})`}>
      <rect
        className="cf-mug-liquid"
        x="8"
        y="14"
        width="17"
        height="15"
        fill="currentColor"
        opacity={0.92}
        style={{ transformOrigin: '50% 100%' }}
      />
    </g>
    {/* Mug body */}
    <path
      d="M7.5 12h18a1 1 0 0 1 1 1v7.7a8.5 8.5 0 0 1-8.5 8.5h-2A8.5 8.5 0 0 1 7.5 20.7V13a1 1 0 0 1 1-1Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Mug handle */}
    <path
      d="M26.5 14.5h2.2a3.3 3.3 0 0 1 0 6.6h-2.2"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const FeedbackRatingSelector: React.FC<FeedbackRatingSelectorProps> = ({
  rating,
  hoveredRating,
  onRatingChange,
  onHoverChange,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const activeRating = hoveredRating || rating;
  const activeLabel = activeRating > 0 ? RATING_LABELS[activeRating] : null;

  useEffect(() => {
    const container = rowRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const buttons = Array.from(container.querySelectorAll<HTMLElement>('.cf-mug-btn'));
    const ctx = gsap.context(() => {
      buttons.forEach((btn, idx) => {
        const cupNum = idx + 1;
        const lit = cupNum <= activeRating;
        const liquid = btn.querySelector('.cf-mug-liquid');
        const steam = btn.querySelector('.cf-mug-steam');

        if (reducedMotion) {
          gsap.set(btn, { scale: lit ? 1.06 : 1 });
          if (liquid) gsap.set(liquid, { scaleY: lit ? 1 : 0 });
          if (steam) gsap.set(steam, { y: 0, opacity: lit ? 0.8 : 0.2 });
          return;
        }

        gsap.to(btn, {
          scale: lit ? 1.1 : 1,
          duration: 0.28,
          delay: lit ? idx * 0.035 : 0,
          ease: lit ? 'back.out(2)' : 'power2.out',
          overwrite: 'auto',
        });

        if (liquid) {
          gsap.to(liquid, {
            scaleY: lit ? 1 : 0,
            duration: 0.34,
            delay: lit ? idx * 0.04 : 0,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }

        if (steam) {
          gsap.killTweensOf(steam);
          if (lit) {
            gsap.fromTo(
              steam,
              { y: 1, opacity: 0.45 },
              {
                y: -2.5,
                opacity: 0.9,
                duration: 0.9,
                delay: idx * 0.08,
                repeat: -1,
                yoyo: true,
                ease: 'sine.inOut',
              }
            );
          } else {
            gsap.to(steam, { y: 0, opacity: 0.2, duration: 0.2, ease: 'power2.out' });
          }
        }
      });
    }, container);

    return () => ctx.revert();
  }, [activeRating]);

  return (
    <div className="bg-bg-surface border border-border-default rounded-xl p-5 text-center space-y-3">
      <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider">
        Rate Your Experience *
      </label>
      <div ref={rowRef} className="flex justify-center items-center gap-3">
        {[1, 2, 3, 4, 5].map((cup) => {
          const isLit = cup <= activeRating;
          return (
            <button
              type="button"
              key={cup}
              onClick={() => onRatingChange(cup)}
              onMouseEnter={() => onHoverChange(cup)}
              onMouseLeave={() => onHoverChange(0)}
              className={`cf-mug-btn p-1 rounded-lg transition-colors duration-150 cursor-pointer outline-none border-0 bg-transparent ${
                isLit ? 'text-text-primary' : 'text-text-secondary/35 hover:text-text-primary/70'
              }`}
              title={`Rate ${cup} out of 5`}
              aria-label={`Rate ${cup} out of 5`}
            >
              <CoffeeMugIcon index={cup} isLit={isLit} />
            </button>
          );
        })}
      </div>
      {activeLabel ? (
        <span className="block text-xs font-semibold text-text-primary">
          {activeLabel}
        </span>
      ) : (
        <span className="block text-[11px] text-text-secondary">
          Select 1 to 5 coffee mugs
        </span>
      )}
    </div>
  );
};

export default FeedbackRatingSelector;
