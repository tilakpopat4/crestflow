/**
 * Floating visual calibration controller on MASTER for live tuning of page margins,
 * viewport scale, grid stretch, bubble geometry, Allo roundness, and graph toggles.
 */

import React, { useEffect, useState } from 'react';
import { Check, Copy, PanelLeft, Play, RotateCcw, SlidersHorizontal, Undo2, X } from 'lucide-react';
import {
  DEFAULT_LAYOUT_TUNER,
  resetLayoutTunerConfig,
  useLayoutTuner,
  type LayoutTunerConfig,
} from '../../lib/layoutTuner';
import {
  CONTROL_GROUPS,
  TUNER_TABS,
  type NumericTunerKey,
  type TunerTab,
} from './layoutTunerControls';
import { HeaderTunerControls } from './HeaderTunerControls';

interface DashboardLayoutTunerProps {
  onStartOnboardingTest?: () => void;
  defaultOpen?: boolean;
  defaultTab?: TunerTab;
  anchorTop?: boolean;
}

/**
 * Collapsible calibration drawer with per-tab reset, full default reset, and clipboard JSON export.
 */
export const DashboardLayoutTuner: React.FC<DashboardLayoutTunerProps> = ({
  onStartOnboardingTest,
  defaultOpen = false,
  defaultTab = 'page',
  anchorTop = false,
}) => {
  const [config, setConfig] = useLayoutTuner();
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen));

  useEffect(() => {
    if (defaultOpen) setIsOpen(true);
  }, [defaultOpen]);
  const [activeTab, setActiveTab] = useState<TunerTab>(defaultTab);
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

  const handleFieldChange = (key: NumericTunerKey, raw: number) => {
    if (!Number.isFinite(raw)) return;
    const next: LayoutTunerConfig = { ...config, [key]: raw };
    if (key === 'uiScale') next.uiScaleMode = 'manual';
    setConfig(next);
  };

  const handleResetTab = () => {
    const next = { ...config };
    for (const ctrl of CONTROL_GROUPS[activeTab]) {
      (next[ctrl.key] as number) = DEFAULT_LAYOUT_TUNER[ctrl.key];
    }
    if (activeTab === 'page') next.uiScaleMode = DEFAULT_LAYOUT_TUNER.uiScaleMode;
    if (activeTab === 'header') {
      next.headerShowLogo = DEFAULT_LAYOUT_TUNER.headerShowLogo;
      next.headerAlign = DEFAULT_LAYOUT_TUNER.headerAlign;
      next.headerOrder = [...DEFAULT_LAYOUT_TUNER.headerOrder];
    }
    if (activeTab === 'graph') {
      next.showGridLines = DEFAULT_LAYOUT_TUNER.showGridLines;
      next.showAvgLine = DEFAULT_LAYOUT_TUNER.showAvgLine;
    }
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
  const verticalClass = anchorTop ? 'top-16' : 'bottom-4';

  return (
    <div className={`fixed ${verticalClass} z-50 hidden sm:flex flex-col gap-2 cf-dash-allo-inside ${posClass}`}>
      {isOpen && (
        <aside
          aria-label="Manual layout calibration controller"
          className="w-[22rem] max-h-[74dvh] flex flex-col rounded-2xl bg-bg-app border border-border-default shadow-[0_20px_50px_-12px_rgba(17,17,17,0.22)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-bg-surface border-b border-border-default">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-text-primary">Manual Layout Controller</h3>
              <p className="text-[11px] text-text-secondary tabular-nums">
                {viewport.w}×{viewport.h} · {config.uiScaleMode === 'auto' ? 'Auto Fit' : `${config.uiScale}x`}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetTab}
                title={`Reset ${activeTab} controls`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium text-text-secondary hover:bg-pill-hover-bg hover:text-text-primary cursor-pointer"
              >
                <Undo2 className="w-3 h-3" aria-hidden="true" />
                <span>Reset Tab</span>
              </button>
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

          <div className="grid grid-cols-6 gap-1 p-1.5 bg-bg-surface border-b border-border-default">
            {TUNER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-1 rounded-lg text-[10.5px] font-medium transition-colors cursor-pointer ${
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
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-default">
                <span className="text-[11px] font-medium text-text-secondary">Viewport Fit Mode</span>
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

            {activeTab === 'header' && <HeaderTunerControls config={config} onChange={setConfig} />}

            {activeTab === 'graph' && (
              <div className="grid grid-cols-2 gap-2 pb-2 border-b border-border-default">
                {([
                  { key: 'showAvgLine', label: 'Avg Line' },
                  { key: 'showGridLines', label: 'Gridlines' },
                ] as const).map((toggle) => (
                  <button
                    key={toggle.key}
                    type="button"
                    aria-pressed={config[toggle.key]}
                    onClick={() => setConfig({ ...config, [toggle.key]: !config[toggle.key] })}
                    className={`py-1 px-2 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      config[toggle.key]
                        ? 'bg-pill-active-bg text-pill-active-fg border-border-strong'
                        : 'bg-bg-surface text-text-secondary border-border-default hover:text-text-primary'
                    }`}
                  >
                    {toggle.label}: {config[toggle.key] ? 'On' : 'Off'}
                  </button>
                ))}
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
                        className="w-16 rounded-md bg-input-bg border border-border-default px-1.5 py-0.5 text-right text-[11px] tabular-nums text-text-primary"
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
              <span>Reset All</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copied ? 'Copied!' : 'Copy Config'}</span>
            </button>
          </div>
        </aside>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap bg-btn-primary-bg text-btn-primary-fg hover:bg-btn-primary-hover shadow-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isOpen ? 'Hide Tuner' : 'Layout Tuner'}</span>
        </button>
        {onStartOnboardingTest && (
          <button
            type="button"
            onClick={onStartOnboardingTest}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap bg-bg-surface text-text-primary border border-border-default hover:bg-pill-hover-bg shadow-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-focus-ring"
          >
            <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Test Onboarding</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default DashboardLayoutTuner;
