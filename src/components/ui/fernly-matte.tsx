import React from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Transition,
} from 'motion/react';
import { cn } from '@/lib/utils';

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SPRING_SNAPPY: Transition = { type: 'spring', stiffness: 420, damping: 32, mass: 0.7 };

export interface FernlyMatteCardProps {
  children: React.ReactNode;
  className?: string;
  tone?: 'white' | 'soft' | 'ink' | 'dark';
  interactive?: boolean;
  as?: 'div' | 'section' | 'article';
}

/**
 * Borderless matte card matching CrestFlow landing palette (white, soft gray, matte black)
 * paired with Fernly's tactile shadow elevation and hover lift.
 */
export const FernlyMatteCard: React.FC<FernlyMatteCardProps> = ({
  children,
  className,
  tone = 'white',
  interactive = false,
  as = 'div',
}) => {
  const reduced = useReducedMotion();
  const Comp =
    as === 'section' ? motion.section : as === 'article' ? motion.article : motion.div;

  return (
    <Comp
      whileHover={
        interactive && !reduced
          ? { y: -4, transition: { duration: 0.24, ease: EASE_OUT } }
          : undefined
      }
      className={cn(
        'relative rounded-[20px] border-0 transition-shadow duration-200',
        tone === 'white' && 'bg-[#FFFFFF] text-[#111111] cf-light-shadow-card',
        tone === 'soft' && 'bg-[#F3F4F6] text-[#111111] cf-light-shadow-soft',
        tone === 'ink' && 'bg-[#111111] text-[#FFFFFF] cf-light-shadow-ink',
        tone === 'dark' && 'bg-[#141419] text-[#FFFFFF] cf-dark-shadow-card',
        className,
      )}
    >
      {children}
    </Comp>
  );
};

export interface FernlyMagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'subtle';
  dark?: boolean;
  children: React.ReactNode;
}

/**
 * Tactile Fernly-style magnetic button strictly in black & gray matte tones,
 * zero borders, and crisp spring pointer pull.
 */
export const FernlyMagneticButton: React.FC<FernlyMagneticButtonProps> = ({
  variant = 'primary',
  dark = false,
  className,
  children,
  disabled,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 280, damping: 24, mass: 0.55 });
  const y = useSpring(my, { stiffness: 280, damping: 24, mass: 0.55 });

  return (
    <motion.button
      style={reduced || disabled ? undefined : { x, y }}
      disabled={disabled}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        if (reduced || disabled || e.pointerType !== 'mouse') return;
        const rect = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - rect.left - rect.width / 2) * 0.18);
        my.set((e.clientY - rect.top - rect.height / 2) * 0.22);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        mx.set(0);
        my.set(0);
      }}
      whileTap={reduced || disabled ? undefined : { scale: 0.985 }}
      className={cn(
        'inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2.5 rounded-full border-0 px-5 py-2.5 text-sm font-medium select-none cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        dark ? 'focus-visible:outline-[#F7F7F8]' : 'focus-visible:outline-[#111111]',
        !dark && variant === 'primary' &&
          'bg-[#111111] text-[#FFFFFF] cf-light-btn-primary hover:bg-[#27272A]',
        !dark && variant === 'secondary' &&
          'bg-[#F3F4F6] text-[#111111] cf-light-shadow-control hover:bg-[#E4E4E7]',
        !dark && variant === 'subtle' &&
          'bg-[#FFFFFF] text-[#52525B] cf-light-shadow-control hover:bg-[#F3F4F6] hover:text-[#111111]',
        dark && variant === 'primary' &&
          'bg-[#FFFFFF] text-[#09090B] cf-dark-btn-primary hover:bg-[#F4F4F5]',
        dark && variant === 'secondary' &&
          'bg-[#1E1E27] text-[#FFFFFF] cf-dark-shadow-control hover:bg-[#272733]',
        dark && variant === 'subtle' &&
          'bg-[#141419] text-[#C4C4CE] cf-dark-shadow-control hover:bg-[#1E1E27] hover:text-[#FFFFFF]',
        className,
      )}
      {...(rest as any)}
    >
      {children}
    </motion.button>
  );
};

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

export interface FernlySegmentedToggleProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  dark?: boolean;
  className?: string;
}

/**
 * Recessed pill switcher with matte sliding active pill matching Fernly Seg.
 */
export function FernlySegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  dark = false,
  className,
}: FernlySegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex items-center gap-0.5 rounded-full border-0 p-1 transition-colors duration-200',
        dark ? 'bg-[#1B1B23] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.06)]' : 'bg-[#F3F4F6]',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative z-10 min-h-[32px] whitespace-nowrap shrink-0 rounded-full border-0 bg-transparent px-3 sm:px-3.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1',
              dark ? 'focus-visible:outline-[#FFFFFF]' : 'focus-visible:outline-[#111111]',
              active
                ? dark
                  ? 'font-semibold text-[#09090B]'
                  : 'text-[#FFFFFF]'
                : dark
                ? 'text-[#B4B4BE] hover:text-[#FFFFFF]'
                : 'text-[#71717A] hover:text-[#111111]',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className={cn(
                  'absolute inset-0 -z-10 rounded-full',
                  dark ? 'bg-[#FFFFFF] cf-dark-shadow-control' : 'bg-[#111111] cf-light-shadow-control',
                )}
              />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
