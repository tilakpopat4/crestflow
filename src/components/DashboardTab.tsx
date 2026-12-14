import React, { useState, useMemo, useEffect } from 'react';
import { Invoice, WorkItem, Client, UserProfile } from '../types';
import { StickyNote as StickyNoteIcon, FileText, Wrench } from 'lucide-react';
import { User } from 'firebase/auth';
import { useFirestore } from '../hooks/useFirestore';
import { useAccess } from '../hooks/useAccess';
import { SAMPLE_CLIENTS, SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from '../data/sampleWorkspaceData';
import PaymentDateModal from './PaymentDateModal';
import AISummarizer from './AISummarizer';
import RevenueComparisonChart from './dashboard/RevenueComparisonChart';
import DashboardRecentInvoices from './dashboard/DashboardRecentInvoices';
import DashboardNotesPanel from './dashboard/DashboardNotesPanel';
import DashboardReviewsCupCard from './dashboard/DashboardReviewsCupCard';
import { formatInvoiceNumber } from '../lib/invoiceUtils';
import { usePaymentDueNotifier } from '../hooks/usePaymentDueNotifier';
import { DashboardSkeleton } from './skeletons';
import { useAiSummarizerConfig } from '../lib/aiConfig';
import { DashboardOverviewHero } from './dashboard/DashboardOverviewHero';
import { DashboardKpiGrid } from './dashboard/DashboardKpiGrid';
import { useDashboardBackup } from '../hooks/useDashboardBackup';
import { resolveEffectiveGeoScale, useLayoutTuner } from '../lib/layoutTuner';

// Theme tokens reference for dashboard charts: semantic tokens (bg-bg-surface-raised, border-border-default)
interface DashboardTabProps {
  user: User | null;
  profile?: UserProfile | null;
  onNavigateToClients?: () => void;
  onNavigateToWork?: () => void;
  onNavigateToInvoices?: () => void;
  onEditProfile?: () => void;
  onNavigateToUtils?: () => void;
  onNavigateToReviews?: () => void;
  dashboardTopBar?: React.ReactNode;
}

export default function DashboardTab({
  user,
  profile,
  onNavigateToClients,
  onNavigateToWork,
  onNavigateToInvoices,
  onEditProfile,
  onNavigateToUtils,
  onNavigateToReviews,
  dashboardTopBar,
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

  const [activeWorkspaceTool, setActiveWorkspaceTool] = useState<'none' | 'notes' | 'ai'>('notes');
  const { isEnabled: isAiEnabled } = useAiSummarizerConfig();
  const handleOpenUtils = () => {
    if (onNavigateToUtils) {
      onNavigateToUtils();
      return;
    }
    window.history.pushState({}, '', '/utils');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  const handleOpenReviews = () => {
    if (onNavigateToReviews) {
      onNavigateToReviews();
      return;
    }
    window.history.pushState({}, '', '/reviews');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  const [paymentModalState, setPaymentModalState] = useState<{ invoiceId: string | null; isOpen: boolean }>({ invoiceId: null, isOpen: false });

  const { migrateLocalData } = useDashboardBackup({
    invoices,
    batchReplaceClients,
    batchReplaceAllInvoices: batchReplaceAll,
  });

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

  const [layoutTuner] = useLayoutTuner();
  const [viewportDims, setViewportDims] = useState(() =>
    typeof window !== 'undefined' ? { w: window.innerWidth, h: window.innerHeight } : { w: 1707, h: 934 }
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setViewportDims({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', sync, { passive: true });
    return () => window.removeEventListener('resize', sync);
  }, []);

  if (loading) return <DashboardSkeleton />;

  const geoScale = resolveEffectiveGeoScale(layoutTuner, viewportDims.w, viewportDims.h);
  const scaledChartHeight = Math.round(layoutTuner.chartHeight * geoScale);
  const scaledLowerHeight = Math.round(layoutTuner.lowerPanelHeight * geoScale);
  const modalInv = invoices.find((i) => i.id === paymentModalState.invoiceId);

  const hasLegacyLocalData = Boolean(localStorage.getItem('clients') || localStorage.getItem('monthlyWork'));

  return (
    <div className="cf-dash-allo-inside cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto space-y-6 w-full min-w-0">
      <DashboardOverviewHero
        hasLegacyLocalData={hasLegacyLocalData}
        onMigrateLocalData={() => {
          if (!access.requireAccess('manage_onboarding', 'Migrate legacy local backups into your cloud workspace.')) return;
          void migrateLocalData();
        }}
      />

      {/* Metric Cards: Total Earned This Month, Total Due, Overdue Amount, Invoices Issued */}
      <div className="cf-tune-row-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch !mt-0">
        <div className="lg:col-span-6 flex flex-col min-w-0">
          <DashboardKpiGrid metrics={metrics} onNavigateToInvoices={onNavigateToInvoices} />
        </div>

        <div className="lg:col-span-6 flex flex-col min-w-0 gap-3.5 sm:gap-4">
          {dashboardTopBar && (
            <div className="hidden lg:block w-full shrink-0">
              {dashboardTopBar}
            </div>
          )}
          <div className="cf-dash-bubble cf-tune-bubble-pad cf-dash-surface-card p-5 sm:p-6 flex-1 flex flex-col min-w-0">
            <RevenueComparisonChart
              invoices={invoices}
              freelanceStartDate={profile?.freelanceStartDate}
              workItems={workItems}
              onNavigateToInvoices={onNavigateToInvoices}
              chartHeight={scaledChartHeight}
              showGridLines={layoutTuner.showGridLines}
              showAvgLine={layoutTuner.showAvgLine}
            />
          </div>
        </div>
      </div>

      {/* Row 2 (Image Ref 2): Left = Recent Invoice | Right = NOTE and Utils */}
      <div className="cf-tune-row-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch !mt-4">
        <div className="lg:col-span-6 cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 min-w-0 flex flex-col">
          <DashboardRecentInvoices
            recentInvoices={recentInvoices}
            toggleInvoiceStatus={toggleInvoiceStatus}
            deleteInvoice={deleteInvoice}
            onNavigateToInvoices={onNavigateToInvoices}
            maxListHeight={scaledLowerHeight}
          />
        </div>

        <div aria-label="Workspace Tools" className="lg:col-span-6 cf-dash-bubble cf-tune-bubble-pad p-5 sm:p-6 min-w-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <span className="cf-dash-allo-sub text-[0.6875rem] uppercase tracking-[0.12em] opacity-60 block">Workspace</span>
              <h3 className="cf-dash-allo-heading text-base sm:text-lg text-text-primary">Notes &amp; Utils</h3>
            </div>
            <div className="inline-flex gap-1 p-1 bg-bg-app rounded-full shrink-0">
              <button
                type="button"
                onClick={() => setActiveWorkspaceTool('notes')}
                className={`cf-dash-allo-inside px-3 py-1 rounded-full text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${activeWorkspaceTool === 'notes' || activeWorkspaceTool === 'none' ? 'bg-pill-active-bg text-pill-active-fg font-medium' : 'bg-transparent text-pill-inactive-fg hover:bg-pill-hover-bg'}`}
              >
                <StickyNoteIcon size={13} strokeWidth={1.6} /> Notes
              </button>
              <button
                type="button"
                onClick={handleOpenUtils}
                className="cf-dash-allo-inside px-3 py-1 rounded-full text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 bg-transparent text-pill-inactive-fg hover:bg-pill-hover-bg"
              >
                <Wrench size={13} strokeWidth={1.6} /> Utils
              </button>
              {isAiEnabled && (
                <button
                  type="button"
                  onClick={() => setActiveWorkspaceTool('ai')}
                  className={`cf-dash-allo-inside px-3 py-1 rounded-full text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${activeWorkspaceTool === 'ai' ? 'bg-pill-active-bg text-pill-active-fg font-medium' : 'bg-transparent text-pill-inactive-fg hover:bg-pill-hover-bg'}`}
                >
                  <FileText size={13} strokeWidth={1.6} /> AI Summarizer
                </button>
              )}
            </div>
          </div>
          {(activeWorkspaceTool === 'notes' || activeWorkspaceTool === 'none') && <DashboardNotesPanel user={user} />}
          {isAiEnabled && activeWorkspaceTool === 'ai' && (
            <AISummarizer clients={clients} workItems={workItems} profile={profile} />
          )}
        </div>
      </div>

      {/* Row 3 (Image Ref 2): Full-width Client Reviews Bubble with GSAP Monochrome Filling Glass Coffee Cup */}
      <div className="cf-tune-row-3 !mt-4">
        <DashboardReviewsCupCard uid={user?.uid} onOpenReviews={handleOpenReviews} />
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
