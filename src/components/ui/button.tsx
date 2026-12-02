import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Enterprise Design System Button (8-color dark palette, zero shadows/opacity).
 */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg disabled:border-border-default disabled:pointer-events-none disabled:cursor-not-allowed select-none cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg font-semibold border border-transparent',
        critical:
          'bg-btn-critical-bg text-btn-critical-fg font-bold text-[15px] border border-transparent hover:outline-2 hover:outline-offset-2 hover:outline-focus-ring active:outline-2 active:outline-offset-2 active:outline-focus-ring',
        secondary:
          'bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border',
        blue:
          'bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border',
        outline:
          'bg-btn-secondary-bg hover:bg-btn-secondary-hover text-btn-secondary-fg border border-btn-secondary-border',
        ghost:
          'bg-transparent text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg border border-transparent',
        destructive:
          'bg-btn-critical-bg text-btn-critical-fg font-bold text-[15px] border border-transparent hover:outline-2 hover:outline-offset-2 hover:outline-focus-ring',
        icon:
          'p-2 text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg rounded-lg border border-transparent shrink-0',
        default: 'bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg font-semibold border border-transparent',
      },
      size: {
        default: 'min-h-[44px] sm:min-h-[40px] h-10 px-4 py-2',
        sm: 'min-h-[40px] h-10 px-3 py-1.5 text-xs',
        lg: 'min-h-[44px] h-11 px-5 py-2.5 text-base',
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
