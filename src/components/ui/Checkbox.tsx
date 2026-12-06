import React, { forwardRef, useEffect, useRef } from 'react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  indeterminate?: boolean;
}

/**
 * Custom accessible checkbox adhering to CrestFlow's restrained design language (GEMINI.md).
 * Uses CSS Grid stacking to render an accessible custom SVG checkmark and indeterminate state.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className = '', checked, indeterminate = false, onChange, id, title, disabled, ...props }, forwardedRef) => {
    const internalRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      const el = internalRef.current;
      if (el) {
        el.indeterminate = Boolean(indeterminate);
      }
    }, [indeterminate]);

    const setRef = (el: HTMLInputElement | null) => {
      internalRef.current = el;
      if (typeof forwardedRef === 'function') {
        forwardedRef(el);
      } else if (forwardedRef) {
        (forwardedRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
      }
    };

    const isMarkVisible = Boolean(checked || indeterminate);

    return (
      <span className="inline-flex h-5 shrink-0 items-center">
        <span className="group/box grid size-4 shrink-0 grid-cols-1">
          <input
            ref={setRef}
            type="checkbox"
            id={id}
            checked={checked}
            onChange={onChange}
            disabled={disabled}
            title={title}
            className={`col-start-1 row-start-1 size-4 cursor-pointer appearance-none rounded border border-input-border bg-input-bg checked:border-border-strong checked:bg-text-primary indeterminate:border-border-strong indeterminate:bg-text-primary hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:bg-btn-disabled-bg disabled:border-border-default transition-colors duration-150 ${className}`}
            {...props}
          />
          <svg
            className={`pointer-events-none col-start-1 row-start-1 size-3.5 self-center justify-self-center stroke-text-on-accent ${
              isMarkVisible ? 'block' : 'hidden group-has-checked/box:block group-has-indeterminate/box:block'
            }`}
            viewBox="0 0 14 14"
            fill="none"
            aria-hidden="true"
          >
            {indeterminate ? (
              <line x1="3" y1="7" x2="11" y2="7" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M3 8L6 11L11 3.5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        </span>
      </span>
    );
  }
);

Checkbox.displayName = 'Checkbox';
export default Checkbox;

