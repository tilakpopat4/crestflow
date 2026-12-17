import React, { useState, useEffect } from 'react';
import {
  Plus,
  FolderKanban,
  Copy,
  Check,
  Edit3,
  Trash2,
  AlertTriangle,
  Calendar,
  Code2,
  Palette,
  Video,
  Compass,
} from 'lucide-react';
import { Client, ClientProject, ProjectCategory, ProjectStatus } from '../../types';
import {
  PROJECT_TEMPLATES,
  computeProjectMetrics,
  formatProjectStatusUpdate,
} from '../../lib/projectTemplates';
import { FreelancerCraftConfig, getFreelancerCraftConfig } from '../../lib/freelancerCraft';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import { Button } from '@/components/ui/button';
import { ClientProjectModal } from './ClientProjectModal';
import { ProjectMilestonesSection } from './ProjectMilestonesSection';
import { ProjectWorkspacePanels } from './ProjectWorkspacePanels';

interface ClientProjectsTabProps {
  client: Client;
  currencySymbol: string;
  projects: ClientProject[];
  craftConfig?: FreelancerCraftConfig;
  onSaveProject: (project: ClientProject) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onInvoiceMilestones: (projectId: string, milestoneIds: string[]) => Promise<any>;
  onSwitchToInvoices?: () => void;
}

const STATUS_BADGES: Record<ProjectStatus, { label: string; cls: string }> = {
  discovery: { label: 'Discovery', cls: 'text-text-secondary border-border-default bg-bg-surface' },
  in_progress: { label: 'In Progress', cls: 'text-[#FFB020] border-[#FFB020]/40 bg-[#FFB020]/10' },
  client_review: { label: 'Client Review', cls: 'text-[#FFB020] border-[#FFB020]/40 bg-[#FFB020]/10' },
  completed: { label: 'Completed', cls: 'text-[#2DD4A0] border-[#2DD4A0]/40 bg-[#2DD4A0]/10' },
  on_hold: { label: 'On Hold', cls: 'text-text-secondary border-border-default bg-bg-surface' },
};

