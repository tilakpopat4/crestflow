/**
 * Header & Search order, logo visibility, and alignment controls inside the Layout Tuner drawer.
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HeaderActionId, HeaderAlignMode, LayoutTunerConfig } from '../../lib/layoutTuner';

const ACTION_LABELS: Record<HeaderActionId, string> = {
  search: 'Search',
  streak: 'Streak',
  bell: 'Bell',
  issue: 'Issue',
};

const ALIGN_OPTIONS: { id: HeaderAlignMode; label: string }[] = [
  { id: 'right', label: 'All Right' },
  { id: 'between', label: 'Spread' },
  { id: 'left', label: 'All Left' },
];

interface HeaderTunerControlsProps {
  config: LayoutTunerConfig;
  onChange: (next: LayoutTunerConfig) => void;
}

export const HeaderTunerControls: React.FC<HeaderTunerControlsProps> = ({ config, onChange }) => {
  const order = config.headerOrder;

  const moveItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange({ ...config, headerOrder: next });
  };

  return (
    <div className="space-y-2.5 pb-2.5 border-b border-border-default">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-text-secondary">Top-Left Logo</span>
        <button
          type="button"
          aria-pressed={config.headerShowLogo}
          onClick={() => onChange({ ...config, headerShowLogo: !config.headerShowLogo })}
          className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
            config.headerShowLogo
              ? 'bg-pill-active-bg text-pill-active-fg border-border-strong'
              : 'bg-bg-surface text-text-secondary border-border-default hover:text-text-primary'
          }`}
        >
          {config.headerShowLogo ? 'Shown' : 'Hidden'}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-text-secondary">Bar Alignment</span>
        <div className="inline-flex rounded-lg bg-bg-surface p-0.5 border border-border-default">
          {ALIGN_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ ...config, headerAlign: opt.id })}
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium cursor-pointer ${
                config.headerAlign === opt.id
                  ? 'bg-pill-active-bg text-pill-active-fg'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-text-secondary">Element Order (Left → Right)</span>
        <div className="grid grid-cols-4 gap-1">
          {order.map((id, idx) => (
            <div
              key={id}
              className="flex flex-col items-center gap-1 rounded-lg bg-bg-surface border border-border-default p-1"
            >
              <span className="text-[10.5px] font-semibold text-text-primary">{ACTION_LABELS[id]}</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  aria-label={`Move ${ACTION_LABELS[id]} left`}
                  className="p-0.5 rounded text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3 h-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === order.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  aria-label={`Move ${ACTION_LABELS[id]} right`}
                  className="p-0.5 rounded text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
