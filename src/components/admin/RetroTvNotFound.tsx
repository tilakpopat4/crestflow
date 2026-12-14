import React from 'react';
import { ArrowLeft } from 'lucide-react';
import './retroTvNotFound.css';

export interface RetroTvNotFoundProps {
  /** Short text shown inside the vintage CRT screen (default: "NOT FOUND"). */
  screenText?: string;
  /** Optional heading displayed cleanly beneath the animated TV. */
  title?: string;
  /** Optional explanatory copy displayed beneath the heading. */
  description?: string;
  /** Optional primary button/link label. */
  actionLabel?: string;
  /** Primary button click handler. */
  onAction?: () => void;
  /** Primary link href when using an anchor instead of a click callback. */
  actionHref?: string;
  /** Optional secondary action element rendered beside the primary action. */
  secondaryAction?: React.ReactNode;
}

/**
 * Animated vintage CRT television 404 display (Praashoo7 Uiverse.io design)
 * adapted for CrestFlow light/dark themes with optional accessible action controls.
 */
export const RetroTvNotFound: React.FC<RetroTvNotFoundProps> = ({
  screenText = 'NOT FOUND',
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  secondaryAction,
}) => {
  const hasFooter = Boolean(title || description || actionLabel || secondaryAction);

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-2xl mx-auto text-center">
      <div className="cf-tv404-wrapper" aria-hidden="true">
        <div className="cf-tv404-main">
          <div className="cf-tv404-antenna">
            <div className="cf-tv404-antenna-shadow" />
            <div className="cf-tv404-a1" />
            <div className="cf-tv404-a1d" />
            <div className="cf-tv404-a2" />
            <div className="cf-tv404-a2d" />
          </div>

          <div className="cf-tv404-tv">
            <div className="cruve">
              <svg
                className="cf-tv404-curve-svg"
                viewBox="0 0 189.929 189.929"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M70.343,70.343c-30.554,30.553-44.806,72.7-39.102,115.635l-29.738,3.951C-5.442,137.659,11.917,86.34,49.129,49.13C86.34,11.918,137.664-5.445,189.928,1.502l-3.95,29.738C143.041,25.54,100.895,39.789,70.343,70.343z"
                />
              </svg>
            </div>

            <div className="cf-tv404-display-div">
              <div className="cf-tv404-screen-out">
                <div className="cf-tv404-screen-out1">
                  <div className="cf-tv404-screen">
                    <span className="cf-tv404-notfound-text">{screenText}</span>
                  </div>
                  <div className="cf-tv404-screen-m">
                    <span className="cf-tv404-notfound-text">{screenText}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="cf-tv404-lines">
              <div className="cf-tv404-line1" />
              <div className="cf-tv404-line2" />
              <div className="cf-tv404-line3" />
            </div>

            <div className="cf-tv404-buttons-div">
              <div className="cf-tv404-b1">
                <div />
              </div>
              <div className="cf-tv404-b2" />
              <div className="cf-tv404-speakers">
                <div className="cf-tv404-g1">
                  <div className="cf-tv404-g11" />
                  <div className="cf-tv404-g12" />
                  <div className="cf-tv404-g13" />
                </div>
                <div className="cf-tv404-g" />
                <div className="cf-tv404-g" />
              </div>
            </div>
          </div>

          <div className="cf-tv404-bottom">
            <div className="cf-tv404-base1" />
            <div className="cf-tv404-base2" />
            <div className="cf-tv404-base3" />
          </div>
        </div>

        <div className="cf-tv404-text-404">
          <div className="cf-tv404-text-4041">4</div>
          <div className="cf-tv404-text-4042">0</div>
          <div className="cf-tv404-text-4043">4</div>
        </div>
      </div>

      {hasFooter && (
        <div className="relative z-10 -mt-2 max-w-md px-4 space-y-3">
          {title && (
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-text-primary">
              {title}
            </h1>
          )}
          {description && (
            <p className="text-sm text-text-secondary leading-relaxed">
              {description}
            </p>
          )}
          {(actionLabel || secondaryAction) && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {actionLabel && onAction && (
                <button
                  type="button"
                  onClick={onAction}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-sm font-semibold transition-colors cursor-pointer border-0"
                >
                  <ArrowLeft size={16} strokeWidth={1.75} />
                  <span>{actionLabel}</span>
                </button>
              )}
              {actionLabel && !onAction && actionHref && (
                <a
                  href={actionHref}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-sm font-semibold transition-colors cursor-pointer no-underline"
                >
                  <ArrowLeft size={16} strokeWidth={1.75} />
                  <span>{actionLabel}</span>
                </a>
              )}
              {secondaryAction}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RetroTvNotFound;
