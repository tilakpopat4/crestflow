import { isValidDateParts } from './dateUtils';

export interface FirestoreTimestampLike {
  toMillis?: () => number;
  seconds?: number;
  nanoseconds?: number;
  _seconds?: number;
  _nanoseconds?: number;
}

export type TimestampLike = number | string | Date | FirestoreTimestampLike | null | undefined;

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const EMPTY_DATE_SENTINELS = new Set(['', 'n/a', 'na', 'not set', '-', 'none', 'null', 'undefined']);

function normalizeCsvDateToken(raw?: string | null): string {
  if (!raw) return '';
  let text = String(raw).replace(/^\uFEFF/, '').trim();
  if (text.startsWith("'") && text.length > 1) {
    text = text.slice(1).trim();
  }
  return text;
}

/**
 * Strictly parses a CSV date string into epoch milliseconds without ever defaulting to Date.now().
 * Supports ISO-8601 timestamps, YYYY-MM-DD, DD/MM/YYYY (en-IN), DD-MM-YYYY, DD.MM.YYYY,
 * DD Mon YYYY (e.g. "05 Dec 2026"), and Mon DD, YYYY. Returns null if invalid.
 */
export function parseCsvDateString(raw?: string | null): number | null {
  const text = normalizeCsvDateToken(raw);
  if (EMPTY_DATE_SENTINELS.has(text.toLowerCase())) return null;

  const isoDateTimeMatch = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/i,
  );
  if (isoDateTimeMatch) {
    const year = parseInt(isoDateTimeMatch[1], 10);
    const month = parseInt(isoDateTimeMatch[2], 10);
    const day = parseInt(isoDateTimeMatch[3], 10);
    if (!isValidDateParts(year, month, day)) return null;
    const normalizedIso = text.includes('T') ? text : text.replace(' ', 'T');
    const parsed = Date.parse(normalizedIso);
    return Number.isFinite(parsed) ? parsed : null;
  }

  const ymdMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10);
    const day = parseInt(ymdMatch[3], 10);
    if (!isValidDateParts(year, month, day)) return null;
    return new Date(year, month - 1, day, 12, 0, 0).getTime();
  }

  const dmyMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    let year = parseInt(dmyMatch[3], 10);
    if (year < 100) year += 2000;
    if (!isValidDateParts(year, month, day)) return null;
    return new Date(year, month - 1, day, 12, 0, 0).getTime();
  }

  const dMonYMatch = text.match(/^(\d{1,2})[\s-]+([A-Za-z]+),?[\s-]+(\d{2}|\d{4})$/);
  if (dMonYMatch) {
    const day = parseInt(dMonYMatch[1], 10);
    const month = MONTH_NAME_MAP[dMonYMatch[2].toLowerCase()];
    let year = parseInt(dMonYMatch[3], 10);
    if (year < 100) year += 2000;
    if (!month || !isValidDateParts(year, month, day)) return null;
    return new Date(year, month - 1, day, 12, 0, 0).getTime();
  }

  const monDYMatch = text.match(/^([A-Za-z]+)[\s-]+(\d{1,2}),?[\s-]+(\d{2}|\d{4})$/);
  if (monDYMatch) {
    const month = MONTH_NAME_MAP[monDYMatch[1].toLowerCase()];
    const day = parseInt(monDYMatch[2], 10);
    let year = parseInt(monDYMatch[3], 10);
    if (year < 100) year += 2000;
    if (!month || !isValidDateParts(year, month, day)) return null;
    return new Date(year, month - 1, day, 12, 0, 0).getTime();
  }

  return null;
}

/**
 * Resolves a CSV row's date from paired Date ISO and human-readable Date columns.
 * Always prefers Date ISO when present and non-empty. Returns null if unparseable or missing.
 */
export function parseCsvDateColumns(isoValue?: string | null, readableValue?: string | null): number | null {
  const cleanIso = normalizeCsvDateToken(isoValue);
  if (!EMPTY_DATE_SENTINELS.has(cleanIso.toLowerCase())) {
    return parseCsvDateString(cleanIso);
  }
  return parseCsvDateString(readableValue);
}

/**
 * Normalizes a numeric epoch, Firestore Timestamp ({ seconds, nanoseconds } or .toMillis()),
 * Date instance, or date/ISO string into epoch milliseconds. Falls back to `fallback` if missing.
 */
export function resolveTimestampMs(value: TimestampLike, fallback?: TimestampLike): number | null {
  const resolved = resolveSingleTimestampMs(value);
  if (resolved !== null) return resolved;
  if (fallback !== undefined) {
    return resolveSingleTimestampMs(fallback);
  }
  return null;
}

function resolveSingleTimestampMs(value: TimestampLike): number | null {
  if (value === null || value === undefined) return null;

  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d{10,16}$/.test(trimmed)) {
      const numeric = Number(trimmed);
      return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
    }
    return parseCsvDateString(trimmed);
  }

  if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') {
      const ms = value.toMillis();
      return Number.isFinite(ms) && ms > 0 ? ms : null;
    }
    const seconds = typeof value.seconds === 'number' ? value.seconds : value._seconds;
    if (typeof seconds === 'number' && Number.isFinite(seconds)) {
      const nanos = typeof value.nanoseconds === 'number'
        ? value.nanoseconds
        : typeof value._nanoseconds === 'number'
          ? value._nanoseconds
          : 0;
      const ms = Math.floor(seconds * 1000 + Math.floor(nanos / 1_000_000));
      return Number.isFinite(ms) && ms > 0 ? ms : null;
    }
  }

  return null;
}

/**
 * Formats a timestamp-like value into a human-readable CSV date string.
 */
export function formatReadableCsvDate(
  value: TimestampLike,
  fallback?: TimestampLike,
  style: 'short-month' | 'en-IN' = 'short-month',
): string {
  const ms = resolveTimestampMs(value, fallback);
  if (ms === null) return '';
  if (style === 'en-IN') {
    return new Date(ms).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats a timestamp-like value into an unambiguous UTC ISO-8601 string for CSV export.
 */
export function formatIsoCsvDate(value: TimestampLike, fallback?: TimestampLike): string {
  const ms = resolveTimestampMs(value, fallback);
  if (ms === null) return '';
  return new Date(ms).toISOString();
}
