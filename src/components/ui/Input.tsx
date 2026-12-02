import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

/**
 * Standard Design System Input.
 * Uses inset surface (#121212), border (#616161), and 150ms transitions.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", error, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "w-full h-10 rounded-lg bg-input-bg border border-input-border px-3 text-sm text-input-fg placeholder:text-input-placeholder transition-colors duration-150 focus:border-input-border-focus disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg disabled:cursor-not-allowed",
          error && "border-input-border-error focus:border-input-border-error",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export default Input;
