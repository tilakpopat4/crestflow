import { Client, Invoice, WorkItem } from '../types';
import { formatInvoiceNumber } from './invoiceUtils';
import {
  formatIsoCsvDate,
  formatReadableCsvDate,
  resolveTimestampMs,
  TimestampLike,
} from './csvDateUtils';

function escapeCsvCell(val: string | number | boolean | undefined | null): string {
  if (val === undefined || val === null) return '""';
  const raw = String(val);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

function getRecordCreatedAt(record: unknown): TimestampLike {
  if (record && typeof record === 'object' && 'createdAt' in record) {
    return (record as { createdAt?: TimestampLike }).createdAt;
  }
  return undefined;
}

/**
 * Builds the per-client CSV report string containing CLIENT OVERVIEW,
 * FINANCIAL SUMMARY, WORK HISTORY LOGS, and INVOICES SUMMARY sections
 * with both human-readable Date and unambiguous Date ISO columns.
 */
export function buildClientReportCsv(
  client: Client,
  clientWorkItems: WorkItem[],
  clientInvoices: Invoice[],
): string {
  const rows: string[] = [];

  // 1. Title & Date
  rows.push(['CLIENT WORK HISTORY & INVOICE SUMMARY REPORT'].map(escapeCsvCell).join(','));
  rows.push([`Generated On: ${new Date().toLocaleString('en-IN')}`].map(escapeCsvCell).join(','));
  rows.push('');

  // 2. Client Overview Header
  rows.push(['CLIENT OVERVIEW'].map(escapeCsvCell).join(','));
  rows.push([
    'Client ID',
    'Client Name',
    'Phone',
    'Email',
    'Default Reel Rate (₹)',
    'Last Payment Date',
    'Last Payment Date ISO',
    'Created Date',
    'Created ISO',
  ].map(escapeCsvCell).join(','));
  rows.push([
    client.id,
    client.name,
    client.phone,
    client.email || 'N/A',
    client.defaultRate,
    formatReadableCsvDate(client.lastPaymentDate as TimestampLike, undefined, 'en-IN') || 'Not Set',
    formatIsoCsvDate(client.lastPaymentDate as TimestampLike),
    formatReadableCsvDate(client.createdAt as TimestampLike, undefined, 'en-IN'),
    formatIsoCsvDate(client.createdAt as TimestampLike),
  ].map(escapeCsvCell).join(','));

  rows.push('');

  // 3. Financial Summary
  const totalWorkItems = clientWorkItems.length;
  const totalWorkAmount = clientWorkItems.reduce((acc, item) => acc + (Number(item.quantity) || 0) * (Number(item.rate) || 0), 0);
  const totalInvoiced = clientInvoices.reduce((acc, inv) => acc + (Number(inv.totalAmount) || 0), 0);
  const paidInvoiced = clientInvoices.filter((i) => i.status === 'Paid').reduce((acc, inv) => acc + (Number(inv.totalAmount) || 0), 0);
  const pendingInvoiced = totalInvoiced - paidInvoiced;

  rows.push(['FINANCIAL SUMMARY'].map(escapeCsvCell).join(','));
  rows.push(['Total Work Logs', 'Total Work Value (₹)', 'Total Invoices', 'Total Invoiced (₹)', 'Paid Amount (₹)', 'Pending Balance (₹)'].map(escapeCsvCell).join(','));
  rows.push([
    totalWorkItems,
    totalWorkAmount,
    clientInvoices.length,
    totalInvoiced,
    paidInvoiced,
    pendingInvoiced,
  ].map(escapeCsvCell).join(','));

  rows.push('');

  // 4. Work History Logs
  rows.push(['WORK HISTORY LOGS'].map(escapeCsvCell).join(','));
  rows.push([
    'Log ID',
    'Date',
    'Date ISO',
    'Sub-Client',
    'Description',
    'Quantity',
    'Rate (₹)',
    'Total Amount (₹)',
    'Invoiced Status',
    'Invoice ID',
    'Video Link',
  ].map(escapeCsvCell).join(','));

  if (clientWorkItems.length === 0) {
    rows.push(['No work logs recorded for this client.'].map(escapeCsvCell).join(','));
  } else {
    const sortedWork = [...clientWorkItems].sort((a, b) => {
      const tsB = resolveTimestampMs(b.date as TimestampLike, getRecordCreatedAt(b)) ?? 0;
      const tsA = resolveTimestampMs(a.date as TimestampLike, getRecordCreatedAt(a)) ?? 0;
      return tsB - tsA;
    });
    sortedWork.forEach((item) => {
      const fallbackCreatedAt = getRecordCreatedAt(item);
      const isInvoiced = item.status === 'Invoiced' || Boolean(item.invoiceId);
      const qty = Number(item.quantity) || 1;
      const rate = Number(item.rate) || 0;
      rows.push([
        item.id,
        formatReadableCsvDate(item.date as TimestampLike, fallbackCreatedAt, 'en-IN'),
        formatIsoCsvDate(item.date as TimestampLike, fallbackCreatedAt),
        item.subClientName || 'General / Direct Client',
        item.description,
        qty,
        rate,
        qty * rate,
        isInvoiced ? 'Invoiced' : 'Uninvoiced',
        item.invoiceId || '',
        item.videoUrl || '',
      ].map(escapeCsvCell).join(','));
    });
  }

  rows.push('');

  // 5. Invoices Summary
  rows.push(['INVOICES SUMMARY'].map(escapeCsvCell).join(','));
  rows.push([
    'Invoice ID',
    'Invoice Number',
    'Date',
    'Date ISO',
    'Status',
    'Items/Reels Count',
    'Total Amount (₹)',
    'Paid Date',
    'Paid Date ISO',
  ].map(escapeCsvCell).join(','));

  if (clientInvoices.length === 0) {
    rows.push(['No invoices generated for this client.'].map(escapeCsvCell).join(','));
  } else {
    const sortedInvoices = [...clientInvoices].sort((a, b) => {
      const tsB = resolveTimestampMs(b.date as TimestampLike, getRecordCreatedAt(b)) ?? 0;
      const tsA = resolveTimestampMs(a.date as TimestampLike, getRecordCreatedAt(a)) ?? 0;
      return tsB - tsA;
    });
    sortedInvoices.forEach((inv) => {
      const fallbackCreatedAt = getRecordCreatedAt(inv);
      rows.push([
        inv.id,
        formatInvoiceNumber(inv, clientInvoices),
        formatReadableCsvDate(inv.date as TimestampLike, fallbackCreatedAt, 'en-IN') || 'N/A',
        formatIsoCsvDate(inv.date as TimestampLike, fallbackCreatedAt),
        inv.status,
        inv.reels ? inv.reels.length : 0,
        inv.totalAmount,
        formatReadableCsvDate(inv.lastPaymentDate as TimestampLike, undefined, 'en-IN'),
        formatIsoCsvDate(inv.lastPaymentDate as TimestampLike),
      ].map(escapeCsvCell).join(','));
    });
  }

  return rows.join('\n');
}

/**
 * Triggers a browser download of the per-client CSV report.
 */
export function exportClientCSV(client: Client, clientWorkItems: WorkItem[], clientInvoices: Invoice[]): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const csvString = buildClientReportCsv(client, clientWorkItems, clientInvoices);
  const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const sanitizedName = client.name.replace(/[^a-zA-Z0-9_\-]/g, '_');
  link.setAttribute('href', url);
  link.setAttribute('download', `${sanitizedName}_Work_History_Invoice_Summary.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

