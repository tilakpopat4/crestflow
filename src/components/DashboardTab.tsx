import React, { useState, useMemo } from 'react';
import { Invoice, WorkItem, Client, UserProfile } from '../types';
import { StickyNote as StickyNoteIcon, FileText, Award } from 'lucide-react';
import { User } from 'firebase/auth';
import { useFirestore } from '../hooks/useFirestore';
import { useAccess } from '../hooks/useAccess';
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from '../data/sampleWorkspaceData';
import { trackAccessEvent } from '../lib/analytics';
import {
  buildClientsCsv,
  buildInvoicesCsv,
  buildWorkItemsCsv,
  downloadExportFile,
} from '../lib/workspaceExport';
import StickyNotesWidget from './StickyNotesWidget';
import PaymentDateModal from './PaymentDateModal';
import AISummarizer from './AISummarizer';
import { calculateWorkJourney } from '../lib/anniversary';
import RevenueComparisonChart from './dashboard/RevenueComparisonChart';
import DashboardRecentInvoices from './dashboard/DashboardRecentInvoices';
import DashboardMilestoneBanner from './dashboard/DashboardMilestoneBanner';
import { formatInvoiceNumber } from '../lib/invoiceUtils';
import { usePaymentDueNotifier } from '../hooks/usePaymentDueNotifier';
import { DashboardSkeleton } from './skeletons';
import { useAiSummarizerConfig } from '../lib/aiConfig';
import { DashboardOverviewHero } from './dashboard/DashboardOverviewHero';
import { DashboardKpiGrid } from './dashboard/DashboardKpiGrid';
import { useDashboardBackup } from '../hooks/useDashboardBackup';

// Theme tokens reference for dashboard charts: semantic tokens (bg-bg-surface-raised, border-border-default)
interface DashboardTabProps {
  user: User | null;
  profile?: UserProfile | null;
  onNavigateToClients?: () => void;
  onNavigateToWork?: () => void;
  onNavigateToInvoices?: () => void;
  onEditProfile?: () => void;
}

