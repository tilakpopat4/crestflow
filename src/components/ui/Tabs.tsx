import React from 'react';
import { cn } from '@/lib/utils';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
}

/**
 * Standard Design System Segmented Tabs.
 * Restrained bg-surface-raised container with bg-surface-raised active state and 120ms transition.
 */
export function Tabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  className,
}: TabsProps<T>) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 p-1 bg-bg-surface rounded-lg select-none",
        className
      )}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer border-0",
              isActive
                ? "bg-pill-active-bg text-pill-active-fg font-semibold"
                : "bg-transparent text-pill-inactive-fg font-medium hover:text-pill-hover-fg hover:bg-pill-hover-bg"
            )}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  "text-xs px-1.5 rounded-full tabular-figures",
                  isActive
                    ? "bg-bg-surface-raised text-text-primary"
                    : "bg-bg-surface-raised text-text-secondary"
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
