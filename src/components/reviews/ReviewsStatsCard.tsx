import React, { useRef, useState } from 'react';
import { Coffee } from 'lucide-react';
import { Card } from '../ui/Card';
import { MonochromeCoffeeCupSvg } from '../dashboard/MonochromeCoffeeCupSvg';

interface ReviewsStatsCardProps {
  averageRating: number;
  totalReviews: number;
  ratingCounts: { 5: number; 4: number; 3: number; 2: number; 1: number };
}

/**
 * ReviewsStatsCard Component
 * Displays overall client rating score with the monochrome glass coffee cup and distribution bars.
 */
export const ReviewsStatsCard: React.FC<ReviewsStatsCardProps> = ({
  averageRating,
  totalReviews,
  ratingCounts,
}) => {
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const displayRating = hoveredLevel ?? averageRating;
  const numberRef = useRef<HTMLSpanElement | null>(null);

  return (
    <Card className="p-6 flex flex-col md:flex-row lg:col-span-2 items-stretch gap-6 md:gap-8 bg-bg-surface-raised border-0">
      <div className="flex items-center gap-5 p-2 md:border-r md:border-border-default md:pr-8 shrink-0">
        <MonochromeCoffeeCupSvg rating={displayRating} numberRef={numberRef} />

        <div className="min-w-0">
          <span className="cf-dash-allo-sub text-[0.6875rem] uppercase tracking-[0.12em] opacity-60 block">
            Feedback
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span
              ref={numberRef}
              className="cf-dash-allo-num text-3xl sm:text-4xl font-semibold text-text-primary leading-none"
            >
              {displayRating.toFixed(1)}
            </span>
            <span className="cf-dash-allo-num text-xs text-text-secondary">
              / 5.0 · {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 mt-2.5" onMouseLeave={() => setHoveredLevel(null)}>
            {[1, 2, 3, 4, 5].map((level) => {
              const active = level <= Math.round(displayRating);
              return (
                <button
                  key={level}
                  type="button"
                  onMouseEnter={() => setHoveredLevel(level)}
                  onFocus={() => setHoveredLevel(level)}
                  onBlur={() => setHoveredLevel(null)}
                  onClick={() => setHoveredLevel((prev) => (prev === level ? null : level))}
                  aria-label={`Preview ${level} out of 5 cup fill`}
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-all duration-150 cursor-pointer border-0 ${
                    active
                      ? 'bg-btn-primary-bg text-btn-primary-fg scale-105'
                      : 'bg-bg-app text-text-secondary hover:bg-pill-hover-bg'
                  }`}
                >
                  <Coffee size={12} strokeWidth={1.9} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center space-y-2">
        {[5, 4, 3, 2, 1].map((rating) => {
          const count = ratingCounts[rating as 5 | 4 | 3 | 2 | 1] || 0;
          const percent = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
          return (
            <div key={rating} className="flex items-center text-xs gap-3">
              <span className="w-3 font-semibold text-text-secondary font-mono tabular-nums">{rating}</span>
              <Coffee size={13} strokeWidth={1.9} className="text-text-primary shrink-0" />
              <div className="flex-1 bg-bg-app h-2 rounded-full overflow-hidden">
                <div
                  className="bg-btn-primary-bg h-full rounded-full transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="w-8 text-right text-text-secondary font-medium font-mono tabular-nums">
                {count}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
