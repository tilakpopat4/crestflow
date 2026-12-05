import React from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  breadcrumbs?: React.ReactNode;
  className?: string;
}

/**
 * Standard Design System PageHeader.
 * Enforces uniform text-2xl font-semibold title and text-xs text-text-secondary subtitle.
 */
export function PageHeader({
  title,
  description,
  action,
  breadcrumbs,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2",
        className
      )}
    >
      <div className="space-y-1.5 min-w-0">
        {breadcrumbs && (
          <div className="cf-editorial-label flex items-center gap-1.5 mb-1">
            {breadcrumbs}
          </div>
        )}
        {description && !breadcrumbs && (
          <span className="cf-editorial-label opacity-65 block">
            {description}
          </span>
        )}
        <h1 className="font-sans text-[1.75rem] sm:text-[2.125rem] font-semibold text-text-primary leading-[1.1] tracking-[-0.03em] truncate">
          {title}
        </h1>
        {description && breadcrumbs && (
          <p className="text-sm text-text-secondary max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex items-center gap-2.5 shrink-0">{action}</div>}
    </div>
  );
}

export default PageHeader;
