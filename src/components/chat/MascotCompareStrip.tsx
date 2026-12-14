/**
 * Shared mascot renderer and side-by-side comparison bar inside CrestFlow Guide
 * to switch between the Manim VP9 mascot and GSAP SVG vector mascot.
 */

import React from 'react';
import { CrestGuideManimMascot } from './CrestGuideManimMascot';
import { CrestGuideGsapMascot } from './CrestGuideGsapMascot';

export type MascotEngine = 'manim' | 'gsap';

interface MascotBadgeProps {
  engine: MascotEngine;
  className?: string;
}

/**
 * Renders either the Manim WebM or GSAP vector waving mascot consistently.
 */
export const MascotBadge: React.FC<MascotBadgeProps> = ({ engine, className = 'w-9 h-9' }) =>
  engine === 'manim' ? (
    <CrestGuideManimMascot className={className} alt="" />
  ) : (
    <CrestGuideGsapMascot className={className} ariaLabel="" />
  );

interface MascotCompareStripProps {
  value: MascotEngine;
  onChange: (engine: MascotEngine) => void;
}

const OPTIONS: { id: MascotEngine; title: string; subtitle: string }[] = [
  { id: 'manim', title: 'Manim', subtitle: 'Python VP9' },
  { id: 'gsap', title: 'GSAP', subtitle: 'SVG Rig' },
];

/**
 * Renders interactive side-by-side Manim vs GSAP mascot cards in the guide drawer.
 */
export const MascotCompareStrip: React.FC<MascotCompareStripProps> = ({ value, onChange }) => (
  <div className="grid grid-cols-2 gap-2 px-3 py-2 bg-bg-surface border-b border-border-default/60">
    {OPTIONS.map((opt) => {
      const isSelected = value === opt.id;
      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          aria-pressed={isSelected}
          className={`flex items-center gap-2 rounded-lg p-1.5 text-left border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring ${
            isSelected
              ? 'bg-bg-app border-border-strong'
              : 'bg-bg-app border-border-default hover:border-border-strong'
          }`}
        >
          <div className="w-11 h-11 rounded-md bg-bg-surface border border-border-default flex items-center justify-center shrink-0 overflow-hidden">
            <MascotBadge engine={opt.id} className="w-11 h-11" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-text-primary leading-tight">{opt.title}</span>
            <span className="block text-[11px] text-text-secondary truncate">{opt.subtitle}</span>
            {isSelected && (
              <span className="mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold bg-btn-primary-bg text-btn-primary-fg">
                Badge Live
              </span>
            )}
          </div>
        </button>
      );
    })}
  </div>
);
