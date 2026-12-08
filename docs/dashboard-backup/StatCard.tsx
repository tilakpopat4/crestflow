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
  alert = false,
  accentColor = 'default',
  useDisplayFont: _useDisplayFont = true,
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
      return <IconComp size={15} />;
    }
    return <>{icon}</>;
  };

  const footerPrimary = comparison ?? subtext;
  const isCritical = alert || accentColor === 'red' || accentColor === 'rose';

  return (
    <div
      className={cn(
        'bg-bg-surface border border-border-default rounded-[12px] p-5 sm:p-6 flex flex-col justify-start transition-colors duration-150 contain-paint',
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2 min-h-[18px]">
        <div className="cf-editorial-label opacity-70 leading-none min-w-0 truncate">
          {label}
        </div>
        {icon && <div className="text-text-secondary opacity-65 shrink-0 flex items-center">{renderIcon()}</div>}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2 flex-wrap">
        <div
          className={cn(
            'font-sans text-[1.75rem] sm:text-[2rem] font-semibold tracking-[-0.025em] tabular-figures leading-none',
            isCritical ? 'text-accent-critical' : 'text-text-primary',
          )}
        >
          {value}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {(footerPrimary || sublabel) && (
        <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-xs text-text-secondary tabular-figures leading-snug">
          {footerPrimary ? <span className="truncate">{footerPrimary}</span> : <span />}
          {sublabel && <span className="truncate">{sublabel}</span>}
        </div>
      )}
    </div>
  );
}

export default StatCard;
