/**
 * Live layout calibration state & CSS custom property manager on MASTER.
 * Defaults match the calibrated 1707x934 workspace orientation and scale proportionally across browsers.
 */

import { useEffect, useState } from 'react';
import { applyViewportScale, computeViewportScale } from './viewportScale';

export interface LayoutTunerConfig {
  uiScaleMode: 'auto' | 'manual';
  uiScale: number;
  containerMaxWidth: number;
  sidePadding: number;
  headerTopPad: number;
  headerBottomPad: number;
  dashTopPad: number;
  gridGap: number;
  rowGap: number;
  kpiColSpan: number;
  invoicesColSpan: number;
  bubblePadding: number;
  kpiPadding: number;
  kpiMinHeight: number;
  bubbleRadius: number;
  g2Shape: number;
  shadowStrength: number;
  alloHeadingRond: number;
  alloBodyRond: number;
  chartHeight: number;
  barWidth: number;
  barCapRadius: number;
  showGridLines: boolean;
  showAvgLine: boolean;
  lowerPanelHeight: number;
}

export const DEFAULT_LAYOUT_TUNER: LayoutTunerConfig = {
  uiScaleMode: 'auto',
  uiScale: 1.2,
  containerMaxWidth: 1230,
  sidePadding: 12,
  headerTopPad: 30,
  headerBottomPad: 20,
  dashTopPad: 24,
  gridGap: 32,
  rowGap: 18,
  kpiColSpan: 5.5,
  invoicesColSpan: 5.5,
  bubblePadding: 26,
  kpiPadding: 26,
  kpiMinHeight: 160,
  bubbleRadius: 44,
  g2Shape: 2,
  shadowStrength: 1,
  alloHeadingRond: 90,
  alloBodyRond: 88,
  chartHeight: 205,
  barWidth: 48,
  barCapRadius: 8,
  showGridLines: false,
  showAvgLine: true,
  lowerPanelHeight: 230,
};

const STORAGE_KEY = 'crestflow_layout_tuner_v4';
const TUNER_EVENT = 'crestflow:layout-tuner';

export function loadLayoutTunerConfig(): LayoutTunerConfig {
  if (typeof window === 'undefined') return DEFAULT_LAYOUT_TUNER;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT_TUNER;
    return { ...DEFAULT_LAYOUT_TUNER, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_LAYOUT_TUNER;
  }
}

export function saveLayoutTunerConfig(config: LayoutTunerConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
  applyLayoutTunerConfig(config);
  window.dispatchEvent(new CustomEvent(TUNER_EVENT, { detail: config }));
}

export function resetLayoutTunerConfig(): LayoutTunerConfig {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  applyLayoutTunerConfig(DEFAULT_LAYOUT_TUNER);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TUNER_EVENT, { detail: DEFAULT_LAYOUT_TUNER }));
  }
  return DEFAULT_LAYOUT_TUNER;
}

/**
 * Computes effective geometry scale (1.0 at 1707x934) for pixel-calibrated props like chartHeight.
 */
export function resolveEffectiveGeoScale(config: LayoutTunerConfig, width: number, height: number): number {
  if (config.uiScaleMode === 'manual') {
    return Math.max(0.6, Math.min(1.25, config.uiScale / 1.2));
  }
  return computeViewportScale(width, height).geoScale;
}

/**
 * Applies tuner CSS custom properties and root font scaling across header, workspace, and chart.
 */
export function applyLayoutTunerConfig(config: LayoutTunerConfig): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const root = document.documentElement;

  if (config.uiScaleMode === 'manual') {
    const clamped = Math.max(0.7, Math.min(1.45, config.uiScale));
    const px = Number((16 * clamped).toFixed(2));
    const geo = Number((clamped / 1.2).toFixed(4));
    root.dataset.cfManualScale = 'true';
    root.style.fontSize = `${px}px`;
    root.style.setProperty('--cf-ui-scale', String(clamped));
    root.style.setProperty('--cf-geo-scale', String(geo));
  } else {
    delete root.dataset.cfManualScale;
    applyViewportScale(window.innerWidth, window.innerHeight);
  }

  const vars: Record<string, string> = {
    '--cf-tune-max-w': `${config.containerMaxWidth}px`,
    '--cf-tune-side-px': `${config.sidePadding}px`,
    '--cf-tune-header-pt': `${config.headerTopPad}px`,
    '--cf-tune-header-pb': `${config.headerBottomPad}px`,
    '--cf-tune-dash-pt': `${config.dashTopPad}px`,
    '--cf-tune-grid-gap': `${config.gridGap}px`,
    '--cf-tune-row-gap': `${config.rowGap}px`,
    '--cf-tune-kpi-fr': `${config.kpiColSpan}fr`,
    '--cf-tune-graph-fr': `${Number((12 - config.kpiColSpan).toFixed(2))}fr`,
    '--cf-tune-inv-fr': `${config.invoicesColSpan}fr`,
    '--cf-tune-notes-fr': `${Number((12 - config.invoicesColSpan).toFixed(2))}fr`,
    '--cf-tune-bubble-p': `${config.bubblePadding}px`,
    '--cf-tune-kpi-p': `${config.kpiPadding}px`,
    '--cf-tune-kpi-min-h': `${config.kpiMinHeight}px`,
    '--cf-tune-radius': `${config.bubbleRadius}px`,
    '--cf-tune-g2': String(config.g2Shape),
    '--cf-tune-shadow': String(config.shadowStrength),
    '--cf-tune-rond-head': String(config.alloHeadingRond),
    '--cf-tune-rond-body': String(config.alloBodyRond),
    '--cf-tune-bar-w': `${config.barWidth}px`,
    '--cf-tune-bar-cap': `${config.barCapRadius}px`,
    '--cf-tune-lower-h': `${config.lowerPanelHeight}px`,
  };
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
}

/**
 * React hook subscribing to live manual layout tuner state across components.
 */
export function useLayoutTuner(): [LayoutTunerConfig, (next: LayoutTunerConfig) => void] {
  const [config, setConfig] = useState<LayoutTunerConfig>(loadLayoutTunerConfig);

  useEffect(() => {
    applyLayoutTunerConfig(config);
    const sync = () => setConfig(loadLayoutTunerConfig());
    window.addEventListener(TUNER_EVENT, sync);
    return () => window.removeEventListener(TUNER_EVENT, sync);
  }, []);

  const update = (next: LayoutTunerConfig) => {
    setConfig(next);
    saveLayoutTunerConfig(next);
  };

  return [config, update];
}
