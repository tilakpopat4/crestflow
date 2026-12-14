import type { Client } from '../types';

export type ClientCodeInput = Pick<Client, 'id' | 'name' | 'createdAt' | 'clientFrom'>;

const MIN_VALID_YEAR = 2000;
const MAX_VALID_YEAR = 2100;

/**
 * Extracts a meaningful 4-digit onboarding year from `clientFrom` (YYYY-MM)
 * or falls back to the UTC year of `createdAt`.
 */
function resolveClientYear(client: ClientCodeInput): number | null {
  if (typeof client.clientFrom === 'string') {
    const match = client.clientFrom.trim().match(/^(\d{4})/);
    if (match) {
      const year = Number(match[1]);
      if (year >= MIN_VALID_YEAR && year <= MAX_VALID_YEAR) {
        return year;
      }
    }
  }

  if (typeof client.createdAt === 'number' && Number.isFinite(client.createdAt) && client.createdAt > 0) {
    const year = new Date(client.createdAt).getUTCFullYear();
    if (year >= MIN_VALID_YEAR && year <= MAX_VALID_YEAR) {
      return year;
    }
  }

  return null;
}

/**
 * Normalizes a timestamp for stable chronological ordering.
 */
function resolveSortTimestamp(client: ClientCodeInput): number {
  return typeof client.createdAt === 'number' && Number.isFinite(client.createdAt) && client.createdAt > 0
    ? client.createdAt
    : Number.MAX_SAFE_INTEGER;
}

/**
 * Builds a deterministic map of client IDs to human-readable admin codes
 * (e.g. `CL-2026-001`, `CL-2026-002`, or `CL-003` when no valid year exists).
 */
export function buildClientCodeMap(clients: readonly ClientCodeInput[]): Map<string, string> {
  const ordered = [...clients].sort((a, b) => {
    const timeDiff = resolveSortTimestamp(a) - resolveSortTimestamp(b);
    if (timeDiff !== 0) return timeDiff;

    const nameDiff = (a.name || '').trim().toLowerCase().localeCompare((b.name || '').trim().toLowerCase());
    if (nameDiff !== 0) return nameDiff;

    return a.id.localeCompare(b.id);
  });

  const codeMap = new Map<string, string>();
  ordered.forEach((client, index) => {
    const sequence = String(index + 1).padStart(3, '0');
    const year = resolveClientYear(client);
    codeMap.set(client.id, year ? `CL-${year}-${sequence}` : `CL-${sequence}`);
  });

  return codeMap;
}

/**
 * Returns the deterministic human-readable admin code for a single client
 * within the full client roster.
 */
export function formatClientCode(
  client: ClientCodeInput,
  allClients: readonly ClientCodeInput[],
): string {
  const roster = allClients.some((item) => item.id === client.id) ? allClients : [...allClients, client];
  return buildClientCodeMap(roster).get(client.id) ?? 'CL-001';
}
