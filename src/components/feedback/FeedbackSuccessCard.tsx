import React from 'react';
import { CheckCircle2, Coffee } from 'lucide-react';
import Logo from '../Logo';

interface FeedbackSuccessCardProps {
  freelancerName: string;
  clientName: string;
  projectName?: string;
  rating: number;
  feedbackText: string;
  isExisting?: boolean;
}

export const FeedbackSuccessCard: React.FC<FeedbackSuccessCardProps> = ({
  freelancerName,
  clientName,
  projectName,
  rating,
  feedbackText,
  isExisting = false,
}) => {
  return (
    <div className="min-h-screen bg-bg-surface flex items-center justify-center p-4 font-sans text-text-primary transition-colors duration-150">
      <div className="max-w-md w-full bg-bg-surface rounded-xl border border-border-default p-8 text-center space-y-6 relative overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        <div className="w-14 h-14 bg-bg-surface-raised text-text-primary border border-border-default rounded-xl flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            {isExisting ? 'Review Already Submitted' : 'Thank You!'}
          </h1>
          <p className="text-text-secondary text-sm leading-relaxed">
            {isExisting ? (
              <>
                You have already submitted a review for{' '}
                <span className="font-semibold text-text-primary">{freelancerName}</span>.
                Each account can review a creator once.
              </>
            ) : (
              <>
                Your review for{' '}
                <span className="font-semibold text-text-primary">{freelancerName}</span> has been
                submitted successfully.
              </>
            )}
          </p>
        </div>

        <div className="bg-bg-surface border border-border-default rounded-xl p-5 text-left space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Your Review</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((cup) => (
                <Coffee
                  key={cup}
                  className={`w-4 h-4 ${
                    cup <= rating ? 'text-text-primary' : 'text-text-secondary/35'
                  }`}
                  strokeWidth={cup <= rating ? 2.1 : 1.6}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1">
            {projectName && (
              <div className="text-xs font-bold text-text-secondary">Project: {projectName}</div>
            )}
            <p className="text-text-secondary text-sm italic leading-relaxed">"{feedbackText}"</p>
          </div>
          {clientName && (
            <div className="text-[10px] text-text-secondary text-right font-medium">
              Submitted by {clientName}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-border-default flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-1.5">
            <Logo className="w-5 h-5" />
            <span className="text-xs font-bold text-text-secondary tracking-wider uppercase">
              CrestFlow Portal
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeedbackSuccessCard;
