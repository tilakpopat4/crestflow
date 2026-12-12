import type { CSSProperties, ReactNode } from 'react';

export interface AnimatedListItem {
  id?: string | number;
  icon?: ReactNode;
  image?: string;
  title: string;
  description?: string;
  meta?: string;
}

export interface AnimatedListProps<T = AnimatedListItem | string> {
  items: T[];
  onItemSelect?: (item: T, index: number) => void;
  renderItem?: (item: T, index: number, selected: boolean) => ReactNode;
  initialSelectedIndex?: number;
  selectOnHover?: boolean;
  enableArrowNavigation?: boolean;
  loop?: boolean;
  animation?: 'pop' | 'slide' | 'fade' | 'none';
  animateOnce?: boolean;
  stagger?: number;
  showGradients?: boolean;
  fadeSize?: number;
  displayScrollbar?: boolean;
  frame?: boolean;
  theme?: 'dark' | 'light' | 'crestflow';
  accentColor?: string;
  radius?: number;
  gap?: number;
  width?: number | string;
  maxHeight?: number | string;
  className?: string;
  itemClassName?: string;
  style?: CSSProperties;
}

export const THEMES: Record<'dark' | 'light' | 'crestflow', Record<string, string>> = {
  crestflow: {
    '--al-frame': 'var(--bg-surface)',
    '--al-frame-edge': 'transparent',
    '--al-frame-highlight': 'rgba(255, 255, 255, 0.85)',
    '--al-frame-shadow': '0 14px 28px -12px rgba(17, 17, 17, 0.12)',
    '--al-tile': 'var(--bg-app)',
    '--al-tile-highlight': 'rgba(255, 255, 255, 0.6)',
    '--al-tile-shadow': '0 2px 6px -2px rgba(17, 17, 17, 0.06)',
    '--al-well': 'rgba(17, 17, 17, 0.06)',
    '--al-ink': 'var(--text-primary)',
    '--al-muted': 'var(--text-secondary)',
    '--al-thumb': 'rgba(113, 113, 122, 0.28)',
    '--al-ring': 'rgba(17, 17, 17, 0.24)',
    '--al-ring-fill': 'rgba(17, 17, 17, 0.025)',
    '--al-hover': 'brightness(0.985)',
    '--al-press': 'brightness(0.95)',
    '--al-active': 'none',
  },
  dark: {
    '--al-frame': 'rgba(24, 24, 27, 0.72)',
    '--al-frame-edge': 'rgba(255, 255, 255, 0.08)',
    '--al-frame-highlight': 'rgba(255, 255, 255, 0.07)',
    '--al-frame-shadow': '0 22px 44px -20px rgba(0, 0, 0, 0.8)',
    '--al-tile': 'linear-gradient(180deg, #27272a 0%, #1c1c21 100%)',
    '--al-tile-highlight': 'rgba(255, 255, 255, 0.1)',
    '--al-tile-shadow': '0 4px 10px -4px rgba(0, 0, 0, 0.6)',
    '--al-well': 'rgba(255, 255, 255, 0.08)',
    '--al-ink': '#f4f4f5',
    '--al-muted': 'rgba(244, 244, 245, 0.6)',
    '--al-thumb': 'rgba(255, 255, 255, 0.16)',
    '--al-ring': 'rgba(244, 244, 245, 0.3)',
    '--al-ring-fill': 'rgba(244, 244, 245, 0.05)',
    '--al-hover': 'brightness(1.1)',
    '--al-press': 'brightness(0.88)',
    '--al-active': 'brightness(1.14)',
  },
  light: {
    '--al-frame': 'rgba(240, 240, 243, 0.8)',
    '--al-frame-edge': 'rgba(24, 24, 27, 0.07)',
    '--al-frame-highlight': 'rgba(255, 255, 255, 0.95)',
    '--al-frame-shadow': '0 22px 44px -22px rgba(24, 24, 27, 0.24)',
    '--al-tile': 'linear-gradient(180deg, #ffffff 0%, #f6f6f8 100%)',
    '--al-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--al-tile-shadow': '0 4px 10px -5px rgba(24, 24, 27, 0.18)',
    '--al-well': 'rgba(24, 24, 27, 0.05)',
    '--al-ink': '#18181b',
    '--al-muted': 'rgba(24, 24, 27, 0.6)',
    '--al-thumb': 'rgba(24, 24, 27, 0.18)',
    '--al-ring': 'rgba(24, 24, 27, 0.28)',
    '--al-ring-fill': 'transparent',
    '--al-hover': 'brightness(0.97)',
    '--al-press': 'brightness(0.93)',
    '--al-active': 'none',
  },
};

export const HIDDEN = {
  pop: { above: 'translate3d(0, -10px, 0) scale(0.92)', below: 'translate3d(0, 10px, 0) scale(0.92)' },
  slide: { above: 'translate3d(0, -20px, 0) scale(0.98)', below: 'translate3d(0, 20px, 0) scale(0.98)' },
  fade: { above: 'translate3d(0, -4px, 0)', below: 'translate3d(0, 4px, 0)' },
};

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export const FADE_MASK = (() => {
  const steps = [0, 0.2, 0.45, 0.75, 1];
  const top = steps.map((t) => `rgba(0, 0, 0, ${smootherstep(t).toFixed(3)}) calc(var(--al-fade-top) * ${t})`);
  const bottom = [...steps]
    .reverse()
    .map((t) => `rgba(0, 0, 0, ${smootherstep(t).toFixed(3)}) calc(100% - var(--al-fade-bottom) * ${t})`);
  return `linear-gradient(to bottom, ${[...top, ...bottom].join(', ')})`;
})();

export const sizeCss = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);
