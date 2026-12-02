import React from 'react';
import { cn } from '@/lib/utils';

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: React.ReactNode;
  comparison?: React.ReactNode;
  sublabel?: string;
  subtext?: React.ReactNode;
  alert?: boolean;
  accentColor?: 'default' | 'gold' | 'mint' | 'amber' | 'rose' | 'indigo' | 'emerald' | 'blue' | 'red';
  useDisplayFont?: boolean;
  icon?: React.ReactNode | React.ElementType;
  action?: React.ReactNode;
}

/**
 * KPI Metric Card styled with raised surface (#212121) and 1px border (#616161).
 */
export function StatCard({
  label,
  value,
  comparison,
  sublabel,
  subtext,
  alert: _alert = false,
  accentColor: _accentColor = 'default',
  useDisplayFont: _useDisplayFont = false,
  icon,
  action,
  className,
  ...props
}: StatCardProps) {
  const renderIcon = () => {
    if (!icon) return null;
    if (React.isValidElement(icon)) return icon;
    if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null)) {
      const IconComp = icon as React.ComponentType<{ size?: number; className?: string }>;
      return <IconComp size={16} />;
    }
    return <>{icon}</>;
  };

  const footerPrimary = comparison ?? subtext;

  return (
    <div
      className={cn(
        'bg-bg-surface-raised border border-border-default rounded-lg p-4 sm:p-5 flex flex-col justify-between transition-colors duration-150 contain-paint',
        className,
      )}
      {...props}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium text-text-secondary uppercase tracking-wider leading-snug">
          {label}
        </div>
        {icon && <div className="text-text-secondary shrink-0">{renderIcon()}</div>}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2 flex-wrap">
        <div
          className="text-2xl font-bold tracking-tight tabular-figures leading-none text-text-primary"
        >
          {value}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {(footerPrimary || sublabel) && (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-text-secondary tabular-figures">
          {footerPrimary ? <span>{footerPrimary}</span> : <span />}
          {sublabel && <span className="truncate">{sublabel}</span>}
        </div>
      )}
    </div>
  );
}

export default StatCard;
