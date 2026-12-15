/**
 * Live layout calibration state & CSS custom property manager on MASTER.
 * Defaults match the calibrated 1707x934 workspace orientation and scale proportionally across browsers.
 */

import { useEffect, useState } from 'react';
import { applyViewportScale, computeViewportScale } from './viewportScale';

export type HeaderActionId = 'search' | 'streak' | 'bell' | 'issue';
export type HeaderAlignMode = 'right' | 'between' | 'left';

export interface LayoutTunerConfig {
  uiScaleMode: 'auto' | 'manual';
  uiScale: number;
  containerMaxWidth: number;
  sidePadding: number;
  headerTopPad: number;
  headerBottomPad: number;
  headerShowLogo: boolean;
  headerAlign: HeaderAlignMode;
  headerOrder: HeaderActionId[];
  headerActionGap: number;
  headerActionScale: number;
  logoPillHeight: number;
  logoIconSize: number;
  searchPillWidth: number;
  searchPillHeight: number;
  searchOffsetX: number;
  searchOffsetY: number;
  headerActionsOffsetX: number;
  headerActionsOffsetY: number;
  logoScale: number;
  logoPillPadX: number;
  logoOffsetX: number;
  logoOffsetY: number;
  searchModalWidth: number;
  searchModalTop: number;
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
  onboardScale: number;
  onboardCardWidth: number;
  onboardCardPadding: number;
  onboardCardRadius: number;
  onboardCardOffsetY: number;
  onboardBubbleRadius: number;
  onboardBubblePadX: number;
  onboardBubblePadY: number;
  onboardBubbleGap: number;
  onboardIconHeight: number;
}

export const DEFAULT_LAYOUT_TUNER: LayoutTunerConfig = {
  uiScaleMode: 'auto',
  uiScale: 1.2,
  containerMaxWidth: 1230,
  sidePadding: 12,
  headerTopPad: 30,
  headerBottomPad: 20,
  headerShowLogo: true,
  headerAlign: 'right',
  headerOrder: ['search', 'streak', 'bell', 'issue'],
  headerActionGap: 10,
  headerActionScale: 1,
  logoPillHeight: 46,
  logoIconSize: 26,
  searchPillWidth: 0,
  searchPillHeight: 44,
  searchOffsetX: 0,
  searchOffsetY: 0,
  headerActionsOffsetX: 0,
  headerActionsOffsetY: 0,
  logoScale: 1,
  logoPillPadX: 14,
  logoOffsetX: 0,
  logoOffsetY: 0,
  searchModalWidth: 544,
  searchModalTop: 11,
  dashTopPad: 12,
  gridGap: 32,
  rowGap: 18,
  kpiColSpan: 5.5,
  invoicesColSpan: 5.5,
  bubblePadding: 26,
  kpiPadding: 26,
  kpiMinHeight: 160,
  bubbleRadius: 44,
  g2Shape: 2.05,
  shadowStrength: 1,
  alloHeadingRond: 90,
  alloBodyRond: 88,
  chartHeight: 270,
  barWidth: 48,
  barCapRadius: 8,
  showGridLines: false,
  showAvgLine: true,
  lowerPanelHeight: 230,
  onboardScale: 1,
  onboardCardWidth: 768,
  onboardCardPadding: 36,
  onboardCardRadius: 44,
  onboardCardOffsetY: 0,
  onboardBubbleRadius: 22,
  onboardBubblePadX: 4,
  onboardBubblePadY: 6,
  onboardBubbleGap: 16,
  onboardIconHeight: 90,
};

const STORAGE_KEY = 'crestflow_layout_tuner_v5';
const TUNER_EVENT = 'crestflow:layout-tuner';

export function loadLayoutTunerConfig(): LayoutTunerConfig {
  if (typeof window === 'undefined') return DEFAULT_LAYOUT_TUNER;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT_TUNER;
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_LAYOUT_TUNER, ...parsed };
    if (!Array.isArray(merged.headerOrder) || merged.headerOrder.length !== 4) {
      merged.headerOrder = [...DEFAULT_LAYOUT_TUNER.headerOrder];
    }
    return merged;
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
    '--cf-tune-header-gap': `${config.headerActionGap}px`,
    '--cf-tune-header-scale': String(config.headerActionScale),
    '--cf-tune-logo-h': `${config.logoPillHeight}px`,
    '--cf-tune-logo-icon-h': `${config.logoIconSize}px`,
    '--cf-tune-logo-scale': String(config.logoScale),
    '--cf-tune-logo-px': `${config.logoPillPadX}px`,
    '--cf-tune-logo-x': `${config.logoOffsetX}px`,
    '--cf-tune-logo-y': `${config.logoOffsetY}px`,
    '--cf-tune-search-w': config.searchPillWidth > 0 ? `${config.searchPillWidth}px` : 'auto',
    '--cf-tune-search-h': `${config.searchPillHeight}px`,
    '--cf-tune-search-x': `${config.searchOffsetX}px`,
    '--cf-tune-search-y': `${config.searchOffsetY}px`,
    '--cf-tune-header-x': `${config.headerActionsOffsetX}px`,
    '--cf-tune-header-y': `${config.headerActionsOffsetY}px`,
    '--cf-tune-search-modal-w': `${config.searchModalWidth}px`,
    '--cf-tune-search-modal-top': `${config.searchModalTop}vh`,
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
    '--cf-onboard-scale': String(config.onboardScale),
    '--cf-onboard-card-w': `${config.onboardCardWidth}px`,
    '--cf-onboard-card-p': `${config.onboardCardPadding}px`,
    '--cf-onboard-card-r': `${config.onboardCardRadius}px`,
    '--cf-onboard-y': `${config.onboardCardOffsetY}px`,
    '--cf-onboard-bubble-r': `${config.onboardBubbleRadius}px`,
    '--cf-onboard-bubble-px': `${config.onboardBubblePadX}px`,
    '--cf-onboard-bubble-py': `${config.onboardBubblePadY}px`,
    '--cf-onboard-bubble-gap': `${config.onboardBubbleGap}px`,
    '--cf-onboard-icon-h': `${config.onboardIconHeight}px`,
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
