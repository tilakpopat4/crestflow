import React, { useState } from 'react';
import { X, Upload, FileType, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { Client } from '../types';
import { db } from '../firebase';
import { doc, writeBatch } from 'firebase/firestore';
import { sanitizePayload } from '../hooks/useFirestore';
import {
  CsvDateValidationError,
  CsvImportParseResult,
  parseCrestFlowCsvRows,
} from '../lib/csvImport';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | undefined;
  existingClients?: Client[];
  onImportSuccess: () => void;
}

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const FIRESTORE_BATCH_CHUNK = 400;

interface BatchWriteOp {
  collection: 'clients' | 'workItems' | 'invoices';
  id: string;
  payload: Record<string, unknown>;
}

function buildImportSummary(parsed: CsvImportParseResult): string {
  if (parsed.format === 'client_report') {
    const clientName = parsed.clients[0]?.name || 'client';
    return `Successfully imported ${clientName} with ${parsed.workItems.length} work log(s) and ${parsed.invoices.length} invoice(s).`;
  }
  if (parsed.format === 'workspace_clients') {
    return `Successfully imported ${parsed.clients.length} client(s).`;
  }
  const suffix =
    parsed.autoCreatedClientsCount > 0
      ? ` and auto-created ${parsed.autoCreatedClientsCount} missing client(s).`
      : '.';
  if (parsed.format === 'workspace_work_items') {
    return `Successfully imported ${parsed.workItems.length} work log(s)${suffix}`;
  }
  return `Successfully imported ${parsed.invoices.length} invoice(s)${suffix}`;
}

export default function CsvImportModal({
  isOpen,
  onClose,
  userId,
  existingClients = [],
  onImportSuccess,
}: CsvImportModalProps) {
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateErrors, setDateErrors] = useState<CsvDateValidationError[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const closeTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isImporting, onClose]);

  React.useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    if (!userId) {
      setError('You must be signed in to import CSV data.');
      inputEl.value = '';
      return;
    }

    setError(null);
    setDateErrors([]);
    setSuccessMsg(null);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a valid .csv file.');
      inputEl.value = '';
      return;
    }

    if (file.size > MAX_CSV_BYTES) {
      setError('CSV file exceeds the 5 MB upload limit.');
      inputEl.value = '';
      return;
    }

    setIsImporting(true);

    try {
      const { default: Papa } = await import('papaparse');
      const parsedFile = await new Promise<string[][]>((resolve, reject) => {
        Papa.parse(file, {
          complete: (results) => resolve((results.data as string[][]) || []),
          error: (err) => reject(err),
        });
      });

      const parsed = parseCrestFlowCsvRows(parsedFile, existingClients);

      if (parsed.errors.length > 0) {
        setDateErrors(parsed.errors);
        setError(
          `Import blocked: ${parsed.errors.length} row(s) have a missing or unparseable date. Fix the date values below and re-upload so no records are overwritten with today's date.`,
        );
        return;
      }

      if (
        parsed.clients.length === 0 &&
        parsed.workItems.length === 0 &&
        parsed.invoices.length === 0
      ) {
        setError('No importable client, work log, or invoice rows were found in this CSV.');
        return;
      }

      const ops: BatchWriteOp[] = [
        ...parsed.clients.map((client) => ({
          collection: 'clients' as const,
          id: client.id,
          payload: sanitizePayload({ ...client, userId }),
        })),
        ...parsed.workItems.map((item) => ({
          collection: 'workItems' as const,
          id: item.id,
          payload: sanitizePayload({ ...item, userId }),
        })),
        ...parsed.invoices.map((inv) => ({
          collection: 'invoices' as const,
          id: inv.id,
          payload: sanitizePayload({ ...inv, userId }),
        })),
      ];

      for (let i = 0; i < ops.length; i += FIRESTORE_BATCH_CHUNK) {
        const chunk = ops.slice(i, i + FIRESTORE_BATCH_CHUNK);
        const batch = writeBatch(db);
        chunk.forEach((op) => {
          batch.set(doc(db, op.collection, op.id), op.payload, { merge: true });
        });
        await batch.commit();
      }

      setSuccessMsg(buildImportSummary(parsed));
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = window.setTimeout(() => {
        onImportSuccess();
        onClose();
      }, 1800);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred while importing the CSV.';
      setError(message);
    } finally {
      setIsImporting(false);
      inputEl.value = '';
    }
  };

  return (
    <div
      onClick={() => { if (!isImporting) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Import CSV Data"
      className="fixed inset-0 bg-bg-app flex items-center justify-center z-[9999] p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-bg-surface-raised rounded-xl max-w-md w-full overflow-hidden border border-border-default text-text-primary animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex justify-between items-center p-5 border-b border-border-default">
          <h3 className="text-base sm:text-lg font-bold text-text-primary flex items-center gap-2">
            <FileType size={18} className="text-accent-critical" />
            Import CSV Data
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer border-0 bg-transparent"
            disabled={isImporting}
            aria-label="Close import modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-text-secondary leading-relaxed">
            Upload a Per-Client Report CSV or a Dashboard Workspace CSV (Clients, Work Items, or Invoices). Original dates are strictly validated and preserved.
          </p>

          {error && (
            <div className="p-3 bg-bg-surface text-accent-critical border border-input-border-error text-xs font-medium rounded-lg space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {dateErrors.length > 0 && (
                <ul className="max-h-36 overflow-y-auto space-y-1 pl-6 list-disc text-[11px] text-text-primary font-normal">
                  {dateErrors.map((item, idx) => (
                    <li key={`${item.rowNumber}-${idx}`}>
                      Row {item.rowNumber} ({item.section}): &quot;{item.rawDate}&quot; — {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-bg-surface text-text-primary border border-border-default text-xs font-medium rounded-lg flex items-start gap-2">
              <CheckCircle2 size={16} className="text-accent-critical shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <label className="block">
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                isImporting
                  ? 'border-border-default bg-bg-surface cursor-not-allowed'
                  : 'border-border-default bg-bg-surface hover:border-border-strong'
              }`}
            >
              {isImporting ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 size={28} className="text-accent-critical animate-spin" />
                  <span className="text-xs font-semibold text-text-secondary">Validating &amp; importing file...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-11 h-11 bg-bg-surface-raised border border-border-default rounded-xl flex items-center justify-center">
                    <Upload size={18} className="text-accent-critical" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-text-primary block">Click to upload CSV</span>
                    <span className="text-[11px] text-text-secondary">
                      Supports Client Reports and Workspace CSV exports
                    </span>
                  </div>
                </div>
              )}
            </div>
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleFileUpload}
              disabled={isImporting}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

