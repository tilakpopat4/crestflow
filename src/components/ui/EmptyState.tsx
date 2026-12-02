import React from 'react';
import { cn } from '@/lib/utils';
import Button from './button';

export interface EmptyStateProps {
  icon?: React.ReactNode | React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Standard EmptyState styled with raised surface and 1px border.
 */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  const renderIcon = () => {
    if (!icon) return null;
    if (React.isValidElement(icon)) return icon;
    if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null)) {
      const IconComp = icon as React.ComponentType<{ size?: number; className?: string }>;
      return <IconComp size={24} />;
    }
    return <>{icon}</>;
  };

  return (
    <div
      className={cn(
        'bg-bg-surface-raised border border-border-default rounded-lg p-8 sm:p-12 text-center flex flex-col items-center justify-center max-w-lg mx-auto my-6 space-y-3',
        className,
      )}
    >
      {icon && (
        <div className="w-12 h-12 rounded-lg bg-bg-surface border border-border-default flex items-center justify-center text-text-primary mb-1">
          {renderIcon()}
        </div>
      )}
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-text-primary tracking-tight">{title}</h4>
        <p className="text-xs text-text-secondary max-w-sm leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <div className="pt-2">
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export default EmptyState;
