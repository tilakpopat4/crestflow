import { Client, Invoice, WorkItem } from '../types';
import { generateUUID } from './utils';
import { parseCsvDateColumns } from './csvDateUtils';
import {
  APPROVAL_STATUSES,
  buildHeaderMap,
  createClientResolver,
  CsvDateValidationError,
  CsvImportParseResult,
  EMPTY_VALUE_SENTINELS,
  GENERAL_SUBCLIENT_SENTINEL,
  getCol,
  isEmptyRow,
  isOptionalDatePresent,
  parseNumberCell,
} from './csvImportHelpers';

/**
 * Parses a Dashboard Workspace Clients CSV into Client records.
 */
export function parseWorkspaceClients(rows: string[][], headerRowIndex: number): CsvImportParseResult {
  const headers = buildHeaderMap(rows[headerRowIndex]);
  const clients: Client[] = [];
  const errors: CsvDateValidationError[] = [];

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (isEmptyRow(row)) continue;
    const rowNumber = i + 1;

    const name = getCol(row, headers, ['name', 'client name']);
    if (!name) continue;

    const createdIso = getCol(row, headers, ['created iso', 'created date iso']);
    const createdReadable = getCol(row, headers, ['created date']);
    let createdAt = Date.now();
    if (isOptionalDatePresent(createdIso, createdReadable)) {
      const parsed = parseCsvDateColumns(createdIso, createdReadable);
      if (parsed === null) {
        errors.push({ rowNumber, section: 'Clients', rawDate: createdIso || createdReadable, reason: 'Unparseable Created Date' });
        continue;
      }
      createdAt = parsed;
    }

    const lastPayIso = getCol(row, headers, ['last payment date iso']);
    const lastPayReadable = getCol(row, headers, ['last payment date']);
    let lastPaymentDate: number | undefined;
    if (isOptionalDatePresent(lastPayIso, lastPayReadable)) {
      const parsed = parseCsvDateColumns(lastPayIso, lastPayReadable);
      if (parsed === null) {
        errors.push({ rowNumber, section: 'Clients', rawDate: lastPayIso || lastPayReadable, reason: 'Unparseable Last Payment Date' });
        continue;
      }
      lastPaymentDate = parsed;
    }

    const rawBasis = getCol(row, headers, ['billing basis']).toLowerCase();
    const paymentBasis: Client['paymentBasis'] =
      rawBasis === 'monthly_retainer' || rawBasis.includes('retainer') ? 'monthly_retainer' : 'per_reel';
    const rawEmail = getCol(row, headers, ['email']);

    clients.push({
      id: getCol(row, headers, ['client id']) || generateUUID(),
      name,
      email: EMPTY_VALUE_SENTINELS.has(rawEmail.toLowerCase()) ? '' : rawEmail,
      phone: getCol(row, headers, ['phone']),
      paymentBasis,
      defaultRate: parseNumberCell(getCol(row, headers, ['default rate', 'default reel rate (₹)']), 0),
      monthlyRetainerAmount: parseNumberCell(getCol(row, headers, ['monthly fixed amount', 'monthly retainer']), 0),
      currency: getCol(row, headers, ['currency']) || 'INR',
      isClosed: getCol(row, headers, ['status']).toLowerCase() === 'closed',
      createdAt,
      ...(lastPaymentDate !== undefined ? { lastPaymentDate } : {}),
    });
  }

  return {
    format: 'workspace_clients',
    clients,
    workItems: [],
    invoices: [],
    matchedExistingClientsCount: 0,
    autoCreatedClientsCount: 0,
    errors,
  };
}

/**
 * Parses a Dashboard Workspace Work Items CSV, resolving or auto-creating clients.
 */
