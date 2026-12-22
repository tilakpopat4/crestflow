import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';

type Status = 'idle' | 'error' | 'valid';

const ICON_SWAP = { type: 'spring', duration: 0.3, bounce: 0 } as const;
const RISE_STAGGER = 14;
const SETTLE_STAGGER = 8;
const STAGGER_CAP = 8;

export interface FloatingLabelProps {
  label: string;
  type?: 'text' | 'email' | 'tel' | 'url';
  name?: string;
  autoComplete?: string;
  value?: string;
  defaultValue?: string;
  required?: boolean;
  dark?: boolean;
  validate?: (value: string) => string | null;
  onValueChange?: (value: string) => void;
  className?: string;
}

/**
 * Staggered letter-ripple floating label input adapted from lab.xevrion.dev/r/floating-label.
 */
export function FloatingLabel({
  label,
  type = 'text',
  name,
  autoComplete,
  value,
  defaultValue,
  required,
  dark = false,
  validate,
  onValueChange,
  className,
}: FloatingLabelProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const reduceMotion = useReducedMotion();
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const [live, setLive] = useState(false);
  const [focused, setFocused] = useState(false);
  const [internalFilled, setInternalFilled] = useState(() => Boolean(value || defaultValue));

  const isControlled = value !== undefined;
  const filled = isControlled ? value.length > 0 : internalFilled;
  const floated = focused || filled;
  const invalid = status === 'error';
  const letters = Array.from(label);

  const check = (val: string) => {
    const error = validate?.(val) ?? null;
    if (error) setMessage(error);
    setStatus(error ? 'error' : 'valid');
    return error;
  };

  const bg = dark ? '#1B1B22' : '#FFFFFF';
  const fg = dark ? '#F7F7F8' : '#111111';
  const muted = dark ? '#A1A1AA' : '#52525B';
  const border = invalid ? fg : focused ? (dark ? '#F7F7F8' : '#111111') : dark ? '#2A2A33' : '#E4E4E7';

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={type}
          required={required}
          autoComplete={autoComplete}
          value={value}
          defaultValue={isControlled ? undefined : defaultValue}
          placeholder=" "
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            const next = e.target.value;
            if (!isControlled) setInternalFilled(next !== '');
            onValueChange?.(next);
            if (!validate) return;
            if (live) check(next);
            else if (status === 'valid' && validate(next)) setStatus('idle');
          }}
          onBlur={(e) => {
            setFocused(false);
            if (!validate) return;
            const next = e.target.value;
            if (next === '' && !live) return;
            if (check(next)) setLive(true);
          }}
          style={{
            backgroundColor: bg,
            color: fg,
            borderColor: border,
            borderRadius: '14px',
          }}
          className="peer h-[50px] w-full border pt-[21px] pr-9 pb-1.5 pl-3.5 text-[16px]/5 sm:text-[14px]/5 outline-none transition-[border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-1 focus-visible:ring-current"
        />
        <label
          htmlFor={id}
          data-floated={floated || undefined}
          style={{
            color: invalid ? fg : focused ? fg : muted,
            transformOrigin: 'left top',
            transform: floated ? 'scale(0.78)' : 'scale(1)',
          }}
          className="group/label pointer-events-none absolute top-[15px] left-3.5 text-[14px]/5 transition-[transform,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[color]"
        >
          <span className="sr-only">{label}</span>
          <span aria-hidden="true">
            {letters.map((letter, i) => (
              <span
                key={i}
                style={{
                  transitionDelay: `${
                    floated
                      ? Math.min(i, STAGGER_CAP) * RISE_STAGGER
                      : Math.min(letters.length - 1 - i, STAGGER_CAP) * SETTLE_STAGGER
                  }ms`,
                  transform: floated ? 'translateY(-11px)' : 'translateY(0px)',
                }}
                className="inline-block whitespace-pre transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
              >
                {letter}
              </span>
            ))}
          </span>
        </label>

        <motion.svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke={fg}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute top-[15px] right-3 size-4.5"
          initial={false}
          animate={
            status === 'valid'
              ? { scale: 1, opacity: 1, filter: 'blur(0px)' }
              : reduceMotion
                ? { scale: 1, opacity: 0, filter: 'blur(0px)' }
                : { scale: 0.25, opacity: 0, filter: 'blur(4px)' }
          }
          transition={ICON_SWAP}
        >
          <path d="m3.5 8.5 3 3 6-7" />
        </motion.svg>
      </div>

      <div
        className={cn(
          'grid transition-[grid-template-rows] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
          invalid ? 'grid-rows-[1fr] duration-200' : 'grid-rows-[0fr] duration-150',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <p
            id={errorId}
            aria-hidden={!invalid}
            style={{ color: fg }}
            className={cn(
              'pt-1.5 pl-2 text-[11.5px] font-medium transition-[opacity,transform] ease-[cubic-bezier(0.23,1,0.32,1)]',
              invalid ? 'translate-y-0 opacity-100 duration-200' : '-translate-y-1 opacity-0 duration-150',
            )}
          >
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}

export default FloatingLabel;
