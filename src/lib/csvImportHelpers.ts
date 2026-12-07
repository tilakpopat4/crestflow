import { Client, Invoice, WorkItem } from '../types';
import { generateUUID } from './utils';

export type DetectedCsvFormat =
  | 'client_report'
  | 'workspace_clients'
  | 'workspace_work_items'
  | 'workspace_invoices';

export interface CsvDateValidationError {
  rowNumber: number;
  section: string;
  rawDate: string;
  reason: string;
}

export interface CsvImportParseResult {
  format: DetectedCsvFormat;
  clients: Client[];
  workItems: WorkItem[];
  invoices: Invoice[];
  matchedExistingClientsCount: number;
  autoCreatedClientsCount: number;
  errors: CsvDateValidationError[];
}

export const EMPTY_VALUE_SENTINELS = new Set(['', 'n/a', 'na', 'not set', '-']);
export const GENERAL_SUBCLIENT_SENTINEL = 'general / direct client';
export const APPROVAL_STATUSES = new Set<NonNullable<WorkItem['approvalStatus']>>([
  'pending_review',
  'approved',
  'changes_requested',
]);

/**
 * Normalizes a raw CSV cell, trimming whitespace, removing UTF-8 BOM, and
 * unescaping a single leading formula-neutralization apostrophe.
 */
export function cleanCell(raw?: string): string {
  if (raw === undefined || raw === null) return '';
  let text = String(raw).replace(/^\uFEFF/, '').trim();
  if (text.length > 1 && text[0] === "'" && /^[=+\-@\t\r]/.test(text[1])) {
    text = text.slice(1);
  }
  return text;
}

/**
 * Returns true if every cell in a CSV row is empty after trimming.
 */
export function isEmptyRow(row: string[]): boolean {
  return row.length === 0 || row.every((cell) => cleanCell(cell) === '');
}

/**
 * Builds a normalized lowercase header-name-to-column-index lookup map.
 */
export function buildHeaderMap(row: string[]): Map<string, number> {
  const map = new Map<string, number>();
  row.forEach((cell, idx) => {
    const key = cleanCell(cell).toLowerCase().replace(/\s+/g, ' ');
    if (key && !map.has(key)) map.set(key, idx);
  });
  return map;
}

/**
 * Reads the first matching column value from a row using header aliases.
 */
export function getCol(row: string[], headers: Map<string, number>, aliases: string[]): string {
  for (const alias of aliases) {
    const idx = headers.get(alias);
    if (idx !== undefined) return cleanCell(row[idx]);
  }
  return '';
}

/**
 * Parses a numeric CSV cell, stripping currency symbols, commas, and spaces.
 */
export function parseNumberCell(raw: string, fallback = 0): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/[₹$€£,\s]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Checks whether either paired optional date cell contains a non-sentinel value.
 */
export function isOptionalDatePresent(isoVal: string, readableVal: string): boolean {
  const isoEmpty = EMPTY_VALUE_SENTINELS.has(isoVal.toLowerCase());
  const readEmpty = EMPTY_VALUE_SENTINELS.has(readableVal.toLowerCase());
  return !isoEmpty || !readEmpty;
}

/**
 * Auto-detects whether a parsed CSV matrix is a Per-Client Report or one of the
 * three Dashboard Workspace CSV formats (Clients, Work Items, Invoices).
 */
export function detectCsvFormat(rows: string[][]): { format: DetectedCsvFormat; headerRowIndex: number } {
  for (let i = 0; i < rows.length; i++) {
    if (isEmptyRow(rows[i])) continue;
    const first = cleanCell(rows[i][0]).toUpperCase();
    if (
      first === 'CLIENT OVERVIEW' ||
      first === 'WORK HISTORY LOGS' ||
      first === 'INVOICES SUMMARY' ||
      first === 'INVOICE HISTORY'
    ) {
      return { format: 'client_report', headerRowIndex: i };
    }
  }

  for (let i = 0; i < rows.length; i++) {
    if (isEmptyRow(rows[i])) continue;
    const h = buildHeaderMap(rows[i]);
    if (h.has('work item id') || (h.has('deliverable') && (h.has('date') || h.has('date iso')))) {
      return { format: 'workspace_work_items', headerRowIndex: i };
    }
    if (h.has('invoice id') || h.has('invoice number') || (h.has('total amount (inr)') && h.has('client name'))) {
      return { format: 'workspace_invoices', headerRowIndex: i };
    }
    if (h.has('client id') || (h.has('billing basis') && h.has('name')) || (h.has('default rate') && h.has('name'))) {
      return { format: 'workspace_clients', headerRowIndex: i };
    }
    break;
  }

  throw new Error(
    'Unrecognized CSV format. Upload a CrestFlow Client Report CSV or a Workspace CSV (Clients, Work Items, or Invoices).',
  );
}

export interface ClientResolver {
  resolve: (clientId: string, clientName: string, clientEmail: string, fallbackCreatedAt: number) => Client;
  getCreatedClients: () => Client[];
  getStats: () => { matched: number; created: number };
}

/**
 * Matches CSV rows against existing workspace clients by ID or case-insensitive name,
 * and auto-creates a minimal client record once per unmatched client.
 */
export function createClientResolver(existingClients: Client[]): ClientResolver {
  const byId = new Map<string, Client>();
  const byName = new Map<string, Client>();
  existingClients.forEach((c) => {
    byId.set(c.id, c);
    if (c.name) byName.set(c.name.trim().toLowerCase(), c);
  });

  const createdClients: Client[] = [];
  const matchedIds = new Set<string>();

  return {
    resolve(rawId: string, rawName: string, rawEmail: string, fallbackCreatedAt: number): Client {
      const id = rawId.trim();
      const name = rawName.trim();
      const nameKey = name.toLowerCase();

      const existing =
        (id ? byId.get(id) : undefined) ||
        (nameKey ? byName.get(nameKey) : undefined) ||
        (name ? byId.get(name) : undefined);

      if (existing) {
        if (existingClients.some((c) => c.id === existing.id)) {
          matchedIds.add(existing.id);
        }
        return existing;
      }

      const newClient: Client = {
        id: id || generateUUID(),
        name: name || id || 'Imported Client',
        phone: '',
        email: EMPTY_VALUE_SENTINELS.has(rawEmail.toLowerCase()) ? '' : rawEmail,
        defaultRate: 0,
        createdAt: fallbackCreatedAt,
      };
      byId.set(newClient.id, newClient);
      byName.set(newClient.name.trim().toLowerCase(), newClient);
      createdClients.push(newClient);
      return newClient;
    },
    getCreatedClients: () => createdClients,
    getStats: () => ({ matched: matchedIds.size, created: createdClients.length }),
  };
}
