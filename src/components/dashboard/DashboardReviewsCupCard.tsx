import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Coffee } from 'lucide-react';
import { ClientReview } from '../../types';
import { SAMPLE_REVIEWS } from '../../data/sampleWorkspaceData';
import { useFirestore } from '../../hooks/useFirestore';
import { useAccess } from '../../hooks/useAccess';
import { MonochromeCoffeeCupSvg } from './MonochromeCoffeeCupSvg';

interface DashboardReviewsCupCardProps {
  uid?: string;
  onOpenReviews: () => void;
}

/**
 * Full-width dashboard Client Reviews bubble featuring the GSAP monochrome
 * glass coffee cup fill animation and recent client feedback snippets.
 */
export const DashboardReviewsCupCard: React.FC<DashboardReviewsCupCardProps> = ({
  uid,
  onOpenReviews,
}) => {
  const access = useAccess();
  const isExploring = access.state === 'none';
  const liveUid = !isExploring ? uid : undefined;
  const { data: fsReviews } = useFirestore<ClientReview>('reviews', liveUid);
  const reviews = isExploring ? SAMPLE_REVIEWS : fsReviews;

  const totalReviews = reviews.length;
  const averageRating = useMemo(() => {
    if (totalReviews === 0) return 0;
    return Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1));
  }, [reviews, totalReviews]);

  const latestReviews = useMemo(() => {
    return [...reviews]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 2);
  }, [reviews]);

  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const displayRating = hoveredLevel ?? averageRating;
  const numberRef = useRef<HTMLSpanElement | null>(null);

  return (
    <div className="cf-dash-bubble cf-dash-bubble-float p-5 sm:p-6 w-full">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5 min-w-0">
          <MonochromeCoffeeCupSvg rating={displayRating} numberRef={numberRef} />

          <div className="min-w-0">
            <span className="cf-dash-allo-sub text-[0.6875rem] uppercase tracking-[0.12em] opacity-60 block">
              Feedback
            </span>
            <h3 className="cf-dash-allo-heading text-base sm:text-lg text-text-primary">
              Client Reviews
            </h3>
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
                        ? 'bg-neutral-900 text-white scale-105'
                        : 'bg-bg-app text-text-secondary hover:bg-neutral-200'
                    }`}
                  >
                    <Coffee size={12} strokeWidth={1.9} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
          {latestReviews.length === 0 ? (
            <div className="sm:col-span-2 rounded-2xl bg-bg-app/70 px-4 py-3.5 flex items-center justify-between">
              <span className="cf-dash-allo-inside text-xs text-text-secondary">
                No client reviews yet. Send your feedback link from Reviews.
              </span>
            </div>
          ) : (
            latestReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl bg-bg-app/70 px-4 py-3 flex flex-col justify-between gap-1.5 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="cf-dash-allo-heading text-xs text-text-primary truncate">
                    {rev.clientName}
                  </span>
                  <span className="cf-dash-allo-num text-[0.6875rem] px-2 py-0.5 rounded-full bg-bg-surface text-text-primary shrink-0">
                    {rev.rating.toFixed(1)}
                  </span>
                </div>
                <p className="cf-dash-allo-inside text-xs text-text-secondary line-clamp-2 m-0">
                  “{rev.feedbackText}”
                </p>
              </div>
            ))
          )}
        </div>

        <div className="shrink-0 flex items-center justify-end">
          <button
            type="button"
            onClick={onOpenReviews}
            className="cf-dash-allo-inside inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 text-white text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer border-0"
          >
            All Reviews <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardReviewsCupCard;
