import React, { useMemo, useState } from 'react';
import { SelectDropdown } from '../ui/SelectDropdown';
import {
  ClipboardList,
  Plus,
  Trash2,
  Download,
  History,
  CheckCircle2,
  Circle,
  Clock,
} from 'lucide-react';
import {
  ADMIN_FIELD_LIMITS,
  AdminAuditLogEntry,
  AdminTaskCategory,
  AdminTaskItem,
  AdminTaskPriority,
  AdminTaskStatus,
  buildAuditLogsCsv,
  createAdminTask,
  deleteAdminTask,
  updateAdminTaskStatus,
} from '../../lib/adminExecutionService';

interface AdminOpsQueueAndAuditProps {
  tasks: AdminTaskItem[];
  auditLogs: AdminAuditLogEntry[];
  loading: boolean;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const NEXT_STATUS: Record<AdminTaskStatus, AdminTaskStatus> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'pending',
};

const ACTION_LABELS: Record<string, string> = {
  whitelist_add: 'VIP Grant',
  whitelist_bulk_add: 'Batch VIP',
  whitelist_remove: 'VIP Revoke',
  user_block: 'User Block',
  user_unblock: 'User Unblock',
  admin_add: 'Admin Added',
  admin_remove: 'Admin Removed',
  task_create: 'Task Queued',
  task_update: 'Task Updated',
  task_delete: 'Task Removed',
  ai_toggle: 'AI Toggle',
  subscription_grant: 'Pro Grant',
  subscription_revoke: 'Pro Revoke',
};

/**
 * Dual-column Admin Ops Queue (`admin_tasks`) and Live Execution Audit Log (`admin_audit_logs`)
 * backed by real-time bounded Firestore queries.
 */
