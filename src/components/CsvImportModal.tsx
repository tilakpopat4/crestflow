import React, { useCallback, useEffect, useState } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Client } from '../types';
import { db } from '../firebase';
import { doc, writeBatch } from 'firebase/firestore';
import { sanitizePayload } from '../hooks/useFirestore';
import {
  CsvDateValidationError,
  CsvImportParseResult,
  parseCrestFlowCsvRows,
} from '../lib/csvImport';
import './clients/client-card-g2.css';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | undefined;
  existingClients?: Client[];
  onImportSuccess: () => void;
}

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const FIRESTORE_BATCH_CHUNK = 400;
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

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
  const shouldReduceMotion = useReducedMotion();
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateErrors, setDateErrors] = useState<CsvDateValidationError[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setIsDragging(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isImporting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isImporting, onClose]);

  const processFile = useCallback(
    async (file: File | undefined, inputEl?: HTMLInputElement) => {
      if (!file || !userId) return;

      setError(null);
      setDateErrors([]);
      setSuccessMsg(null);

      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError('Please select a valid .csv file.');
        if (inputEl) inputEl.value = '';
        return;
      }

      if (file.size > MAX_CSV_BYTES) {
        setError('CSV file exceeds the 5 MB upload limit.');
        if (inputEl) inputEl.value = '';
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
        setTimeout(() => {
          onImportSuccess();
          onClose();
        }, 1800);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'An error occurred while importing the CSV.';
        setError(message);
      } finally {
        setIsImporting(false);
        if (inputEl) inputEl.value = '';
      }
    },
    [existingClients, onClose, onImportSuccess, userId],
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    void processFile(e.target.files?.[0], e.target);
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (!isImporting && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isImporting) return;
    void processFile(e.dataTransfer.files?.[0]);
  };

  const dropzoneState = isImporting ? 'importing' : successMsg ? 'success' : 'idle';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="csv-import-backdrop"
          onClick={() => {
            if (!isImporting) onClose();
          }}
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="fixed inset-0 bg-[#111111]/45 backdrop-blur-[2px] flex items-center justify-center z-[9999] p-4 select-none cursor-pointer"
        >
          <motion.div
            key="csv-import-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="csv-import-modal-title"
            onClick={(e) => e.stopPropagation()}
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="cf-client-form-dialog max-w-md w-full overflow-hidden p-5 sm:p-6 space-y-5 cursor-default"
          >
            <div className="flex justify-between items-center border-b border-border-default/60 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="cf-client-action-bubble w-9 h-9 flex items-center justify-center text-text-primary pointer-events-none">
                  <FileSpreadsheet size={16} />
                </div>
                <h3
                  id="csv-import-modal-title"
                  className="text-base sm:text-lg font-bold tracking-[-0.02em] text-text-primary"
                >
                  Import CSV Data
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cf-client-action-bubble p-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                disabled={isImporting}
                aria-label="Close import modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-text-secondary leading-relaxed">
                Upload a Per-Client Report CSV or a Dashboard Workspace CSV (Clients, Work Items, or Invoices). Original dates are strictly validated and preserved.
              </p>

              <AnimatePresence initial={false}>
                {error && (
                  <motion.div
                    key="csv-error"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="cf-client-form-section p-3.5 text-accent-critical ring-1 ring-inset ring-input-border-error/60 text-xs font-medium space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                    {dateErrors.length > 0 && (
                      <ul className="max-h-36 overflow-y-auto space-y-1 pl-5 list-disc text-[11px] text-text-primary font-normal tabular-nums">
                        {dateErrors.map((item, idx) => (
                          <li key={`${item.rowNumber}-${idx}`}>
                            Row {item.rowNumber} ({item.section}): &quot;{item.rawDate}&quot; — {item.reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <label
                className="block"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <motion.div
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { scale: isDragging ? 1.012 : 1 }
                  }
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className={`cf-client-form-section relative overflow-hidden p-8 text-center transition-all duration-200 ${
                    isImporting
                      ? 'cursor-not-allowed'
                      : isDragging
                        ? 'cursor-copy ring-1.5 ring-inset ring-text-primary/65 bg-bg-surface'
                        : 'cursor-pointer ring-1 ring-inset ring-dashed ring-border-strong/70 hover:ring-text-primary/45'
                  }`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {dropzoneState === 'importing' && (
                      <motion.div
                        key="state-importing"
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="flex flex-col items-center gap-3.5"
                      >
                        <div className="cf-client-form-segment-active w-12 h-12 flex items-center justify-center">
                          <Loader2
                            size={20}
                            className={`text-text-primary ${shouldReduceMotion ? '' : 'animate-spin'}`}
                          />
                        </div>
                        <div className="space-y-2 w-full max-w-[200px]">
                          <span className="text-xs font-semibold text-text-primary block">
                            Validating &amp; importing file...
                          </span>
                          <div className="h-1 w-full rounded-full bg-border-default/80 overflow-hidden">
                            <motion.div
                              className="h-full w-1/2 rounded-full bg-text-primary"
                              initial={shouldReduceMotion ? false : { x: '-100%' }}
                              animate={shouldReduceMotion ? { x: '0%' } : { x: '200%' }}
                              transition={
                                shouldReduceMotion
                                  ? { duration: 0 }
                                  : {
                                      duration: 1.05,
                                      ease: 'easeInOut',
                                      repeat: Infinity,
                                    }
                              }
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {dropzoneState === 'success' && (
                      <motion.div
                        key="state-success"
                        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                        transition={{ duration: 0.22, ease: EASE_OUT }}
                        className="flex flex-col items-center gap-3"
                      >
                        <div className="cf-client-form-segment-active w-12 h-12 flex items-center justify-center">
                          <CheckCircle2 size={21} className="text-[#2DD4A0]" />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-text-primary block">
                            Import Complete
                          </span>
                          <span className="text-[11px] text-text-secondary block leading-relaxed">
                            {successMsg}
                          </span>
                        </div>
                      </motion.div>
                    )}

                    {dropzoneState === 'idle' && (
                      <motion.div
                        key="state-idle"
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="flex flex-col items-center gap-3"
                      >
                        <motion.div
                          animate={
                            shouldReduceMotion
                              ? undefined
                              : { y: isDragging ? -3 : 0 }
                          }
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="cf-client-form-segment-active w-12 h-12 flex items-center justify-center text-text-primary"
                        >
                          <Upload size={18} />
                        </motion.div>
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-text-primary block">
                            {isDragging ? 'Drop CSV to import' : 'Click or drop CSV file'}
                          </span>
                          <span className="text-[11px] text-text-secondary block">
                            Supports Client Reports and Workspace CSV exports
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={isImporting}
                />
              </label>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