export function parseWorkspaceWorkItems(
  rows: string[][],
  headerRowIndex: number,
  existingClients: Client[],
): CsvImportParseResult {
  const headers = buildHeaderMap(rows[headerRowIndex]);
  const resolver = createClientResolver(existingClients);
  const workItems: WorkItem[] = [];
  const errors: CsvDateValidationError[] = [];

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (isEmptyRow(row)) continue;
    const rowNumber = i + 1;

    const description = getCol(row, headers, ['deliverable', 'description']);
    if (!description) continue;

    const dateIso = getCol(row, headers, ['date iso']);
    const dateReadable = getCol(row, headers, ['date']);
    const parsedDate = parseCsvDateColumns(dateIso, dateReadable);
    if (parsedDate === null) {
      errors.push({
        rowNumber,
        section: 'Work Items',
        rawDate: dateIso || dateReadable || '(empty)',
        reason: 'Missing or unparseable worklog date',
      });
      continue;
    }

    const client = resolver.resolve(
      getCol(row, headers, ['client id']),
      getCol(row, headers, ['client name']),
      '',
      parsedDate,
    );

    const rawSubClient = getCol(row, headers, ['sub-client', 'sub client']);
    const subClientName =
      rawSubClient && rawSubClient.toLowerCase() !== GENERAL_SUBCLIENT_SENTINEL ? rawSubClient : undefined;
    const invoiceId = getCol(row, headers, ['invoice id']) || undefined;
    const rawStatus = getCol(row, headers, ['status', 'invoiced status']).toLowerCase();
    const status: WorkItem['status'] = rawStatus === 'invoiced' || Boolean(invoiceId) ? 'Invoiced' : 'Uninvoiced';
    const rawApproval = getCol(row, headers, ['approval status']).toLowerCase() as NonNullable<WorkItem['approvalStatus']>;
    const approvalStatus = APPROVAL_STATUSES.has(rawApproval) ? rawApproval : undefined;
    const videoUrl = getCol(row, headers, ['video link', 'video url']) || '';

    workItems.push({
      id: getCol(row, headers, ['work item id', 'log id']) || generateUUID(),
      clientId: client.id,
      ...(subClientName ? { subClientName } : {}),
      description,
      quantity: parseNumberCell(getCol(row, headers, ['quantity']), 1) || 1,
      rate: parseNumberCell(getCol(row, headers, ['rate (inr)', 'rate (₹)', 'rate']), 0),
      date: parsedDate,
      status,
      ...(approvalStatus ? { approvalStatus } : {}),
      ...(invoiceId ? { invoiceId } : {}),
      videoUrl,
      createdAt: parsedDate,
    });
  }

  const stats = resolver.getStats();
  return {
    format: 'workspace_work_items',
    clients: resolver.getCreatedClients(),
    workItems,
    invoices: [],
    matchedExistingClientsCount: stats.matched,
    autoCreatedClientsCount: stats.created,
    errors,
  };
}

/**
 * Parses a Dashboard Workspace Invoices CSV, resolving or auto-creating clients.
 */
export function parseWorkspaceInvoices(
  rows: string[][],
  headerRowIndex: number,
  existingClients: Client[],
): CsvImportParseResult {
  const headers = buildHeaderMap(rows[headerRowIndex]);
  const resolver = createClientResolver(existingClients);
  const invoices: Invoice[] = [];
  const errors: CsvDateValidationError[] = [];

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (isEmptyRow(row)) continue;
    const rowNumber = i + 1;

    const invId = getCol(row, headers, ['invoice id']) || generateUUID();
    const clientName = getCol(row, headers, ['client name']);
    const rawAmount = getCol(row, headers, ['total amount (inr)', 'total amount (₹)', 'total amount']);
    if (!clientName && !rawAmount) continue;

    const dateIso = getCol(row, headers, ['date iso']);
    const dateReadable = getCol(row, headers, ['date']);
    const parsedDate = parseCsvDateColumns(dateIso, dateReadable);
    if (parsedDate === null) {
      errors.push({
        rowNumber,
        section: 'Invoices',
        rawDate: dateIso || dateReadable || '(empty)',
        reason: 'Missing or unparseable invoice date',
      });
      continue;
    }

    const paidIso = getCol(row, headers, ['paid date iso']);
    const paidReadable = getCol(row, headers, ['paid date']);
    let lastPaymentDate: number | undefined;
    if (isOptionalDatePresent(paidIso, paidReadable)) {
      const parsedPaid = parseCsvDateColumns(paidIso, paidReadable);
      if (parsedPaid === null) {
        errors.push({ rowNumber, section: 'Invoices', rawDate: paidIso || paidReadable, reason: 'Unparseable Paid Date' });
        continue;
      }
      lastPaymentDate = parsedPaid;
    }

    const clientEmail = getCol(row, headers, ['client email']);
    const client = resolver.resolve(getCol(row, headers, ['client id']), clientName, clientEmail, parsedDate);
    const invoiceNumber = getCol(row, headers, ['invoice number']) || undefined;
    const payeeUpiId = getCol(row, headers, ['payee upi id']) || undefined;
    const status: Invoice['status'] = getCol(row, headers, ['status']).toLowerCase() === 'paid' ? 'Paid' : 'Pending';

    invoices.push({
      id: invId,
      ...(invoiceNumber ? { invoiceNumber } : {}),
      clientId: client.id,
      clientName: clientName || client.name,
      ...(clientEmail ? { clientEmail } : {}),
      date: parsedDate,
      status,
      totalAmount: parseNumberCell(rawAmount, 0),
      reels: [],
      ...(lastPaymentDate !== undefined ? { lastPaymentDate } : {}),
      ...(payeeUpiId ? { payeeUpiId } : {}),
    });
  }

  const stats = resolver.getStats();
  return {
    format: 'workspace_invoices',
    clients: resolver.getCreatedClients(),
    workItems: [],
    invoices,
    matchedExistingClientsCount: stats.matched,
    autoCreatedClientsCount: stats.created,
    errors,
  };
}
