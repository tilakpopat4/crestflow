/**
 * Control group metadata for the enhanced Manual Layout Controller.
 */

import type { LayoutTunerConfig } from '../../lib/layoutTuner';

export type TunerTab = 'page' | 'header' | 'grid' | 'bubbles' | 'graph' | 'onboard';

export type NumericTunerKey = {
  [K in keyof LayoutTunerConfig]: LayoutTunerConfig[K] extends number ? K : never;
}[keyof LayoutTunerConfig];

export interface SliderControl {
  key: NumericTunerKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export const TUNER_TABS: { id: TunerTab; label: string }[] = [
  { id: 'page', label: 'Page' },
  { id: 'header', label: 'Header' },
  { id: 'grid', label: 'Grid' },
  { id: 'bubbles', label: 'Bubbles' },
  { id: 'graph', label: 'Graph' },
  { id: 'onboard', label: 'Onboard' },
];

export const CONTROL_GROUPS: Record<TunerTab, SliderControl[]> = {
  page: [
    { key: 'uiScale', label: 'Page Scale (Zoom)', min: 0.7, max: 1.45, step: 0.01, unit: 'x' },
    { key: 'containerMaxWidth', label: 'Container Base Width', min: 960, max: 1840, step: 10, unit: 'px' },
    { key: 'sidePadding', label: 'Left / Right Margin', min: 0, max: 120, step: 2, unit: 'px' },
    { key: 'headerTopPad', label: 'Header Top Margin', min: 4, max: 56, step: 2, unit: 'px' },
    { key: 'headerBottomPad', label: 'Header Bottom Gap', min: 0, max: 48, step: 2, unit: 'px' },
    { key: 'dashTopPad', label: 'Dashboard Top Gap', min: 0, max: 48, step: 2, unit: 'px' },
  ],
  header: [
    { key: 'logoScale', label: 'Logo Overall Scale', min: 0.6, max: 2.0, step: 0.02, unit: 'x' },
    { key: 'logoIconSize', label: 'Logo Mark Height', min: 16, max: 72, step: 1, unit: 'px' },
    { key: 'logoPillHeight', label: 'Logo Pill Height', min: 32, max: 96, step: 1, unit: 'px' },
    { key: 'logoPillPadX', label: 'Logo Pill Side Pad', min: 6, max: 56, step: 1, unit: 'px' },
    { key: 'logoOffsetX', label: 'Logo Position X', min: -80, max: 180, step: 2, unit: 'px' },
    { key: 'logoOffsetY', label: 'Logo Position Y', min: -32, max: 32, step: 1, unit: 'px' },
    { key: 'searchPillWidth', label: 'Search Width (0 = Auto)', min: 0, max: 280, step: 2, unit: 'px' },
    { key: 'searchPillHeight', label: 'Action Pills Height', min: 32, max: 58, step: 1, unit: 'px' },
    { key: 'searchOffsetX', label: 'Search Position X', min: -160, max: 160, step: 2, unit: 'px' },
    { key: 'searchOffsetY', label: 'Search Position Y', min: -32, max: 32, step: 1, unit: 'px' },
    { key: 'headerActionGap', label: 'Spacing Between Pills', min: 2, max: 28, step: 1, unit: 'px' },
    { key: 'headerActionScale', label: 'Action Group Scale', min: 0.75, max: 1.3, step: 0.02, unit: 'x' },
    { key: 'headerActionsOffsetX', label: 'Group Position X', min: -240, max: 120, step: 2, unit: 'px' },
    { key: 'headerActionsOffsetY', label: 'Group Position Y', min: -32, max: 32, step: 1, unit: 'px' },
    { key: 'searchModalWidth', label: 'Search Panel Width', min: 340, max: 720, step: 8, unit: 'px' },
    { key: 'searchModalTop', label: 'Search Panel Top Offset', min: 4, max: 30, step: 1, unit: 'vh' },
  ],
  grid: [
    { key: 'kpiColSpan', label: 'Row 1 Split (KPI / Graph)', min: 4, max: 8, step: 0.25, unit: '/12' },
    { key: 'invoicesColSpan', label: 'Row 2 Split (Invoices / Notes)', min: 4, max: 8, step: 0.25, unit: '/12' },
    { key: 'gridGap', label: 'Horizontal & Grid Gap', min: 8, max: 48, step: 2, unit: 'px' },
    { key: 'rowGap', label: 'Vertical Row Spacing', min: 8, max: 48, step: 2, unit: 'px' },
  ],
  bubbles: [
    { key: 'kpiMinHeight', label: 'KPI Bubble Min Height', min: 92, max: 240, step: 4, unit: 'px' },
    { key: 'kpiPadding', label: 'KPI Inner Padding', min: 10, max: 40, step: 2, unit: 'px' },
    { key: 'bubblePadding', label: 'Card Inner Padding', min: 10, max: 44, step: 2, unit: 'px' },
    { key: 'bubbleRadius', label: 'Corner Radius', min: 8, max: 52, step: 2, unit: 'px' },
    { key: 'g2Shape', label: 'G2 Curve Exponent', min: 1.0, max: 2.2, step: 0.05, unit: '' },
    { key: 'shadowStrength', label: 'Bubble Shadow Depth', min: 0, max: 1.6, step: 0.1, unit: 'x' },
    { key: 'alloHeadingRond', label: 'Allo Heading Roundness', min: 0, max: 100, step: 2, unit: '' },
    { key: 'alloBodyRond', label: 'Allo Body Roundness', min: 0, max: 100, step: 2, unit: '' },
  ],
  graph: [
    { key: 'chartHeight', label: 'Revenue Graph Height', min: 120, max: 340, step: 5, unit: 'px' },
    { key: 'barWidth', label: 'Graph Bar Width', min: 14, max: 72, step: 2, unit: 'px' },
    { key: 'barCapRadius', label: 'Bar Top Corner Radius', min: 0, max: 18, step: 1, unit: 'px' },
    { key: 'lowerPanelHeight', label: 'Invoices & Notes Height', min: 160, max: 420, step: 10, unit: 'px' },
  ],
  onboard: [
    { key: 'onboardScale', label: 'Onboarding Card Scale', min: 0.72, max: 1.35, step: 0.02, unit: 'x' },
    { key: 'onboardCardWidth', label: 'Card Max Width', min: 480, max: 1080, step: 10, unit: 'px' },
    { key: 'onboardCardPadding', label: 'Card Inner Padding', min: 14, max: 64, step: 2, unit: 'px' },
    { key: 'onboardCardRadius', label: 'Card Corner Radius', min: 10, max: 64, step: 2, unit: 'px' },
    { key: 'onboardCardOffsetY', label: 'Card Vertical Offset', min: -120, max: 80, step: 4, unit: 'px' },
    { key: 'onboardBubbleRadius', label: 'Category Bubble Radius', min: 6, max: 44, step: 2, unit: 'px' },
    { key: 'onboardBubblePadY', label: 'Bubble Padding Vertical', min: 6, max: 36, step: 2, unit: 'px' },
    { key: 'onboardBubblePadX', label: 'Bubble Padding Horizontal', min: 4, max: 28, step: 1, unit: 'px' },
    { key: 'onboardBubbleGap', label: 'Bubble Grid Gap', min: 4, max: 32, step: 2, unit: 'px' },
    { key: 'onboardIconHeight', label: 'Persona Icon Height', min: 52, max: 148, step: 2, unit: 'px' },
    { key: 'g2Shape', label: 'G2 Curve Exponent', min: 1.0, max: 2.2, step: 0.05, unit: '' },
    { key: 'shadowStrength', label: 'Bubble Shadow Depth', min: 0, max: 1.6, step: 0.1, unit: 'x' },
    { key: 'alloHeadingRond', label: 'Allo Heading Roundness', min: 0, max: 100, step: 2, unit: '' },
    { key: 'alloBodyRond', label: 'Allo Body Roundness', min: 0, max: 100, step: 2, unit: '' },
  ],
};
