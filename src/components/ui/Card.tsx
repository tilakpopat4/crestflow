import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Standard Design System Card container.
 * Uses raised surface (#212121) with crisp 1px border (#616161), zero shadows.
 */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "bg-bg-surface border border-border-default rounded-[12px] p-5 sm:p-6 transition-colors duration-150",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn("flex items-center justify-between gap-3 pb-3 border-b border-border-default mb-4", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("font-sans text-base sm:text-lg font-semibold text-text-primary tracking-[-0.02em]", className)}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-xs text-text-secondary mt-0.5", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export default Card;
