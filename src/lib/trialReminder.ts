import { AccessState } from './accessState';

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns true when an active 7-day trial has 24 hours or less remaining (1 day before expiry).
 */
export function isTrialEndingWithinOneDay(
  accessState: AccessState | string,
  validUntil: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (accessState !== 'trialing' || !validUntil) return false;
  const validMs = new Date(validUntil).getTime();
  if (!validMs || Number.isNaN(validMs)) return false;
  const remainingMs = validMs - nowMs;
  return remainingMs > 0 && remainingMs <= ONE_DAY_MS;
}

/**
 * Builds a stable deduplication key for the 1-day-left trial notification and email.
 */
export function buildTrialEndingCycleKey(uid: string | undefined, validUntil: string | null | undefined): string {
  const datePart = validUntil ? validUntil.slice(0, 10) : 'active';
  return `trial_ending_1d_${uid || 'guest'}_${datePart}`;
}

/**
 * Formats remaining trial time for the 1-day-left notification copy.
 */
export function formatTrialExpiryLabel(validUntil: string | null | undefined, nowMs = Date.now()): string {
  if (!validUntil) return '1 day left';
  const validMs = new Date(validUntil).getTime();
  if (!validMs || Number.isNaN(validMs)) return '1 day left';
  const hoursLeft = Math.max(1, Math.ceil((validMs - nowMs) / (60 * 60 * 1000)));
  if (hoursLeft <= 12) return `${hoursLeft}h left`;
  return '1 day left';
}
