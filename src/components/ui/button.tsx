import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Enterprise Design System Button (8-color dark palette, zero shadows/opacity).
 */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg disabled:pointer-events-none disabled:cursor-not-allowed select-none cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg font-medium border border-transparent',
        critical:
          'bg-btn-critical-bg text-btn-critical-fg font-semibold text-sm border border-transparent hover:opacity-90',
        secondary:
          'bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border',
        blue:
          'bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border',
        outline:
          'bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border',
        ghost:
          'bg-transparent border-0 text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg',
        destructive:
          'bg-btn-critical-bg text-btn-critical-fg font-semibold text-xs border border-transparent hover:opacity-90',
        icon:
          'p-2 border-0 bg-transparent text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg rounded-[8px] shrink-0',
        default: 'bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg font-medium border border-transparent',
      },
      size: {
        default: 'min-h-[44px] sm:min-h-[40px] h-10 px-4 py-2',
        sm: 'min-h-[38px] h-9 px-3.5 py-2 text-xs',
        lg: 'min-h-[44px] h-11 px-5 py-2.5 text-sm',
        icon: 'h-10 w-10 p-2',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
export default Button;
