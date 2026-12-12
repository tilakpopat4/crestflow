import { HIDDEN } from './animatedListThemes';

export type RevealMode = 'pop' | 'slide' | 'fade' | 'none';
export type ItemState = 'above' | 'below' | 'in';

export interface SpringState {
  y: number;
  h: number;
  vy: number;
  vh: number;
  ty: number;
  th: number;
  ready: boolean;
}

export function resolveRevealMode(chosen: RevealMode, reduced: boolean): RevealMode {
  if (chosen === 'none' || !HIDDEN[chosen]) return 'none';
  return reduced ? 'fade' : chosen;
}

export function applyItemPose(el: HTMLElement, mode: RevealMode | null, state: ItemState): void {
  el.dataset.state = state;
  const pose = mode && mode !== 'none' && state !== 'in' ? HIDDEN[mode][state] : '';
  el.style.transform = pose;
  el.style.opacity = pose ? '0' : '';
}

export function stepIndicatorSpring(motion: SpringState, dt: number): boolean {
  const omega = 42;
  const zeta = 0.84;
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    motion.vy += (omega * omega * (motion.ty - motion.y) - 2 * zeta * omega * motion.vy) * h;
    motion.vh += (omega * omega * (motion.th - motion.h) - 2 * zeta * omega * motion.vh) * h;
    motion.y += motion.vy * h;
    motion.h += motion.vh * h;
  }
  const moving =
    Math.abs(motion.ty - motion.y) > 0.08 ||
    Math.abs(motion.th - motion.h) > 0.08 ||
    Math.abs(motion.vy) + Math.abs(motion.vh) > 0.6;
  if (!moving) {
    motion.y = motion.ty;
    motion.h = motion.th;
    motion.vy = motion.vh = 0;
  }
  return moving;
}

export function scrollListItemIntoView(
  viewport: HTMLElement | null,
  track: HTMLElement | null,
  item: HTMLElement | null,
  showGradients: boolean,
  fadeSize: number,
): void {
  if (!viewport || !track || !item) return;
  const top = track.offsetTop + item.offsetTop;
  const bottom = top + item.offsetHeight;
  const room = Math.max(0, (viewport.clientHeight - item.offsetHeight) / 2);
  const margin = Math.min(showGradients ? Math.max(12, fadeSize) : 12, room);
  if (top < viewport.scrollTop + margin) {
    viewport.scrollTo({ top: Math.max(0, top - margin), behavior: 'smooth' });
  } else if (bottom > viewport.scrollTop + viewport.clientHeight - margin) {
    viewport.scrollTo({ top: bottom - viewport.clientHeight + margin, behavior: 'smooth' });
  }
}