export default function AdminOpsQueueAndAudit({
  tasks,
  auditLogs,
  loading,
  onNotify,
}: AdminOpsQueueAndAuditProps) {
  const [title, setTitle] = useState('');
  const [targetEmail, setTargetEmail] = useState('');
  const [category, setCategory] = useState<AdminTaskCategory>('ops');
  const [priority, setPriority] = useState<AdminTaskPriority>('normal');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'completed'>('active');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [submitting, setSubmitting] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const visibleTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (statusFilter === 'active') return task.status !== 'completed';
      if (statusFilter === 'completed') return task.status === 'completed';
      return true;
    });
  }, [tasks, statusFilter]);

  const visibleLogs = useMemo(() => {
    if (actionFilter === 'all') return auditLogs;
    return auditLogs.filter((entry) => entry.action === actionFilter);
  }, [auditLogs, actionFilter]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await createAdminTask({ title, category, priority, targetEmail });
      setTitle('');
      setTargetEmail('');
      onNotify('Operational task added to admin queue.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create admin task.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCycleTask = async (task: AdminTaskItem) => {
    setBusyTaskId(task.id);
    try {
      await updateAdminTaskStatus(task.id, task.title, NEXT_STATUS[task.status]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update task.', 'error');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteTask = async (task: AdminTaskItem) => {
    setBusyTaskId(task.id);
    try {
      await deleteAdminTask(task.id, task.title);
      onNotify(`Removed task "${task.title}".`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove task.', 'error');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleExportCsv = () => {
    if (visibleLogs.length === 0) {
      onNotify('No audit log rows available to export.', 'error');
      return;
    }
    const csv = buildAuditLogsCsv(visibleLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crestflow-admin-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${visibleLogs.length} audit log records to CSV.`, 'success');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Left: Persistent Admin Operations Queue */}
      <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden flex flex-col">
        <div className="p-5 border-b border-border-default space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-text-primary" />
                <span>Admin Ops Queue ({tasks.filter((t) => t.status !== 'completed').length})</span>
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Track manual follow-ups, billing checks, and escalations across admins.
              </p>
            </div>
            <div className="flex bg-bg-app p-1 rounded-lg text-xs gap-0.5">
              {(['active', 'completed', 'all'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 rounded-md capitalize border-0 cursor-pointer transition-colors duration-150 ${
                    statusFilter === tab
                      ? 'bg-bg-surface text-text-primary font-semibold'
                      : 'bg-transparent text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              required
              maxLength={ADMIN_FIELD_LIMITS.taskTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New admin task (e.g. Verify agency invoice)"
              className="sm:col-span-6 bg-bg-app border border-border-default rounded-lg px-3 py-2 text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-focus"
            />
            <div className="sm:col-span-2">
              <SelectDropdown
                ariaLabel="Task category"
                value={category}
                showPlaceholderOption={false}
                className="bg-bg-app py-2"
                onChange={(val) => setCategory(val as AdminTaskCategory)}
                options={[
                  { value: 'ops', label: 'Ops' },
                  { value: 'access', label: 'Access' },
                  { value: 'billing', label: 'Billing' },
                  { value: 'moderation', label: 'Moderation' },
                  { value: 'content', label: 'Content' },
                ]}
              />
            </div>
            <div className="sm:col-span-2">
              <SelectDropdown
                ariaLabel="Task priority"
                value={priority}
                showPlaceholderOption={false}
                className="bg-bg-app py-2"
                onChange={(val) => setPriority(val as AdminTaskPriority)}
                options={[
                  { value: 'low', label: 'Low' },
                  { value: 'normal', label: 'Normal' },
                  { value: 'urgent', label: 'Urgent' },
                ]}
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="sm:col-span-2 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg rounded-lg px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1 border-0 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
            <input
              type="email"
              maxLength={ADMIN_FIELD_LIMITS.emailMax}
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              placeholder="Optional target user email"
              className="sm:col-span-12 bg-bg-app border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-focus"
            />
          </form>
        </div>

        <div className="divide-y divide-border-default max-h-[380px] overflow-y-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-text-secondary">Loading admin queue...</div>
          ) : visibleTasks.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-secondary">
              No tasks in this view. Add an operational task above to track execution.
            </div>
          ) : (
            visibleTasks.map((task) => {
              const isBusy = busyTaskId === task.id;
              return (
                <div
                  key={task.id}
                  className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-bg-surface-raised transition-colors duration-150"
                >
                  <button
                    type="button"
                    onClick={() => handleCycleTask(task)}
                    disabled={isBusy}
                    className="mt-0.5 text-text-primary hover:opacity-75 bg-transparent border-0 p-0 cursor-pointer shrink-0"
                    title="Click to cycle status (Pending -> In Progress -> Completed)"
                    aria-label={`Cycle status for ${task.title}`}
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-text-primary" />
                    ) : task.status === 'in_progress' ? (
                      <Clock className="w-4 h-4 text-text-secondary" />
                    ) : (
                      <Circle className="w-4 h-4 text-text-secondary" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        task.status === 'completed'
                          ? 'line-through text-text-secondary'
                          : 'text-text-primary'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="text-[11px] text-text-secondary flex items-center gap-2 flex-wrap mt-0.5">
                      <span className="uppercase font-semibold">{task.category}</span>
                      <span>•</span>
                      <span className={task.priority === 'urgent' ? 'text-accent-critical font-semibold' : ''}>
                        {task.priority}
                      </span>
                      <span>•</span>
                      <span className="capitalize">{task.status.replace('_', ' ')}</span>
                      {task.targetEmail && (
                        <>
                          <span>•</span>
                          <span className="truncate">{task.targetEmail}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task)}
                    disabled={isBusy}
                    className="p-1.5 text-text-secondary hover:text-accent-critical rounded bg-transparent border-0 cursor-pointer shrink-0"
                    title="Delete task"
                    aria-label={`Delete task ${task.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Persistent Admin Execution Audit Log */}
      <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden flex flex-col">
        <div className="p-5 border-b border-border-default flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
              <History className="w-4 h-4 text-text-primary" />
              <span>Execution Audit Log ({visibleLogs.length})</span>
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Immutable Firestore log of recent administrative actions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SelectDropdown
              ariaLabel="Filter audit logs by action"
              value={actionFilter}
              showPlaceholderOption={false}
              className="!w-auto min-w-[140px] py-1.5 bg-bg-app"
              onChange={setActionFilter}
              options={[
                { value: 'all', label: 'All Actions' },
                ...Object.entries(ACTION_LABELS).map(([key, label]) => ({
                  value: key,
                  label,
                })),
              ]}
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-bg-app border border-border-default text-text-primary hover:bg-bg-surface-raised inline-flex items-center gap-1.5 cursor-pointer"
              title="Export audit log CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-border-default max-h-[380px] overflow-y-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-text-secondary">Loading audit log...</div>
          ) : visibleLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-secondary">
              No execution records yet. Actions run from Quick Execute appear here automatically.
            </div>
          ) : (
            visibleLogs.map((entry) => (
              <div
                key={entry.id}
                className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-bg-surface-raised transition-colors duration-150"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-text-primary">
                      {ACTION_LABELS[entry.action] || entry.action}
                    </span>
                    <span className="text-xs text-text-secondary truncate">{entry.target}</span>
                    {entry.affectedCount > 1 && (
                      <span className="text-[11px] font-semibold text-text-secondary tabular-nums">
                        ({entry.affectedCount})
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-text-secondary mt-0.5 line-clamp-2">
                    {entry.details}
                  </div>
                  <div className="text-[11px] text-text-secondary mt-1">
                    By {entry.actorEmail}
                  </div>
                </div>
                <div className="text-[11px] text-text-secondary whitespace-nowrap tabular-nums shrink-0">
                  {entry.createdAt?.toDate
                    ? entry.createdAt.toDate().toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Just now'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