export function ClientProjectsTab({
  client,
  currencySymbol,
  projects,
  craftConfig: providedCraftConfig,
  onSaveProject,
  onDeleteProject,
  onInvoiceMilestones,
  onSwitchToInvoices,
}: ClientProjectsTabProps) {
  const craftConfig = providedCraftConfig || getFreelancerCraftConfig(null);
  const [selectedId, setSelectedId] = useState<string | null>(projects[0]?.id || null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ClientProject | null>(null);
  const [defaultCat, setDefaultCat] = useState<ProjectCategory>(craftConfig.defaultProjectCategory);
  const [copiedUpdate, setCopiedUpdate] = useState(false);
  const [invoiceNotice, setInvoiceNotice] = useState<string | null>(null);

  useEffect(() => {
    if (projects.length === 0) {
      setSelectedId(null);
    } else if (!selectedId || !projects.some((p) => p.id === selectedId)) {
      setSelectedId(projects[0].id);
    }
  }, [projects, selectedId]);

  const activeProject = projects.find((p) => p.id === selectedId) || projects[0] || null;

  const openNewWithCategory = (cat: ProjectCategory) => {
    setEditingProject(null);
    setDefaultCat(cat);
    setIsModalOpen(true);
  };

  const handleCopyUpdate = () => {
    if (!activeProject) return;
    const text = formatProjectStatusUpdate(client, activeProject);
    navigator.clipboard?.writeText(text);
    setCopiedUpdate(true);
    setTimeout(() => setCopiedUpdate(false), 1800);
  };

  const handleInvoice = async (milestoneIds: string[]) => {
    if (!activeProject) return;
    const created = await onInvoiceMilestones(activeProject.id, milestoneIds);
    if (created) {
      setInvoiceNotice(
        `Invoice ${created.invoiceNumber || ''} created (${formatCurrencyAmount(created.totalAmount, client.currency)}).`,
      );
      setTimeout(() => setInvoiceNotice(null), 5000);
    }
  };

  const handleDelete = async (proj: ClientProject) => {
    if (!window.confirm(`Delete project "${proj.title}"? Existing generated invoices will stay intact.`)) {
      return;
    }
    await onDeleteProject(proj.id);
  };

  const activeMetrics = activeProject ? computeProjectMetrics(activeProject) : null;

  return (
    <div className="p-4 sm:p-6 space-y-5 w-full min-w-0">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base sm:text-lg font-semibold text-text-primary">
              One-Off Projects &amp; Milestones
            </h3>
            <span className="px-2 py-0.5 rounded-lg border border-border-default bg-bg-surface text-[11px] font-medium text-text-secondary">
              {craftConfig.badgeLabel}
            </span>
          </div>
          <p className="text-xs text-text-secondary">
            {craftConfig.projectTabSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeProject && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyUpdate}
              className="gap-1.5"
              title="Copy formatted WhatsApp / Email progress update"
            >
              {copiedUpdate ? <Check size={13} className="text-[#2DD4A0]" /> : <Copy size={13} />}
              <span>{copiedUpdate ? 'Update Copied' : 'Copy Client Update'}</span>
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => openNewWithCategory(craftConfig.defaultProjectCategory)}
            className="gap-1.5"
          >
            <Plus size={13} />
            <span>New Project</span>
          </Button>
        </div>
      </div>

      {invoiceNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#2DD4A0]/10 border border-[#2DD4A0]/35 text-xs text-[#2DD4A0]">
          <span>{invoiceNotice}</span>
          {onSwitchToInvoices && (
            <button
              type="button"
              onClick={onSwitchToInvoices}
              className="underline font-semibold bg-transparent border-0 text-[#2DD4A0] cursor-pointer"
            >
              View in Invoices
            </button>
          )}
        </div>
      )}

      {projects.length === 0 ? (
        <div className="rounded-xl border border-border-default bg-bg-surface p-6 sm:p-8 text-center space-y-4">
          <div className="w-10 h-10 rounded-xl bg-bg-surface-raised border border-border-default flex items-center justify-center mx-auto text-text-secondary">
            <FolderKanban size={20} />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h4 className="text-sm font-semibold text-text-primary">
              Start a fixed-scope project for {client.name}
            </h4>
            <p className="text-xs text-text-secondary">
              Track payment milestones, scope checklists, revision limits, staging/repo links, and credentials without cluttering your daily work log.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-w-3xl mx-auto pt-1">
            {PROJECT_TEMPLATES.slice(0, 4).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => openNewWithCategory(tpl.id)}
                className="p-3 rounded-xl border border-border-default bg-bg-surface-raised hover:border-text-secondary text-left transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                  {tpl.id === 'web_dev' && <Code2 size={14} />}
                  {tpl.id === 'design' && <Palette size={14} />}
                  {tpl.id === 'video' && <Video size={14} />}
                  {tpl.id === 'consulting' && <Compass size={14} />}
                  <span>{tpl.label}</span>
                </div>
                <p className="text-[11px] text-text-secondary">{tpl.subtitle}</p>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Project Switcher Strip */}
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {projects.map((proj) => {
              const m = computeProjectMetrics(proj);
              const active = activeProject?.id === proj.id;
              const st = STATUS_BADGES[proj.status];
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setSelectedId(proj.id)}
                  className={`min-w-[220px] max-w-[280px] p-3 rounded-xl border text-left transition-colors cursor-pointer shrink-0 space-y-1.5 ${
                    active
                      ? 'bg-bg-surface border-text-primary'
                      : 'bg-bg-surface/60 border-border-default hover:border-text-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-primary truncate">
                      {proj.title}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded-lg border text-[10px] font-semibold shrink-0 ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-text-secondary font-mono tabular-nums">
                    <span>{formatCurrencyAmount(m.effectiveBudget, client.currency)}</span>
                    <span>{m.scopePct}% scope</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Project Workspace */}
          {activeProject && activeMetrics && (
            <div className="space-y-4">
              {/* Project Overview Header */}
              <div className="bg-bg-surface border border-border-default rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-bold text-text-primary truncate">
                      {activeProject.title}
                    </h4>
                    <span
                      className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                        STATUS_BADGES[activeProject.status].cls
                      }`}
                    >
                      {STATUS_BADGES[activeProject.status].label}
                    </span>
                    {activeMetrics.isOverdue && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[#F0607A]/40 bg-[#F0607A]/10 text-[#F0607A] text-[11px] font-semibold">
                        <AlertTriangle size={11} />
                        <span>Past Deadline</span>
                      </span>
                    )}
                  </div>

                  {activeProject.summary && (
                    <p className="text-xs text-text-secondary">{activeProject.summary}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary pt-0.5">
                    <span className="font-mono tabular-nums">
                      Budget:{' '}
                      <strong className="text-text-primary">
                        {formatCurrencyAmount(activeMetrics.effectiveBudget, client.currency)}
                      </strong>
                    </span>
                    <span className="font-mono tabular-nums">
                      Invoiced:{' '}
                      <strong className="text-[#2DD4A0]">
                        {formatCurrencyAmount(activeMetrics.invoicedAmount, client.currency)}
                      </strong>
                    </span>
                    {activeProject.deadline && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar size={12} />
                        Due{' '}
                        {new Date(activeProject.deadline).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                    {activeProject.techStack && activeProject.techStack.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {activeProject.techStack.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded bg-bg-surface-raised border border-border-default text-[10px] text-text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingProject(activeProject);
                      setIsModalOpen(true);
                    }}
                    className="gap-1.5"
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDelete(activeProject)}
                    className="gap-1.5 hover:text-[#F0607A]"
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>

              <ProjectMilestonesSection
                client={client}
                project={activeProject}
                onUpdateProject={onSaveProject}
                onInvoiceMilestones={handleInvoice}
              />

              <ProjectWorkspacePanels
                project={activeProject}
                craftConfig={craftConfig}
                onUpdateProject={onSaveProject}
              />
            </div>
          )}
        </>
      )}

      <ClientProjectModal
        isOpen={isModalOpen}
        editingProject={editingProject}
        currencySymbol={currencySymbol}
        defaultCategory={defaultCat}
        onClose={() => {
          setEditingProject(null);
          setIsModalOpen(false);
        }}
        onSave={onSaveProject}
      />
    </div>
  );
}