export default function DashboardTab({
  user,
  profile,
  onNavigateToClients,
  onNavigateToWork,
  onNavigateToInvoices,
  onEditProfile,
}: DashboardTabProps) {
  const access = useAccess();
  const isExploring = access.state === 'none';
  const liveUid = !isExploring ? user?.uid : undefined;

  const { data: fsClients, addOrUpdateItem: updateClient } = useFirestore<Client>('clients', liveUid);
  const { data: fsInvoices, loading: fsLoading, addOrUpdateItem, removeItem, batchReplaceAll } = useFirestore<Invoice>('invoices', liveUid);
  const { batchReplaceAll: batchReplaceClients } = useFirestore<any>('clients', liveUid);
  const { data: fsWorkItems, addOrUpdateItem: updateWorkItem } = useFirestore<WorkItem>('workItems', liveUid);

  const clients = isExploring ? SAMPLE_CLIENTS : fsClients;
  const invoices = isExploring ? SAMPLE_INVOICES : fsInvoices;
  const workItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkItems;
  const loading = isExploring ? false : fsLoading;

  const [activeWorkspaceTool, setActiveWorkspaceTool] = useState<'none' | 'notes' | 'ai' | 'milestones'>('none');
  const { isEnabled: isAiEnabled } = useAiSummarizerConfig();
  const journey = calculateWorkJourney(profile?.freelanceStartDate);
  const [paymentModalState, setPaymentModalState] = useState<{ invoiceId: string | null; isOpen: boolean }>({ invoiceId: null, isOpen: false });

  const { fileInputRef, handleImport, migrateLocalData } = useDashboardBackup({
    invoices,
    batchReplaceClients,
    batchReplaceAllInvoices: batchReplaceAll,
  });

  const handleExportCsvFiles = () => {
    trackAccessEvent('export_clicked', { format: 'csv', source: 'dashboard' });
    const s = new Date().toISOString().slice(0, 10);
    [
      [`crestflow-clients-${s}.csv`, buildClientsCsv(clients)],
      [`crestflow-work-items-${s}.csv`, buildWorkItemsCsv(workItems, clients)],
      [`crestflow-invoices-${s}.csv`, buildInvoicesCsv(invoices, clients)],
    ].forEach(([name, csv]) => downloadExportFile(name, csv, 'text/csv;charset=utf-8'));
  };

  usePaymentDueNotifier(user, clients, invoices, workItems);

  const metrics = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth(), currentYear = now.getFullYear();
    let totalEarned = 0, totalInvoicesThisMonth = 0;

    invoices.forEach((inv) => {
      const invDate = new Date(inv.date);
      if (invDate.getMonth() === currentMonth && invDate.getFullYear() === currentYear) totalInvoicesThisMonth++;
      if (inv.status === 'Paid') {
        const amount = Number(inv.totalAmount) || 0;
        const paymentDate = inv.lastPaymentDate ? new Date(inv.lastPaymentDate) : invDate;
        if (paymentDate.getMonth() === currentMonth && paymentDate.getFullYear() === currentYear) {
          totalEarned += amount;
        }
      }
    });

    const totalDue = invoices
      .filter((inv) => inv.status === 'Pending' && !clients.find((c) => c.id === inv.clientId || c.name === inv.clientName)?.isClosed)
      .reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);

    const overdueAmount = invoices
      .filter((inv) => {
        if (inv.status !== 'Pending') return false;
        const clientObj = clients.find((c) => c.id === inv.clientId || c.name === inv.clientName);
        return !clientObj?.isClosed && now.getTime() > new Date(inv.date).getTime() + (Number(clientObj?.paymentCycleDays) || 30) * 86400000;
      })
      .reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);

    return { totalEarned, totalDue, overdueAmount, totalInvoicesThisMonth };
  }, [invoices, clients]);

  const toggleInvoiceStatus = (id: string) => {
    if (!access.requireAccess('create_invoice', 'Update invoice payment status and record settlements.')) return;
    if (invoices.find((i) => i.id === id)) setPaymentModalState({ invoiceId: id, isOpen: true });
  };

  const handleConfirmPaymentDate = async (invoiceId: string, timestamp: number | null) => {
    if (!access.requireAccess('create_invoice', 'Update invoice payment status and record settlements.')) return;
    const inv = invoices.find((i) => i.id === invoiceId);
    if (inv) {
      const nextStatus = timestamp ? 'Paid' : 'Pending';
      await addOrUpdateItem({ ...inv, status: nextStatus, lastPaymentDate: timestamp || undefined });
      if (nextStatus === 'Paid') {
        const c = clients.find((item) => item.id === inv.clientId || item.name === inv.clientName);
        if (c) await updateClient({ ...c, lastPaymentDate: timestamp || Date.now() });
      }
    }
    setPaymentModalState({ invoiceId: null, isOpen: false });
  };

  const deleteInvoice = async (id: string) => {
    if (!access.requireAccess('create_invoice', 'Modify or delete existing invoices.')) return;
    if (!confirm('Are you sure you want to delete this invoice record?')) return;
    try {
      const linkedWork = workItems.filter((w) => w.invoiceId === id);
      for (const item of linkedWork) {
        await updateWorkItem({ ...item, invoiceId: undefined, status: 'Uninvoiced' });
      }
      await removeItem(id);
    } catch (err: any) {
      alert('Failed to reset work items: ' + (err?.message || String(err)));
    }
  };

  const recentInvoices = useMemo(() => {
    return invoices
      .filter((inv) => !clients.find((c) => c.id === inv.clientId || c.name === inv.clientName)?.isClosed)
      .sort((a, b) => b.date - a.date);
  }, [invoices, clients]);

  if (loading) return <DashboardSkeleton />;

  const modalInv = invoices.find((i) => i.id === paymentModalState.invoiceId);

  return (
    <div className="p-4 md:p-8 lg:px-12 lg:py-8 max-w-7xl mx-auto space-y-6 w-full min-w-0">
      <DashboardOverviewHero
        isExploring={isExploring}
        canWrite={access.canWrite}
        hasLegacyLocalData={Boolean(localStorage.getItem('clients') || localStorage.getItem('monthlyWork'))}
        fileInputRef={fileInputRef}
        onMigrateLocalData={() => {
          if (!access.requireAccess('manage_onboarding', 'Migrate legacy local backups into your cloud workspace.')) return;
          void migrateLocalData();
        }}
        onExportCsv={handleExportCsvFiles}
        onTriggerImport={() => {
          if (!access.requireAccess('manage_onboarding', 'Import backup JSON into your active workspace.')) return;
          fileInputRef.current?.click();
        }}
        onImportFile={handleImport}
        onNavigateToInvoices={onNavigateToInvoices}
      />

      {/* Metric Cards: Total Earned This Month, Total Due, Overdue Amount, Invoices Issued */}
      <DashboardKpiGrid metrics={metrics} onNavigateToInvoices={onNavigateToInvoices} />

      <div className="cf-dash-surface-card p-6 sm:p-8 flex flex-col min-w-0">
        <RevenueComparisonChart invoices={invoices} freelanceStartDate={profile?.freelanceStartDate} workItems={workItems} onNavigateToInvoices={onNavigateToInvoices} />
      </div>

      <DashboardRecentInvoices recentInvoices={recentInvoices} toggleInvoiceStatus={toggleInvoiceStatus} deleteInvoice={deleteInvoice} onNavigateToInvoices={onNavigateToInvoices} />

      <div className="bg-bg-surface border border-border-default p-5 sm:p-6 rounded-[12px]">
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${activeWorkspaceTool !== 'none' ? 'mb-4' : ''}`}>
          <div>
            <span className="cf-editorial-label opacity-65 block mb-0.5">Utilities</span>
            <h3 className="font-sans text-base sm:text-lg font-semibold tracking-[-0.02em] text-text-primary">Workspace Tools</h3>
          </div>
          <div className="inline-flex gap-1 p-1 bg-bg-app border border-border-default rounded-[8px] shrink-0 self-start sm:self-auto flex-wrap">
            <button type="button" onClick={() => setActiveWorkspaceTool((p) => (p === 'notes' ? 'none' : 'notes'))} className={`px-3 py-1.5 rounded-[6px] text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${activeWorkspaceTool === 'notes' ? 'bg-pill-active-bg text-pill-active-fg font-medium' : 'bg-transparent text-pill-inactive-fg font-normal hover:bg-pill-hover-bg hover:text-pill-hover-fg'}`}>
              <StickyNoteIcon size={13} strokeWidth={1.5} /> Notes
            </button>
            {isAiEnabled && (
              <button type="button" onClick={() => setActiveWorkspaceTool((p) => (p === 'ai' ? 'none' : 'ai'))} className={`px-3 py-1.5 rounded-[6px] text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${activeWorkspaceTool === 'ai' ? 'bg-pill-active-bg text-pill-active-fg font-medium' : 'bg-transparent text-pill-inactive-fg font-normal hover:bg-pill-hover-bg hover:text-pill-hover-fg'}`}>
                <FileText size={13} strokeWidth={1.5} /> AI Summarizer
              </button>
            )}
            {journey && (
              <button type="button" onClick={() => setActiveWorkspaceTool((p) => (p === 'milestones' ? 'none' : 'milestones'))} className={`px-3 py-1.5 rounded-[6px] text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${activeWorkspaceTool === 'milestones' ? 'bg-pill-active-bg text-pill-active-fg font-medium' : 'bg-transparent text-pill-inactive-fg font-normal hover:bg-pill-hover-bg hover:text-pill-hover-fg'}`}>
                <Award size={13} strokeWidth={1.5} /> Milestones
              </button>
            )}
          </div>
        </div>
        {activeWorkspaceTool === 'notes' && <div className="animate-in fade-in duration-200"><StickyNotesWidget user={user} clients={clients} /></div>}
        {isAiEnabled && activeWorkspaceTool === 'ai' && (
          <div className="animate-in fade-in duration-200">
            <AISummarizer clients={clients} workItems={workItems} profile={profile} />
          </div>
        )}
        {activeWorkspaceTool === 'milestones' && journey && <DashboardMilestoneBanner journey={journey} />}
      </div>

      <PaymentDateModal
        isOpen={paymentModalState.isOpen} onClose={() => setPaymentModalState({ invoiceId: null, isOpen: false })}
        onConfirm={(ts) => handleConfirmPaymentDate(paymentModalState.invoiceId!, ts)}
        onUnmark={() => handleConfirmPaymentDate(paymentModalState.invoiceId!, null)}
        defaultDate={modalInv?.lastPaymentDate} isAlreadyPaid={modalInv?.status === 'Paid'}
        invoiceNumber={formatInvoiceNumber(modalInv || { id: paymentModalState.invoiceId || '' }, invoices)}
      />
    </div>
  );
}
