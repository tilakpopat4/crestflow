import React, { useState } from 'react';
import { Plus, Receipt, Trash2, CheckCircle2, Clock, CircleDot } from 'lucide-react';
import { Client, ClientProject, ProjectMilestone, ProjectMilestoneStatus } from '../../types';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import { generateUUID } from '../../lib/utils';
import { Button } from '@/components/ui/button';

interface ProjectMilestonesSectionProps {
  client: Client;
  project: ClientProject;
  onUpdateProject: (updated: ClientProject) => Promise<void>;
  onInvoiceMilestones: (milestoneIds: string[]) => Promise<void>;
}

const STATUS_STYLE: Record<ProjectMilestoneStatus, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'text-text-secondary border-border-default bg-bg-surface-raised' },
  in_progress: { label: 'Active', cls: 'text-[#FFB020] border-[#FFB020]/40 bg-[#FFB020]/10' },
  completed: { label: 'Ready to Bill', cls: 'text-[#2DD4A0] border-[#2DD4A0]/40 bg-[#2DD4A0]/10' },
  invoiced: { label: 'Invoiced', cls: 'text-[#2DD4A0] border-[#2DD4A0]/40 bg-[#2DD4A0]/10' },
};

const NEXT_STATUS: Record<ProjectMilestoneStatus, ProjectMilestoneStatus> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'pending',
  invoiced: 'invoiced',
};

export function ProjectMilestonesSection({
  client,
  project,
  onUpdateProject,
  onInvoiceMilestones,
}: ProjectMilestonesSectionProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [invoicingId, setInvoicingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const readyToBillIds = project.milestones
    .filter((m) => m.status === 'completed' && m.amount > 0)
    .map((m) => m.id);

  const handleCycleStatus = async (m: ProjectMilestone) => {
    if (m.status === 'invoiced') return;
    const next = NEXT_STATUS[m.status];
    try {
      await onUpdateProject({
        ...project,
        milestones: project.milestones.map((item) =>
          item.id === m.id ? { ...item, status: next } : item,
        ),
      });
    } catch (err: any) {
      alert('Failed to update milestone: ' + (err?.message || String(err)));
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isAdding) return;
    setIsAdding(true);
    try {
      const amount = Math.max(0, Number(newAmount) || 0);
      const created: ProjectMilestone = {
        id: generateUUID(),
        title: newTitle.trim(),
        amount,
        status: 'pending',
      };
      await onUpdateProject({
        ...project,
        milestones: [...project.milestones, created],
      });
      setNewTitle('');
      setNewAmount('');
    } catch (err: any) {
      alert('Failed to add milestone: ' + (err?.message || String(err)));
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteMilestone = async (id: string) => {
    try {
      await onUpdateProject({
        ...project,
        milestones: project.milestones.filter((m) => m.id !== id),
      });
    } catch (err: any) {
      alert('Failed to delete milestone: ' + (err?.message || String(err)));
    }
  };

  const handleBillSingle = async (id: string) => {
    setInvoicingId(id);
    try {
      await onInvoiceMilestones([id]);
    } catch (err: any) {
      alert('Failed to invoice milestone: ' + (err?.message || String(err)));
    } finally {
      setInvoicingId(null);
    }
  };

  const handleBillReady = async () => {
    if (readyToBillIds.length === 0) return;
    setInvoicingId('batch');
    try {
      await onInvoiceMilestones(readyToBillIds);
    } catch (err: any) {
      alert('Failed to invoice milestones: ' + (err?.message || String(err)));
    } finally {
      setInvoicingId(null);
    }
  };

  return (
    <div className="bg-bg-surface border border-border-default rounded-xl p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-text-primary">Payment Milestones</h4>
          <p className="text-xs text-text-secondary">
            Click status to cycle Pending → Active → Ready to Bill, then generate an invoice in 1 click.
          </p>
        </div>

        {readyToBillIds.length > 0 && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleBillReady}
            disabled={invoicingId !== null}
            className="gap-1.5"
          >
            <Receipt size={13} />
            <span>
              {invoicingId === 'batch'
                ? 'Creating Invoice...'
                : `Invoice ${readyToBillIds.length} Ready`}
            </span>
          </Button>
        )}
      </div>

      <div className="divide-y divide-border-default border border-border-default rounded-lg bg-bg-surface-raised overflow-hidden">
        {project.milestones.length === 0 ? (
          <div className="p-4 text-xs text-text-secondary text-center">
            No milestones yet. Add a milestone below to split project payments.
          </div>
        ) : (
          project.milestones.map((m) => {
            const st = STATUS_STYLE[m.status];
            return (
              <div
                key={m.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 hover:bg-bg-surface transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleCycleStatus(m)}
                    disabled={m.status === 'invoiced'}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-colors ${st.cls} ${
                      m.status === 'invoiced' ? 'cursor-default' : 'cursor-pointer hover:opacity-85'
                    }`}
                    title={m.status === 'invoiced' ? 'Already invoiced' : 'Click to advance milestone status'}
                  >
                    {m.status === 'completed' || m.status === 'invoiced' ? (
                      <CheckCircle2 size={11} />
                    ) : m.status === 'in_progress' ? (
                      <CircleDot size={11} />
                    ) : (
                      <Clock size={11} />
                    )}
                    <span>{st.label}</span>
                  </button>
                  <span className="text-xs font-medium text-text-primary truncate">{m.title}</span>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  <span className="text-xs font-semibold font-mono tabular-nums text-text-primary">
                    {formatCurrencyAmount(m.amount, client.currency)}
                  </span>

                  {m.status !== 'invoiced' && m.amount > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleBillSingle(m.id)}
                      disabled={invoicingId !== null}
                      className="h-7 px-2.5 text-[11px] gap-1"
                      title="Create CrestFlow invoice for this milestone"
                    >
                      <Receipt size={11} />
                      <span>{invoicingId === m.id ? 'Billing...' : 'Invoice'}</span>
                    </Button>
                  )}

                  {m.status !== 'invoiced' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMilestone(m.id)}
                      className="p-1 text-text-secondary hover:text-[#F0607A] bg-transparent border-0 cursor-pointer"
                      title="Remove milestone"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleAddMilestone} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add milestone (e.g. API Integration & Testing)"
          className="flex-1 border border-border-default rounded-lg px-3 py-1.5 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none focus:border-text-secondary"
        />
        <input
          type="number"
          min={0}
          value={newAmount}
          onChange={(e) => setNewAmount(e.target.value)}
          placeholder="Amount"
          className="w-full sm:w-28 border border-border-default rounded-lg px-3 py-1.5 text-xs font-mono tabular-nums bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none focus:border-text-secondary"
        />
        <Button type="submit" variant="secondary" size="sm" className="gap-1 shrink-0" disabled={!newTitle.trim()}>
          <Plus size={13} />
          <span>Add Milestone</span>
        </Button>
      </form>
    </div>
  );
}
