import { PortfolioThemePreset } from '../types/portfolio';

export const CURATED_ACCENT_PALETTE = [
  '#E0002B',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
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
    bg: '#0B0B0E',
    surface: '#131318',
    raised: '#1B1B22',
    border: '#2A2A33',
    text: '#F7F7F8',
    muted: '#A1A1AA',
    displayFont: '"Inter", system-ui, sans-serif',
  },
  editorial_light: {
    bg: '#FAF9F6',
    surface: '#FFFFFF',
    raised: '#F1EFEA',
    border: '#E2DFD7',
    text: '#141417',
    muted: '#52525B',
    displayFont: 'Georgia, "Times New Roman", serif',
  },
  bold_color: {
    bg: '#10101A',
    surface: '#171726',
    raised: '#202033',
    border: '#32324D',
    text: '#F7F7F8',
    muted: '#B4B4C7',
    displayFont: '"Space Grotesk", "Inter", sans-serif',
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
 * Picks `#0B0B0E` or `#FFFFFF` on top of `accentHex`, and adjusts `accentHex` luminance
 * if needed so button text AND accent-on-surface meet WCAG AA (>= 4.5:1 for text).
 */
export function resolveAccessibleAccent(
  accentHex: string,
  preset: PortfolioThemePreset,
): { accent: string; onAccent: '#0B0B0E' | '#FFFFFF'; adjusted: boolean } {
  const rgb = parseHexRgb(accentHex) || [224, 0, 43];
  const surfaceBg = THEME_PRESET_TOKENS[preset].bg;

  const pickText = (hex: string): '#0B0B0E' | '#FFFFFF' => {
    const onDark = getContrastRatio(hex, '#0B0B0E');
    const onWhite = getContrastRatio(hex, '#FFFFFF');
    return onDark >= onWhite ? '#0B0B0E' : '#FFFFFF';
  };

  let currentHex = `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  let onAccent = pickText(currentHex);
  if (getContrastRatio(currentHex, onAccent) >= 4.5 && getContrastRatio(currentHex, surfaceBg) >= 3.0) {
    return { accent: currentHex, onAccent, adjusted: false };
  }

  // Nudge toward darker (for light preset) or lighter (for dark presets) until contrast >= 4.5:1
  const lighten = preset !== 'editorial_light';
  let [r, g, b] = rgb;
  for (let i = 0; i < 24; i++) {
    r = lighten ? Math.min(255, Math.round(r + (255 - r) * 0.12)) : Math.max(0, Math.round(r * 0.88));
    g = lighten ? Math.min(255, Math.round(g + (255 - g) * 0.12)) : Math.max(0, Math.round(g * 0.88));
    b = lighten ? Math.min(255, Math.round(b + (255 - b) * 0.12)) : Math.max(0, Math.round(b * 0.88));
    currentHex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    onAccent = pickText(currentHex);
    if (getContrastRatio(currentHex, onAccent) >= 4.5 && getContrastRatio(currentHex, surfaceBg) >= 3.0) {
      return { accent: currentHex, onAccent, adjusted: true };
    }
  }

  return { accent: preset === 'editorial_light' ? '#B80024' : '#FF4D6A', onAccent: '#FFFFFF', adjusted: true };
}
