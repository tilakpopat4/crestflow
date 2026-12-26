import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { Client, ClientProject, Invoice, WorkItem, UserProfile } from '../types';
import { useFirestore } from './useFirestore';
import { useAccess } from './useAccess';
import { SAMPLE_INVOICES, SAMPLE_WORK_ITEMS } from '../data/sampleWorkspaceData';
import { calculateClientFinancials, getPaymentStatusInfo } from '../lib/paymentUtils';
import { getCurrencySymbol } from '../lib/currencyUtils';
import { formatLocalDateToYMD, parseYMDToTimestamp } from '../lib/dateUtils';
import { getNextInvoiceNumber } from '../lib/invoiceUtils';
import { getFreelancerCraftConfig } from '../lib/freelancerCraft';
import { generateUUID } from '../lib/utils';

/**
 * Encapsulates state and mutation logic for ClientDashboard.
 */
export function useClientDashboard(client: Client, user: User | null) {
  const access = useAccess();
  const isExploring = access.state === 'none';
  const liveUid = !isExploring ? user?.uid : undefined;

  const { data: fsInvoices, addOrUpdateItem: updateInvoice } = useFirestore<Invoice>('invoices', liveUid);
  const { data: fsWorkItems, addOrUpdateItem: updateWorkItem, removeItem: removeWorkItem } = useFirestore<WorkItem>('workItems', liveUid);
  const { addOrUpdateItem: updateClient } = useFirestore<Client>('clients', liveUid);
  const { data: profiles } = useFirestore<UserProfile>('profiles', liveUid);

  const invoices = isExploring ? SAMPLE_INVOICES : fsInvoices;
  const workItems = isExploring ? SAMPLE_WORK_ITEMS : fsWorkItems;

  const profile = profiles[0] || null;
  const craftConfig = getFreelancerCraftConfig(profile);
  const currencySymbol = getCurrencySymbol(client.currency);
  const [copiedReviewLink, setCopiedReviewLink] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isRatesModalOpen, setIsRatesModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isWorkFormOpen, setIsWorkFormOpen] = useState(false);
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [isSavingWork, setIsSavingWork] = useState(false);
  const [embedModalData, setEmbedModalData] = useState<{ isOpen: boolean; url: string; title: string; clientName?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'work' | 'projects' | 'invoices' | 'settings'>(
    craftConfig.defaultClientTab,
  );

  useEffect(() => {
    if (!craftConfig.showWorkLogs && activeTab === 'work') {
      setActiveTab('projects');
    } else if (!craftConfig.showProjects && activeTab === 'projects') {
      setActiveTab('work');
    }
  }, [craftConfig.showWorkLogs, craftConfig.showProjects, activeTab]);

  const [workFormData, setWorkFormData] = useState({
    description: '',
    videoUrl: '',
    quantity: '1',
    rate: String(client.defaultRate),
    date: formatLocalDateToYMD(new Date()),
  });

  const clientInvoices = invoices.filter((inv) => inv.clientId === client.id);
  const clientWorkItems = workItems.filter((item) => item.clientId === client.id);
  const financials = calculateClientFinancials(client.id, invoices, workItems);
  const statusInfo = getPaymentStatusInfo(client, invoices, workItems);

  const handleCopyReviewLink = () => {
    if (!user) return;
    const baseUrl = `${window.location.protocol}//${window.location.host}${window.location.pathname}`;
    const nameParam = encodeURIComponent(profile?.name || user.displayName || 'Freelancer');
    const clientNameParam = encodeURIComponent(client.name);
    const link = `${baseUrl}?feedback=true&uid=${user.uid}&name=${nameParam}&clientId=${client.id}&clientName=${clientNameParam}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(() => {
        setCopiedReviewLink(true);
        setTimeout(() => setCopiedReviewLink(false), 2000);
      }).catch(() => prompt('Copy review link:', link));
    } else {
      prompt('Copy review link:', link);
    }
  };

  const handleSavePaymentDate = async (paymentDateStr: string, markPaid: boolean) => {
    if (!access.requireAccess('edit_client', 'Update client payment dates and settle pending invoices.')) return;
    const selectedTimestamp = parseYMDToTimestamp(paymentDateStr);
    await updateClient({ ...client, lastPaymentDate: selectedTimestamp });
    if (markPaid) {
      for (const inv of financials.pendingInvoices) {
        await updateInvoice({ ...inv, status: 'Paid' });
      }
    }
    alert('Payment date updated successfully!');
  };

  const handleSaveRates = async (rates: {
    currency?: string;
    paymentBasis: 'per_reel' | 'monthly_retainer';
    defaultRate: number;
    monthlyRetainerAmount?: number;
    onSiteShootRate?: number;
    websiteMakingRate?: number;
    revisionsIncluded?: number;
  }) => {
    if (!access.requireAccess('edit_client', 'Update agreed deliverable rates and billing settings.')) return;
    const updatedClient: Client = {
      ...client,
      currency: rates.currency || client.currency || 'INR',
      paymentBasis: rates.paymentBasis,
      defaultRate: rates.defaultRate,
      monthlyRetainerAmount: rates.monthlyRetainerAmount,
      onSiteShootRate: rates.onSiteShootRate,
      websiteMakingRate: rates.websiteMakingRate,
      revisionsIncluded: rates.revisionsIncluded,
    };
    if (!rates.onSiteShootRate) delete updatedClient.onSiteShootRate;
    if (!rates.websiteMakingRate) delete updatedClient.websiteMakingRate;
    if (rates.revisionsIncluded === undefined) delete updatedClient.revisionsIncluded;
    if (rates.paymentBasis !== 'monthly_retainer') delete updatedClient.monthlyRetainerAmount;
    await updateClient(updatedClient);
  };

  const handleOpenAddWork = () => {
    if (!access.requireAccess('log_work', 'Log deliverables and billable client tasks.')) return;
    setEditingWorkId(null);
    setWorkFormData({
      description: '',
      videoUrl: '',
      quantity: '1',
      rate: String(client.defaultRate),
      date: formatLocalDateToYMD(new Date()),
    });
    setIsWorkFormOpen(true);
  };

  const handleStartEditWork = (item: WorkItem) => {
    if (!access.requireAccess('log_work', 'Edit logged deliverables and preview links.')) return;
    setEditingWorkId(item.id);
    setWorkFormData({
      description: item.description,
      videoUrl: item.videoUrl || '',
      quantity: String(item.quantity),
      rate: String(item.rate),
      date: formatLocalDateToYMD(item.date),
    });
    setIsWorkFormOpen(true);
  };

  const handleSaveWorkLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingWork) return;
    if (!access.requireAccess('log_work', 'Log deliverables and sync invoiced line items.')) return;
    setIsSavingWork(true);
    try {
      const isMonthlyClient = client.paymentBasis === 'monthly_retainer';
      const selectedRate = isMonthlyClient ? 0 : (Number(workFormData.rate) || client.defaultRate);
      const selectedQty = Number(workFormData.quantity);
      const selectedDate = parseYMDToTimestamp(workFormData.date);
      const trimmedVideoUrl = workFormData.videoUrl.trim() || undefined;

      if (editingWorkId) {
        const existing = workItems.find((w) => w.id === editingWorkId);
        if (existing) {
          const updatedWork: WorkItem = {
            ...existing,
            description: workFormData.description,
            videoUrl: trimmedVideoUrl,
            quantity: selectedQty,
            rate: selectedRate,
            date: selectedDate,
          };
          if (existing.status === 'Invoiced' && existing.invoiceId) {
            const invoice = invoices.find((inv) => inv.id === existing.invoiceId);
            if (invoice) {
              if (invoice.invoiceType === 'monthly_retainer' && invoice.deliverables) {
                const updatedDeliverables = invoice.deliverables.map((deliv: any) =>
                  deliv.id === existing.id || deliv.workItemId === existing.id
                    ? { ...deliv, title: workFormData.description, quantity: selectedQty, videoUrl: trimmedVideoUrl }
                    : deliv
                );
                await updateInvoice({ ...invoice, deliverables: updatedDeliverables });
              } else if (invoice.reels) {
                let replaced = false;
                const updatedReels = invoice.reels.map((reel: any) => {
                  if (!replaced && reel.title === existing.description && reel.quantity === existing.quantity && reel.rate === existing.rate) {
                    replaced = true;
                    return { ...reel, title: workFormData.description, quantity: selectedQty, rate: selectedRate, videoUrl: trimmedVideoUrl };
                  }
                  return reel;
                });
                const newSubtotal = updatedReels.reduce((sum: number, r: any) => sum + (r.quantity * r.rate), 0);
                await updateInvoice({ ...invoice, reels: updatedReels, totalAmount: Math.max(0, newSubtotal - (invoice.discountAmount || 0)) });
              }
            }
          }
          await updateWorkItem(updatedWork);
        }
      } else {
        const newWork: WorkItem = {
          id: generateUUID(),
          clientId: client.id,
          description: workFormData.description,
          videoUrl: trimmedVideoUrl,
          quantity: selectedQty,
          rate: selectedRate,
          date: selectedDate,
          status: 'Uninvoiced',
          createdAt: Date.now(),
        };
        await updateWorkItem(newWork);
      }
      setEditingWorkId(null);
      setIsWorkFormOpen(false);
    } catch (err: any) {
      console.error(err);
      alert('Error saving work item: ' + (err?.message || String(err)));
    } finally {
      setIsSavingWork(false);
    }
  };

  const handleDeleteWork = async (id: string) => {
    if (!access.requireAccess('log_work', 'Remove logged client deliverables.')) return;
    if (window.confirm('Are you sure you want to delete this work item?')) {
      await removeWorkItem(id);
    }
  };

  const clientProjects: ClientProject[] = Array.isArray(client.projects) ? client.projects : [];

  const handleSaveProject = async (project: ClientProject) => {
    if (!access.requireAccess('edit_client', 'Create and update client projects.')) return;
    const now = Date.now();
    const nextProject: ClientProject = { ...project, updatedAt: now };
    const exists = clientProjects.some((p) => p.id === project.id);
    const nextProjects = exists
      ? clientProjects.map((p) => (p.id === project.id ? nextProject : p))
      : [nextProject, ...clientProjects];
    await updateClient({ ...client, projects: nextProjects, updatedAt: now });
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!access.requireAccess('edit_client', 'Delete client projects.')) return;
    const nextProjects = clientProjects.filter((p) => p.id !== projectId);
    await updateClient({ ...client, projects: nextProjects, updatedAt: Date.now() });
  };

  const handleInvoiceProjectMilestones = async (projectId: string, milestoneIds: string[]) => {
    if (!access.requireAccess('generate_invoice', 'Generate an invoice from project milestones.')) return null;
    const project = clientProjects.find((p) => p.id === projectId);
    if (!project) return null;

    const targetMilestones = project.milestones.filter(
      (m) => milestoneIds.includes(m.id) && m.status !== 'invoiced' && m.amount > 0,
    );
    if (targetMilestones.length === 0) return null;

    const totalAmount = targetMilestones.reduce((sum, m) => sum + Number(m.amount || 0), 0);
    const invoiceId = generateUUID();
    const newInvoice: Invoice = {
      id: invoiceId,
      invoiceNumber: getNextInvoiceNumber(invoices),
      date: Date.now(),
      clientId: client.id,
      ...(client.email ? { clientEmail: client.email.toLowerCase().trim() } : {}),
      clientName: client.name,
      ...(profile?.name ? { payeeName: profile.name } : {}),
      ...(profile?.upiId ? { payeeUpiId: profile.upiId } : {}),
      reels: targetMilestones.map((m) => ({
        id: m.id,
        title: `${project.title} — ${m.title}`,
        quantity: 1,
        rate: Number(m.amount || 0),
      })),
      totalAmount,
      status: 'Pending',
      invoiceType: 'per_item',
    };

    await updateInvoice(newInvoice);
    const updatedProject: ClientProject = {
      ...project,
      updatedAt: Date.now(),
      milestones: project.milestones.map((m) =>
        milestoneIds.includes(m.id) && m.status !== 'invoiced'
          ? { ...m, status: 'invoiced', invoiceId }
          : m,
      ),
    };
    await handleSaveProject(updatedProject);
    return newInvoice;
  };

  const formattedLastPaymentDate = client.lastPaymentDate && !isNaN(new Date(client.lastPaymentDate).getTime())
    ? new Date(client.lastPaymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Not Recorded';

  const nextDueTime = new Date(statusInfo.nextDueDate).getTime();
  const formattedNextDueDate = !isNaN(nextDueTime)
    ? new Date(statusInfo.nextDueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  return {
    invoices,
    clientInvoices,
    clientWorkItems,
    clientProjects,
    craftConfig,
    financials,
    statusInfo,
    currencySymbol,
    copiedReviewLink,
    handleCopyReviewLink,
    isDriveModalOpen,
    setIsDriveModalOpen,
    isRatesModalOpen,
    setIsRatesModalOpen,
    isPaymentModalOpen,
    setIsPaymentModalOpen,
    isWorkFormOpen,
    setIsWorkFormOpen,
    editingWorkId,
    isSavingWork,
    setEditingWorkId,
    workFormData,
    setWorkFormData,
    embedModalData,
    setEmbedModalData,
    activeTab,
    setActiveTab,
    handleSavePaymentDate,
    handleSaveRates,
    handleOpenAddWork,
    handleStartEditWork,
    handleSaveWorkLog,
    handleDeleteWork,
    handleSaveProject,
    handleDeleteProject,
    handleInvoiceProjectMilestones,
    formattedLastPaymentDate,
    formattedNextDueDate,
    updateInvoice,
    updateClient,
    updateWorkItem,
  };
}
