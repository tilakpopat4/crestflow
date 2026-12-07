import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import { Client, Invoice, WorkItem } from '../src/types';
import { buildClientReportCsv } from '../src/lib/csvExport';
import {
  buildClientsCsv,
  buildInvoicesCsv,
  buildWorkItemsCsv,
} from '../src/lib/workspaceExport';
import { parseCrestFlowCsvRows } from '../src/lib/csvImport';
import { parseCsvDateColumns, resolveTimestampMs } from '../src/lib/csvDateUtils';

function parseCsvMatrix(csv: string): string[][] {
  const parsed = Papa.parse<string[]>(csv, { skipEmptyLines: false });
  return parsed.data;
}

describe('End-to-End CSV Date Synchronization (Export -> Import Round-Trip)', () => {
  const clientCreatedMs = Date.parse('2025-01-15T09:30:00.000Z');
  const clientLastPayMs = Date.parse('2025-08-20T11:15:00.000Z');
  const workDate1Ms = Date.parse('2025-03-05T14:22:00.000Z');
  const workDate2Ms = Date.parse('2025-11-19T08:05:30.000Z');
  const invDate1Ms = Date.parse('2025-04-01T06:00:00.000Z');
  const invPaid1Ms = Date.parse('2025-04-03T16:45:00.000Z');
  const invDate2Ms = Date.parse('2025-12-05T10:00:00.000Z');

  const sampleClient: Client = {
    id: 'cli_aurora',
    name: 'Aurora Studios',
    phone: '+91 9876543210',
    email: 'billing@aurorastudios.in',
    currency: 'INR',
    paymentBasis: 'per_reel',
    defaultRate: 2500,
    monthlyRetainerAmount: 0,
    lastPaymentDate: clientLastPayMs,
    createdAt: clientCreatedMs,
  };

  const sampleWorkItems: WorkItem[] = [
    {
      id: 'wi_001',
      clientId: sampleClient.id,
      subClientName: 'SubBrand Alpha',
      description: 'Product Launch Reel Cut',
      quantity: 2,
      rate: 2500,
      date: workDate1Ms,
      status: 'Invoiced',
      approvalStatus: 'approved',
      invoiceId: 'inv_001',
      videoUrl: 'https://drive.google.com/file/d/abc123/view',
      createdAt: workDate1Ms,
    },
    {
      id: 'wi_002',
      clientId: sampleClient.id,
      description: 'Founder Podcast Teaser',
      quantity: 1,
      rate: 3000,
      date: workDate2Ms,
      status: 'Uninvoiced',
      approvalStatus: 'pending_review',
      videoUrl: 'https://youtu.be/xyz789',
      createdAt: workDate2Ms,
    },
  ];

  const sampleInvoices: Invoice[] = [
    {
      id: 'inv_001',
      invoiceNumber: 'INV-2025-001',
      clientId: sampleClient.id,
      clientName: sampleClient.name,
      clientEmail: sampleClient.email,
      date: invDate1Ms,
      status: 'Paid',
      totalAmount: 5000,
      lastPaymentDate: invPaid1Ms,
      payeeUpiId: 'creator@upi',
      reels: [],
    },
    {
      id: 'inv_002',
      invoiceNumber: 'INV-2025-002',
      clientId: sampleClient.id,
      clientName: sampleClient.name,
      clientEmail: sampleClient.email,
      date: invDate2Ms,
      status: 'Pending',
      totalAmount: 3000,
      payeeUpiId: 'creator@upi',
      reels: [],
    },
  ];

  it('1. Round-trips Per-Client Report CSV preserving exact timestamps and worklog metadata', () => {
    const csv = buildClientReportCsv(sampleClient, sampleWorkItems, sampleInvoices);
    assert.ok(csv.includes('Date ISO'), 'Per-client CSV must include Date ISO columns');
    assert.ok(csv.includes('Invoice ID'), 'Per-client CSV must include Invoice ID column');

    const result = parseCrestFlowCsvRows(parseCsvMatrix(csv));
    assert.equal(result.format, 'client_report');
    assert.equal(result.errors.length, 0);
    assert.equal(result.clients.length, 1);
    assert.equal(result.clients[0].phone, '+91 9876543210');
    assert.equal(result.clients[0].createdAt, clientCreatedMs);
    assert.equal(result.clients[0].lastPaymentDate, clientLastPayMs);

    assert.equal(result.workItems.length, 2);
    const wi1 = result.workItems.find((w) => w.id === 'wi_001')!;
    const wi2 = result.workItems.find((w) => w.id === 'wi_002')!;
    assert.equal(wi1.date, workDate1Ms);
    assert.equal(wi1.subClientName, 'SubBrand Alpha');
    assert.equal(wi1.invoiceId, 'inv_001');
    assert.equal(wi1.status, 'Invoiced');
    assert.equal(wi1.videoUrl, 'https://drive.google.com/file/d/abc123/view');

    assert.equal(wi2.date, workDate2Ms);
    assert.equal(wi2.subClientName, undefined);
    assert.equal(wi2.invoiceId, undefined);
    assert.equal(wi2.status, 'Uninvoiced');
    assert.equal(wi2.videoUrl, 'https://youtu.be/xyz789');

    assert.equal(result.invoices.length, 2);
    const inv1 = result.invoices.find((i) => i.id === 'inv_001')!;
    const inv2 = result.invoices.find((i) => i.id === 'inv_002')!;
    assert.equal(inv1.date, invDate1Ms);
    assert.equal(inv1.lastPaymentDate, invPaid1Ms);
    assert.equal(inv1.status, 'Paid');
    assert.equal(inv1.totalAmount, 5000);
    assert.equal(inv2.date, invDate2Ms);
    assert.equal(inv2.status, 'Pending');
  });

  it('2. Round-trips Dashboard Workspace CSVs (Clients, Work Items, Invoices) with exact dates and client matching', () => {
    const clientsCsv = buildClientsCsv([sampleClient]);
    const parsedClients = parseCrestFlowCsvRows(parseCsvMatrix(clientsCsv));
    assert.equal(parsedClients.format, 'workspace_clients');
    assert.equal(parsedClients.errors.length, 0);
    assert.equal(parsedClients.clients[0].createdAt, clientCreatedMs);
    assert.equal(parsedClients.clients[0].lastPaymentDate, clientLastPayMs);

    const workCsv = buildWorkItemsCsv(sampleWorkItems, [sampleClient]);
    const parsedWorkMatched = parseCrestFlowCsvRows(parseCsvMatrix(workCsv), [sampleClient]);
    assert.equal(parsedWorkMatched.format, 'workspace_work_items');
    assert.equal(parsedWorkMatched.errors.length, 0);
    assert.equal(parsedWorkMatched.autoCreatedClientsCount, 0);
    assert.equal(parsedWorkMatched.matchedExistingClientsCount, 1);
    assert.equal(parsedWorkMatched.workItems.length, 2);
    assert.equal(parsedWorkMatched.workItems[0].date, workDate1Ms);
    assert.equal(parsedWorkMatched.workItems[0].subClientName, 'SubBrand Alpha');
    assert.equal(parsedWorkMatched.workItems[0].invoiceId, 'inv_001');
    assert.equal(parsedWorkMatched.workItems[0].videoUrl, 'https://drive.google.com/file/d/abc123/view');
    assert.equal(parsedWorkMatched.workItems[1].date, workDate2Ms);

    // Importing workspace invoices with empty existingClients auto-creates the missing client once
    const invCsv = buildInvoicesCsv(sampleInvoices, [sampleClient]);
    const parsedInvAuto = parseCrestFlowCsvRows(parseCsvMatrix(invCsv), []);
    assert.equal(parsedInvAuto.format, 'workspace_invoices');
    assert.equal(parsedInvAuto.errors.length, 0);
    assert.equal(parsedInvAuto.autoCreatedClientsCount, 1);
    assert.equal(parsedInvAuto.clients.length, 1);
    assert.equal(parsedInvAuto.invoices.length, 2);
    assert.equal(parsedInvAuto.invoices[0].date, invDate1Ms);
    assert.equal(parsedInvAuto.invoices[0].lastPaymentDate, invPaid1Ms);
    assert.equal(parsedInvAuto.invoices[1].date, invDate2Ms);
    assert.equal(parsedInvAuto.invoices[0].clientId, parsedInvAuto.clients[0].id);
  });

  it('3. Handles Firestore Timestamp objects ({ seconds, nanoseconds } / .toMillis()), ISO strings, and createdAt fallback on export', () => {
    const tsFromMillis = { toMillis: () => workDate1Ms };
    const tsPlainSeconds = { seconds: Math.floor(workDate2Ms / 1000), nanoseconds: 500_000_000 };
    const isoDateStr = '2025-07-10T12:00:00.000Z';
    const fallbackCreatedMs = Date.parse('2025-02-14T09:00:00.000Z');

    assert.equal(resolveTimestampMs(tsFromMillis), workDate1Ms);
    assert.equal(resolveTimestampMs(tsPlainSeconds), Math.floor(workDate2Ms / 1000) * 1000 + 500);
    assert.equal(resolveTimestampMs(isoDateStr), Date.parse(isoDateStr));
    assert.equal(resolveTimestampMs(undefined, fallbackCreatedMs), fallbackCreatedMs);

    const mixedWorkItems = [
      { ...sampleWorkItems[0], id: 'wi_ts_fn', date: tsFromMillis as unknown as number },
      { ...sampleWorkItems[1], id: 'wi_ts_obj', date: tsPlainSeconds as unknown as number },
      { ...sampleWorkItems[1], id: 'wi_iso_str', date: isoDateStr as unknown as number },
      { ...sampleWorkItems[1], id: 'wi_fallback', date: undefined as unknown as number, createdAt: fallbackCreatedMs },
    ];
    const mixedInvoices = [
      { ...sampleInvoices[0], id: 'inv_ts_obj', date: tsPlainSeconds as unknown as number },
      { ...sampleInvoices[1], id: 'inv_fallback', date: undefined as unknown as number, createdAt: fallbackCreatedMs } as unknown as Invoice,
    ];

    const workCsv = buildWorkItemsCsv(mixedWorkItems, [sampleClient]);
    const workParsed = parseCrestFlowCsvRows(parseCsvMatrix(workCsv), [sampleClient]);
    assert.equal(workParsed.errors.length, 0);
    assert.equal(workParsed.workItems.find((w) => w.id === 'wi_ts_fn')!.date, workDate1Ms);
    assert.equal(
      workParsed.workItems.find((w) => w.id === 'wi_ts_obj')!.date,
      Math.floor(workDate2Ms / 1000) * 1000 + 500,
    );
    assert.equal(workParsed.workItems.find((w) => w.id === 'wi_iso_str')!.date, Date.parse(isoDateStr));
    assert.equal(workParsed.workItems.find((w) => w.id === 'wi_fallback')!.date, fallbackCreatedMs);

    const invCsv = buildInvoicesCsv(mixedInvoices, [sampleClient]);
    const invParsed = parseCrestFlowCsvRows(parseCsvMatrix(invCsv), [sampleClient]);
    assert.equal(invParsed.errors.length, 0);
    assert.equal(
      invParsed.invoices.find((i) => i.id === 'inv_ts_obj')!.date,
      Math.floor(workDate2Ms / 1000) * 1000 + 500,
    );
    assert.equal(invParsed.invoices.find((i) => i.id === 'inv_fallback')!.date, fallbackCreatedMs);
  });

  it('4. Accurately parses DD/MM/YYYY, DD-MM-YYYY, DD Mon YYYY, and prefers Date ISO when present', () => {
    const dmySlash = parseCsvDateColumns('', '05/12/2026');
    assert.ok(dmySlash !== null);
    assert.equal(new Date(dmySlash!).getFullYear(), 2026);
    assert.equal(new Date(dmySlash!).getMonth(), 11); // December (0-indexed)
    assert.equal(new Date(dmySlash!).getDate(), 5);

    const dmyDash = parseCsvDateColumns('', '19-03-2025');
    assert.ok(dmyDash !== null);
    assert.equal(new Date(dmyDash!).getFullYear(), 2025);
    assert.equal(new Date(dmyDash!).getMonth(), 2); // March
    assert.equal(new Date(dmyDash!).getDate(), 19);

    const dMonY = parseCsvDateColumns('', '05 Dec 2026');
    assert.ok(dMonY !== null);
    assert.equal(new Date(dMonY!).getFullYear(), 2026);
    assert.equal(new Date(dMonY!).getMonth(), 11);
    assert.equal(new Date(dMonY!).getDate(), 5);

    // Date ISO takes precedence over human-readable Date
    const exactIso = '2025-06-14T18:30:45.000Z';
    assert.equal(parseCsvDateColumns(exactIso, '05 Dec 2026'), Date.parse(exactIso));

    // Legacy Per-Client CSV using INVOICE HISTORY section and DD/MM/YYYY without Date ISO
    const legacyCsv = [
      '"CLIENT OVERVIEW"',
      '"Client ID","Client Name","Phone","Email","Default Reel Rate (₹)","Last Payment Date"',
      '"c_legacy","Legacy Brand","9999999999","legacy@test.com","1500","Not Set"',
      '',
      '"WORK HISTORY LOGS"',
      '"Log ID","Date","Sub-Client","Description","Quantity","Rate (₹)","Total Amount (₹)","Invoiced Status","Video Link"',
      '"w_leg_1","05/12/2026","Promo Sub","Legacy Cut","1","1500","1500","Uninvoiced","https://example.com/v1"',
      '',
      '"INVOICE HISTORY"',
      '"Invoice ID","Date","Status","Items/Reels Count","Total Amount (₹)"',
      '"inv_leg_1","05 Dec 2026","Paid","1","1500"',
    ].join('\n');

    const parsed = parseCrestFlowCsvRows(parseCsvMatrix(legacyCsv));
    assert.equal(parsed.errors.length, 0);
    assert.equal(parsed.workItems.length, 1);
    assert.equal(new Date(parsed.workItems[0].date).getFullYear(), 2026);
    assert.equal(new Date(parsed.workItems[0].date).getMonth(), 11);
    assert.equal(new Date(parsed.workItems[0].date).getDate(), 5);
    assert.equal(parsed.workItems[0].subClientName, 'Promo Sub');
    assert.equal(parsed.invoices.length, 1);
    assert.equal(new Date(parsed.invoices[0].date).getFullYear(), 2026);
    assert.equal(new Date(parsed.invoices[0].date).getMonth(), 11);
    assert.equal(new Date(parsed.invoices[0].date).getDate(), 5);
  });

  it('5. Blocks import with exact row-level errors instead of silently defaulting to Date.now()', () => {
    const badWorkCsv = [
      'Work Item ID,Date,Date ISO,Client Name,Sub-Client,Deliverable,Quantity,Rate (INR),Total (INR),Status,Approval Status,Invoice ID',
      'w_ok,05 Dec 2026,2026-12-05T10:00:00.000Z,Aurora Studios,,Valid Reel,1,2000,2000,Uninvoiced,,',
      'w_bad_1,31/02/2026,,Aurora Studios,,Impossible Date Reel,1,2000,2000,Uninvoiced,,',
      'w_bad_2,,,Aurora Studios,,Missing Date Reel,1,2000,2000,Uninvoiced,,',
      'w_bad_3,not-a-date,,Aurora Studios,,Garbage Date Reel,1,2000,2000,Uninvoiced,,',
    ].join('\n');

    const result = parseCrestFlowCsvRows(parseCsvMatrix(badWorkCsv), [sampleClient]);
    assert.equal(result.errors.length, 3);
    assert.deepEqual(
      result.errors.map((e) => e.rowNumber),
      [3, 4, 5],
      'Validation errors must report exact 1-indexed CSV row numbers',
    );
    assert.equal(result.workItems.length, 1);
    assert.equal(result.workItems[0].id, 'w_ok');
  });
});
