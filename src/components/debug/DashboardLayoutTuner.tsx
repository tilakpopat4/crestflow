/**
 * Floating visual calibration panel on MASTER allowing manual live tuning of page margins,
 * viewport scale, grid column stretch, bubble padding/radius/G2 curve, and chart dimensions.
 */

import React, { useEffect, useState } from 'react';
import { Check, Copy, PanelLeft, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_LAYOUT_TUNER,
  resetLayoutTunerConfig,
  useLayoutTuner,
  type LayoutTunerConfig,
} from '../../lib/layoutTuner';

type TunerTab = 'page' | 'grid' | 'bubbles' | 'graph';

interface SliderControl {
  key: Exclude<keyof LayoutTunerConfig, 'uiScaleMode'>;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const CONTROL_GROUPS: Record<TunerTab, SliderControl[]> = {
  page: [
    { key: 'uiScale', label: 'Page Scale (Zoom)', min: 0.7, max: 1.2, step: 0.01, unit: 'x' },
    { key: 'containerMaxWidth', label: 'Container Max Width', min: 960, max: 1840, step: 10, unit: 'px' },
    { key: 'sidePadding', label: 'Left / Right Margin', min: 0, max: 120, step: 2, unit: 'px' },
    { key: 'headerTopPad', label: 'Header Top Margin', min: 4, max: 48, step: 2, unit: 'px' },
    { key: 'headerBottomPad', label: 'Header Bottom Gap', min: 0, max: 40, step: 2, unit: 'px' },
    { key: 'dashTopPad', label: 'Dashboard Top Gap', min: 0, max: 40, step: 2, unit: 'px' },
  ],
  grid: [
    { key: 'kpiColSpan', label: 'Row 1 Split (KPI / Graph)', min: 4, max: 8, step: 0.5, unit: '/12' },
    { key: 'invoicesColSpan', label: 'Row 2 Split (Invoices / Notes)', min: 4, max: 8, step: 0.5, unit: '/12' },
    { key: 'gridGap', label: 'Horizontal & Grid Gap', min: 8, max: 40, step: 2, unit: 'px' },
    { key: 'rowGap', label: 'Vertical Row Spacing', min: 8, max: 44, step: 2, unit: 'px' },
  ],
  bubbles: [
    { key: 'kpiMinHeight', label: 'KPI Bubble Min Height', min: 92, max: 240, step: 4, unit: 'px' },
    { key: 'kpiPadding', label: 'KPI Inner Padding', min: 10, max: 36, step: 2, unit: 'px' },
    { key: 'bubblePadding', label: 'Card Inner Padding', min: 10, max: 40, step: 2, unit: 'px' },
    { key: 'bubbleRadius', label: 'Corner Radius', min: 8, max: 44, step: 2, unit: 'px' },
    { key: 'g2Shape', label: 'G2 Curve Factor', min: 1.0, max: 2.0, step: 0.05, unit: '' },
  ],
  graph: [
    { key: 'chartHeight', label: 'Revenue Graph Height', min: 120, max: 320, step: 5, unit: 'px' },
    { key: 'barWidth', label: 'Graph Bar Width', min: 14, max: 64, step: 2, unit: 'px' },
    { key: 'lowerPanelHeight', label: 'Invoices & Notes Height', min: 160, max: 420, step: 10, unit: 'px' },
  ],
};

const TABS: { id: TunerTab; label: string }[] = [
  { id: 'page', label: 'Page' },
  { id: 'grid', label: 'Grid' },
  { id: 'bubbles', label: 'Bubbles' },
  { id: 'graph', label: 'Graph' },
];

/**
 * Floating calibration drawer for tuning margins, container width, bubble stretch, and graph dimensions.
 */
export const DashboardLayoutTuner: React.FC = () => {
  const [config, setConfig] = useLayoutTuner();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TunerTab>('page');
  const [dockSide, setDockSide] = useState<'left' | 'right'>('left');
  const [copied, setCopied] = useState(false);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    sync();
    window.addEventListener('resize', sync, { passive: true });
    return () => window.removeEventListener('resize', sync);
  }, []);

  const handleFieldChange = (key: SliderControl['key'], raw: number) => {
    if (!Number.isFinite(raw)) return;
    const next: LayoutTunerConfig = { ...config, [key]: raw };
    if (key === 'uiScale') next.uiScaleMode = 'manual';
    setConfig(next);
  };

  const handleCopy = async () => {
    const payload = JSON.stringify({ viewport: `${viewport.w}x${viewport.h}`, ...config }, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const posClass = dockSide === 'left' ? 'left-4 items-start' : 'right-4 items-end';

  return (
    <div className={`fixed bottom-4 z-50 hidden md:flex flex-col gap-2 font-sans ${posClass}`}>
      {isOpen && (
        <aside
          aria-label="Manual layout calibration controller"
          className="w-[21.5rem] max-h-[72dvh] flex flex-col rounded-2xl bg-bg-app border border-border-default shadow-[0_20px_50px_-12px_rgba(17,17,17,0.22)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-bg-surface border-b border-border-default">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-text-primary">Manual Layout Controller</h3>
              <p className="text-[11px] text-text-secondary">
                {viewport.w}×{viewport.h} · Scale {config.uiScaleMode === 'auto' ? 'Auto' : `${config.uiScale}x`}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setDockSide((s) => (s === 'left' ? 'right' : 'left'))}
                title="Switch dock side"
                className="p-1.5 rounded-lg text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary cursor-pointer"
              >
                <PanelLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close layout controller"
                className="p-1.5 rounded-lg text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1.5 bg-bg-surface border-b border-border-default">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-pill-active-bg text-pill-active-fg'
                    : 'text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {activeTab === 'page' && (
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-border-default">
                <span className="text-[11px] font-medium text-text-secondary">Scale Mode</span>
                <div className="inline-flex rounded-lg bg-bg-surface p-0.5 border border-border-default">
                  {(['auto', 'manual'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setConfig({ ...config, uiScaleMode: mode })}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                        config.uiScaleMode === mode
                          ? 'bg-pill-active-bg text-pill-active-fg'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {CONTROL_GROUPS[activeTab].map((ctrl) => {
              const val = Number(config[ctrl.key]);
              return (
                <label key={ctrl.key} className="block space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-text-primary">{ctrl.label}</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={val}
                        onChange={(e) => handleFieldChange(ctrl.key, parseFloat(e.target.value))}
                        className="w-16 rounded-md bg-input-bg border border-border-default px-1.5 py-0.5 text-right text-[11px] font-mono text-text-primary"
                      />
                      {ctrl.unit && <span className="text-[10px] text-text-secondary w-6">{ctrl.unit}</span>}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={val}
                    onChange={(e) => handleFieldChange(ctrl.key, parseFloat(e.target.value))}
                    className="w-full accent-text-primary cursor-pointer h-1.5"
                  />
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-bg-surface border-t border-border-default">
            <button
              type="button"
              onClick={() => setConfig({ ...resetLayoutTunerConfig() })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset ({DEFAULT_LAYOUT_TUNER.containerMaxWidth}px)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copied ? 'Copied Config' : 'Copy Config'}</span>
            </button>
          </div>
        </aside>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover shadow-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isOpen ? 'Hide Tuner' : 'Layout Tuner'}</span>
      </button>
    </div>
  );
};

export default DashboardLayoutTuner;
