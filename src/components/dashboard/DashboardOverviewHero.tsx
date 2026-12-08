import type { RefObject } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { DownloadCloud, Lock, Plus, UploadCloud } from 'lucide-react';
import './dashboard-hero-kpi.css';

interface DashboardOverviewHeroProps {
  isExploring: boolean;
  canWrite: boolean;
  hasLegacyLocalData: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onMigrateLocalData: () => void;
  onExportCsv: () => void;
  onTriggerImport: () => void;
  onImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onNavigateToInvoices?: () => void;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function RiseHeading({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const words = text.split(' ');
  let idx = 0;

  if (reduced) {
    return (
      <h1 className="cf-dash-hero-title text-2xl sm:text-3xl md:text-[2.25rem] font-normal leading-[1.06] tracking-[-0.02em] text-text-primary">
        {text}
      </h1>
    );
  }

  return (
    <h1
      aria-label={text}
      className="cf-dash-hero-title text-2xl sm:text-3xl md:text-[2.25rem] font-normal leading-[1.06] tracking-[-0.02em] text-text-primary"
    >
      {words.map((word, wi) => (
        <span key={wi} aria-hidden="true">
          {wi > 0 ? ' ' : null}
          <span className="inline-block overflow-hidden pb-[0.06em] -mb-[0.06em] align-top">
            {[...word].map((ch, ci) => {
              const delay = 0.03 + idx++ * 0.022;
              return (
                <motion.span
                  key={ci}
                  className="inline-block"
                  initial={{ y: '112%' }}
                  animate={{ y: '0%' }}
                  transition={{ duration: 0.72, ease: EASE_OUT, delay }}
                >
                  {ch}
                </motion.span>
              );
            })}
          </span>
        </span>
      ))}
    </h1>
  );
}

/**
 * Dashboard Element 1 (Top Header): Hero serif heading, sans subheading, and Allo G2 action pills.
 */
export function DashboardOverviewHero({
  isExploring,
  canWrite,
  hasLegacyLocalData,
  fileInputRef,
  onMigrateLocalData,
  onExportCsv,
  onTriggerImport,
  onImportFile,
  onNavigateToInvoices,
}: DashboardOverviewHeroProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap mb-1">
          <span className="cf-dash-hero-sub text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">
            Financial Overview
          </span>
          {isExploring && (
            <span className="cf-dash-chip cf-dash-allo-inside px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em]">
              Sample data
            </span>
          )}
        </div>
        <RiseHeading text="Dashboard" />
        <p className="cf-dash-hero-sub mt-1.5 text-sm text-text-secondary">
          Settled earnings, active receivables, and invoices issued this month.
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {hasLegacyLocalData ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onMigrateLocalData}
            className="cf-dash-action-pill cf-dash-allo-inside inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-medium cursor-pointer"
          >
            {!canWrite ? <Lock size={12} /> : <UploadCloud size={13} />}
            <span className="hidden min-[380px]:inline">Migrate</span>
          </motion.button>
        ) : null}

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onExportCsv}
          className="cf-dash-action-pill cf-dash-allo-inside inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-medium cursor-pointer"
        >
          <DownloadCloud size={13} strokeWidth={1.75} />
          Export CSV
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onTriggerImport}
          className="cf-dash-action-pill cf-dash-allo-inside inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-medium cursor-pointer"
        >
          {!canWrite ? <Lock size={12} /> : <UploadCloud size={13} strokeWidth={1.75} />}
          Import
        </motion.button>

        {onNavigateToInvoices && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onNavigateToInvoices}
            className="cf-dash-action-pill-primary cf-dash-allo-inside inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium cursor-pointer"
          >
            <Plus size={14} strokeWidth={2} />
            Issue Invoice
          </motion.button>
        )}

        <input type="file" accept=".json" ref={fileInputRef} onChange={onImportFile} className="hidden" />
      </div>
    </div>
  );
}

export default DashboardOverviewHero;
