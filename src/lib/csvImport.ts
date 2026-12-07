import { Client, Invoice, WorkItem } from '../types';
import { generateUUID } from './utils';
import { parseCsvDateColumns } from './csvDateUtils';
import {
  buildHeaderMap,
  cleanCell,
  CsvDateValidationError,
  CsvImportParseResult,
  detectCsvFormat,
  EMPTY_VALUE_SENTINELS,
  GENERAL_SUBCLIENT_SENTINEL,
  getCol,
  isEmptyRow,
  isOptionalDatePresent,
  parseNumberCell,
} from './csvImportHelpers';
import {
  parseWorkspaceClients,
  parseWorkspaceInvoices,
  parseWorkspaceWorkItems,
} from './csvImportWorkspace';

export type {
  CsvDateValidationError,
  CsvImportParseResult,
  DetectedCsvFormat,
} from './csvImportHelpers';

function parseClientReport(rows: string[][]): CsvImportParseResult {
  let client: Client | null = null;
  const workItems: WorkItem[] = [];
  const invoices: Invoice[] = [];
  const errors: CsvDateValidationError[] = [];

  let section: '' | 'client' | 'work' | 'invoice' | 'financial' = '';
  let headers = new Map<string, number>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (isEmptyRow(row)) continue;

    const marker = cleanCell(row[0]).toUpperCase();
    if (marker === 'CLIENT OVERVIEW') {
      section = 'client';
      headers = rows[i + 1] ? buildHeaderMap(rows[i + 1]) : new Map();
      i += 1;
      continue;
    }
    if (marker === 'WORK HISTORY LOGS') {
      section = 'work';
      headers = rows[i + 1] ? buildHeaderMap(rows[i + 1]) : new Map();
      i += 1;
      continue;
    }
    if (marker === 'INVOICES SUMMARY' || marker === 'INVOICE HISTORY') {
      section = 'invoice';
      headers = rows[i + 1] ? buildHeaderMap(rows[i + 1]) : new Map();
      i += 1;
      continue;
    }
    if (marker === 'FINANCIAL SUMMARY') {
      section = 'financial';
      continue;
    }

    const rowNumber = i + 1;

    if (section === 'client') {
      const id = getCol(row, headers, ['client id']) || generateUUID();
      const name = getCol(row, headers, ['client name', 'name']);
      if (!name) continue;
      const phone = getCol(row, headers, ['phone']);
      const rawEmail = getCol(row, headers, ['email']);
      const email = EMPTY_VALUE_SENTINELS.has(rawEmail.toLowerCase()) ? '' : rawEmail;
      const defaultRate = parseNumberCell(getCol(row, headers, ['default reel rate (₹)', 'default rate']), 0);

      const lastPayReadable = getCol(row, headers, ['last payment date']);
      const lastPayIso = getCol(row, headers, ['last payment date iso']);
      let lastPaymentDate: number | undefined;
      if (isOptionalDatePresent(lastPayIso, lastPayReadable)) {
        const parsed = parseCsvDateColumns(lastPayIso, lastPayReadable);
        if (parsed === null) {
          errors.push({ rowNumber, section: 'Client Overview', rawDate: lastPayIso || lastPayReadable, reason: 'Unparseable Last Payment Date' });
        } else {
          lastPaymentDate = parsed;
        }
      }

      const createdReadable = getCol(row, headers, ['created date']);
      const createdIso = getCol(row, headers, ['created iso', 'created date iso']);
      let createdAt = Date.now();
      if (isOptionalDatePresent(createdIso, createdReadable)) {
        const parsed = parseCsvDateColumns(createdIso, createdReadable);
        if (parsed === null) {
          errors.push({ rowNumber, section: 'Client Overview', rawDate: createdIso || createdReadable, reason: 'Unparseable Created Date' });
        } else {
          createdAt = parsed;
        }
      }

      client = { id, name, phone, email, defaultRate, createdAt, ...(lastPaymentDate !== undefined ? { lastPaymentDate } : {}) };
    } else if (section === 'work' && client) {
      const firstCell = cleanCell(row[0]);
      if (/^no work logs recorded/i.test(firstCell)) continue;

      const description = getCol(row, headers, ['description', 'deliverable']);
      if (!description) continue;

      const dateReadable = getCol(row, headers, ['date']);
      const dateIso = getCol(row, headers, ['date iso']);
      const parsedDate = parseCsvDateColumns(dateIso, dateReadable);
      if (parsedDate === null) {
        errors.push({
          rowNumber,
          section: 'Work History Logs',
          rawDate: dateIso || dateReadable || '(empty)',
          reason: 'Missing or unparseable worklog date',
        });
        continue;
      }

      const rawSubClient = getCol(row, headers, ['sub-client', 'sub client']);
      const subClientName =
        rawSubClient && rawSubClient.toLowerCase() !== GENERAL_SUBCLIENT_SENTINEL ? rawSubClient : undefined;
      const invoiceId = getCol(row, headers, ['invoice id']) || undefined;
      const rawStatus = getCol(row, headers, ['invoiced status', 'status']).toLowerCase();
      const status: WorkItem['status'] = rawStatus === 'invoiced' || Boolean(invoiceId) ? 'Invoiced' : 'Uninvoiced';
      const videoUrl = getCol(row, headers, ['video link', 'video url']) || '';

      workItems.push({
        id: getCol(row, headers, ['log id', 'work item id']) || generateUUID(),
        clientId: client.id,
        ...(subClientName ? { subClientName } : {}),
        description,
        quantity: parseNumberCell(getCol(row, headers, ['quantity']), 1) || 1,
        rate: parseNumberCell(getCol(row, headers, ['rate (₹)', 'rate (inr)', 'rate']), 0),
        date: parsedDate,
        status,
        ...(invoiceId ? { invoiceId } : {}),
        videoUrl,
        createdAt: parsedDate,
      });
    } else if (section === 'invoice' && client) {
      const firstCell = cleanCell(row[0]);
      if (/^no invoices generated/i.test(firstCell)) continue;

      const invId = getCol(row, headers, ['invoice id']);
      if (!invId) continue;

      const dateReadable = getCol(row, headers, ['date']);
      const dateIso = getCol(row, headers, ['date iso']);
      const parsedDate = parseCsvDateColumns(dateIso, dateReadable);
      if (parsedDate === null) {
        errors.push({
          rowNumber,
          section: 'Invoice History',
          rawDate: dateIso || dateReadable || '(empty)',
          reason: 'Missing or unparseable invoice date',
        });
        continue;
      }

      const paidReadable = getCol(row, headers, ['paid date']);
      const paidIso = getCol(row, headers, ['paid date iso']);
      let lastPaymentDate: number | undefined;
      if (isOptionalDatePresent(paidIso, paidReadable)) {
        const parsedPaid = parseCsvDateColumns(paidIso, paidReadable);
        if (parsedPaid === null) {
          errors.push({ rowNumber, section: 'Invoice History', rawDate: paidIso || paidReadable, reason: 'Unparseable Paid Date' });
          continue;
        }
        lastPaymentDate = parsedPaid;
      }

      const invoiceNumber = getCol(row, headers, ['invoice number']) || undefined;
      const status: Invoice['status'] = getCol(row, headers, ['status']).toLowerCase() === 'paid' ? 'Paid' : 'Pending';

      invoices.push({
        id: invId,
        ...(invoiceNumber ? { invoiceNumber } : {}),
        clientId: client.id,
        clientName: client.name,
        ...(client.email ? { clientEmail: client.email } : {}),
        date: parsedDate,
        status,
        totalAmount: parseNumberCell(getCol(row, headers, ['total amount (₹)', 'total amount (inr)', 'total amount']), 0),
        reels: [],
        ...(lastPaymentDate !== undefined ? { lastPaymentDate } : {}),
      });
    }
  }

  if (!client) {
    throw new Error('Could not find valid Client Overview data in the CSV report.');
  }

  return {
    format: 'client_report',
    clients: [client],
    workItems,
    invoices,
    matchedExistingClientsCount: 0,
    autoCreatedClientsCount: 0,
    errors,
  };
}

/**
 * Parses CrestFlow CSV rows across both Per-Client Report and Workspace CSV formats.
 * Never defaults worklog or invoice dates to Date.now(); collects row-level validation errors instead.
 */
export function parseCrestFlowCsvRows(
  rows: string[][],
  existingClients: Client[] = [],
): CsvImportParseResult {
  const { format, headerRowIndex } = detectCsvFormat(rows);
  if (format === 'client_report') return parseClientReport(rows);
  if (format === 'workspace_clients') return parseWorkspaceClients(rows, headerRowIndex);
  if (format === 'workspace_work_items') return parseWorkspaceWorkItems(rows, headerRowIndex, existingClients);
  return parseWorkspaceInvoices(rows, headerRowIndex, existingClients);
}
