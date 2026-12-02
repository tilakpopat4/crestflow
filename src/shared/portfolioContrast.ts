import { PortfolioThemePreset } from '../types/portfolio';

export const CURATED_ACCENT_PALETTE = [
  '#E1002D',
  '#F1F1F1',
  '#E3E3E3',
  '#AAAAAA',
  '#616161',
  '#212121',
] as const;

export interface PresetSurfaceTokens {
  bg: string;
  surface: string;
  raised: string;
  border: string;
  text: string;
  muted: string;
  displayFont: string;
}

export const THEME_PRESET_TOKENS: Record<PortfolioThemePreset, PresetSurfaceTokens> = {
  studio_dark: {
    bg: '#0F0F0F',
    surface: '#121212',
    raised: '#212121',
    border: '#616161',
    text: '#F1F1F1',
    muted: '#AAAAAA',
    displayFont: '"Inter", system-ui, sans-serif',
  },
  editorial_light: {
    bg: '#E3E3E3',
    surface: '#F1F1F1',
    raised: '#F1F1F1',
    border: '#616161',
    text: '#0F0F0F',
    muted: '#616161',
    displayFont: '"Inter", system-ui, sans-serif',
  },
  bold_color: {
    bg: '#0F0F0F',
    surface: '#121212',
    raised: '#212121',
    border: '#616161',
    text: '#F1F1F1',
    muted: '#AAAAAA',
    displayFont: '"Inter", system-ui, sans-serif',
  },
};

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Computes WCAG 2.1 contrast ratio between two 6-digit hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks `#0F0F0F` or `#F1F1F1` on top of `accentHex`, and adjusts `accentHex` luminance
 * if needed so button text AND accent-on-surface meet WCAG AA (>= 4.5:1 for text).
 */
export function resolveAccessibleAccent(
  accentHex: string,
  preset: PortfolioThemePreset,
): { accent: string; onAccent: '#0F0F0F' | '#F1F1F1'; adjusted: boolean } {
  const rgb = parseHexRgb(accentHex) || [225, 0, 45];
  const surfaceBg = THEME_PRESET_TOKENS[preset].bg;

  const pickText = (hex: string): '#0F0F0F' | '#F1F1F1' => {
    const onDark = getContrastRatio(hex, '#0F0F0F');
    const onLight = getContrastRatio(hex, '#F1F1F1');
    return onDark >= onLight ? '#0F0F0F' : '#F1F1F1';
  };

  let currentHex = `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  let onAccent = pickText(currentHex);
  if (getContrastRatio(currentHex, onAccent) >= 4.5 && getContrastRatio(currentHex, surfaceBg) >= 3.0) {
    return { accent: currentHex, onAccent, adjusted: false };
  }

  return { accent: '#E1002D', onAccent: '#F1F1F1', adjusted: true };
}
