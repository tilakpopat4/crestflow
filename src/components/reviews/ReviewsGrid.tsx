import React, { useState } from 'react';
import { Check, Coffee, EyeOff, Loader2, Trash2, MessageSquare } from 'lucide-react';
import { ClientReview } from '../../types';
import { Card } from '../ui/Card';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/EmptyState';

interface ReviewsGridProps {
  reviews: ClientReview[];
  searchQuery: string;
  ratingFilter: number | 'all';
  onDeleteReview: (id: string) => void;
  onToggleApprove?: (id: string, nextApproved: boolean) => void;
  pendingApprovalId?: string | null;
}

/**
 * ReviewsGrid Component
 * Renders client review cards or empty state, with portfolio approval toggle and delete confirmation.
 */
export const ReviewsGrid: React.FC<ReviewsGridProps> = ({
  reviews,
  searchQuery,
  ratingFilter,
  onDeleteReview,
  onToggleApprove,
  pendingApprovalId = null,
}) => {
  const [reviewToDelete, setReviewToDelete] = useState<string | null>(null);
  const [isDeletingReview, setIsDeletingReview] = useState(false);

  React.useEffect(() => {
    if (!reviewToDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeletingReview) setReviewToDelete(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reviewToDelete, isDeletingReview]);

  return (
    <>
      {reviews.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((review) => (
            <Card
              key={review.id}
              className="p-5 flex flex-col justify-between bg-bg-surface-raised border-0 relative group"
            >
              <button
                type="button"
                onClick={() => setReviewToDelete(review.id)}
                className="absolute right-3.5 top-3.5 text-text-secondary hover:text-accent-critical p-1.5 rounded-md transition-colors md: md: cursor-pointer border-0 bg-transparent"
                title="Delete review"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <div className="space-y-3">
                <div className="flex items-start justify-between pr-8">
                  <div className="flex gap-1" aria-label={`Rated ${review.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((level) => (
                      <span
                        key={level}
                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center ${
                          level <= review.rating
                            ? 'bg-btn-primary-bg text-btn-primary-fg'
                            : 'bg-bg-app text-text-secondary opacity-45'
                        }`}
                      >
                        <Coffee size={12} strokeWidth={1.9} />
                      </span>
                    ))}
                  </div>
                  <span className="text-xs text-text-secondary font-mono tabular-nums">
                    {new Date(review.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-text-primary text-sm leading-relaxed">
                    &ldquo;{review.feedbackText}&rdquo;
                  </p>
                  {review.projectName && (
                    <p className="text-xs text-text-secondary">
                      {review.projectName}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3.5 border-t border-bg-surface-raised mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-bg-app flex items-center justify-center text-xs font-bold text-text-primary shrink-0">
                    {review.clientName.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-semibold text-text-primary truncate">
                    {review.clientName}
                  </span>
                </div>

                {onToggleApprove && (
                  <button
                    type="button"
                    aria-pressed={review.isApproved === true}
                    disabled={pendingApprovalId === review.id}
                    onClick={() => onToggleApprove(review.id, review.isApproved !== true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border-0 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                      review.isApproved === true
                        ? 'bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover'
                        : 'bg-bg-app text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {pendingApprovalId === review.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : review.isApproved === true ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {review.isApproved === true ? 'On portfolio' : 'Approve'}
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={MessageSquare}
          title="No reviews"
          description={
            searchQuery || ratingFilter !== 'all'
              ? 'Try another search or filter.'
              : 'Client reviews will appear here.'
          }
        />
      )}

      {reviewToDelete && (
        <div
          onClick={() => { if (!isDeletingReview) setReviewToDelete(null); }}
          role="dialog"
          aria-modal="true"
          aria-label="Delete review?"
          className="fixed inset-0 bg-bg-app z-50 flex items-center justify-center p-4 cursor-pointer select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-bg-surface-raised border-0 rounded-xl max-w-sm w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 cursor-default"
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-text-primary">Delete review?</h3>
              <p className="text-xs text-text-secondary">
                This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isDeletingReview}
                onClick={() => setReviewToDelete(null)}
                className="text-xs border-0"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isDeletingReview}
                onClick={async () => {
                  if (!reviewToDelete || isDeletingReview) return;
                  setIsDeletingReview(true);
                  try {
                    await onDeleteReview(reviewToDelete);
                    setReviewToDelete(null);
                  } catch {
                    setReviewToDelete(null);
                  } finally {
                    setIsDeletingReview(false);
                  }
                }}
                className="text-xs border-0"
              >
                {isDeletingReview ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
