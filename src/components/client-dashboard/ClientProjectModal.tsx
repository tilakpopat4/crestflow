import React, { useState, useEffect } from 'react';
import { X, Code2, Palette, Video, Compass, Briefcase } from 'lucide-react';
import { ClientProject, ProjectCategory, ProjectStatus } from '../../types';
import { PROJECT_TEMPLATES, buildProjectFromTemplate } from '../../lib/projectTemplates';
import { formatLocalDateToYMD, parseYMDToTimestamp } from '../../lib/dateUtils';
import { Button } from '@/components/ui/button';

interface ClientProjectModalProps {
  isOpen: boolean;
  editingProject: ClientProject | null;
  currencySymbol: string;
  defaultCategory?: ProjectCategory;
  onClose: () => void;
  onSave: (project: ClientProject) => Promise<void>;
}

const CATEGORY_ICONS: Record<ProjectCategory, React.ReactNode> = {
  web_dev: <Code2 size={14} />,
  design: <Palette size={14} />,
  video: <Video size={14} />,
  consulting: <Compass size={14} />,
  custom: <Briefcase size={14} />,
};

const inputCls =
  'w-full border border-border-default rounded-lg px-3 py-2 text-xs bg-bg-surface text-text-primary placeholder:text-text-secondary outline-none focus:border-text-secondary transition-colors';

export function ClientProjectModal({
  isOpen,
  editingProject,
  currencySymbol,
  defaultCategory = 'web_dev',
  onClose,
  onSave,
}: ClientProjectModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>(defaultCategory);
  const [status, setStatus] = useState<ProjectStatus>('in_progress');
  const [totalBudget, setTotalBudget] = useState('25000');
  const [deadline, setDeadline] = useState('');
  const [revisionsIncluded, setRevisionsIncluded] = useState('2');
  const [techStackText, setTechStackText] = useState('');
  const [summary, setSummary] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setTitle(editingProject.title);
      setCategory(editingProject.category);
      setStatus(editingProject.status);
      setTotalBudget(String(editingProject.totalBudget || 0));
      setDeadline(editingProject.deadline ? formatLocalDateToYMD(new Date(editingProject.deadline)) : '');
      setRevisionsIncluded(String(editingProject.revisionsIncluded ?? 2));
      setTechStackText((editingProject.techStack || []).join(', '));
      setSummary(editingProject.summary || '');
    } else {
      const tpl = PROJECT_TEMPLATES.find((t) => t.id === defaultCategory) || PROJECT_TEMPLATES[0];
      setTitle('');
      setCategory(tpl.id);
      setStatus('in_progress');
      setTotalBudget('25000');
      setDeadline('');
      setRevisionsIncluded(String(tpl.defaultRevisions));
      setTechStackText(tpl.defaultTechStack.join(', '));
      setSummary('');
    }
  }, [isOpen, editingProject, defaultCategory]);

  if (!isOpen) return null;

  const handleSelectTemplate = (cat: ProjectCategory) => {
    setCategory(cat);
    if (!editingProject) {
      const tpl = PROJECT_TEMPLATES.find((t) => t.id === cat);
      if (tpl) {
        setRevisionsIncluded(String(tpl.defaultRevisions));
        setTechStackText(tpl.defaultTechStack.join(', '));
      }
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const parsedBudget = Math.max(0, Number(totalBudget) || 0);
      const parsedRevs = Math.max(0, parseInt(revisionsIncluded || '0', 10) || 0);
      const parsedDeadline = deadline ? parseYMDToTimestamp(deadline) : undefined;
      const techStack = techStackText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingProject) {
        await onSave({
          ...editingProject,
          title: title.trim(),
          category,
          status,
          totalBudget: parsedBudget,
          deadline: parsedDeadline,
          revisionsIncluded: parsedRevs,
          techStack,
          summary: summary.trim(),
          updatedAt: Date.now(),
        });
      } else {
        const created = buildProjectFromTemplate({
          title,
          category,
          totalBudget: parsedBudget,
          deadline: parsedDeadline,
          summary,
        });
        created.status = status;
        created.revisionsIncluded = parsedRevs;
        created.techStack = techStack;
        await onSave(created);
      }
      onClose();
    } catch (err: any) {
      console.error(err);
      alert('Failed to save project: ' + (err?.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={() => { if (!saving) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={editingProject ? 'Edit Project' : 'New One-Off Project'}
      className="fixed inset-0 z-50 bg-bg-app/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-bg-surface-raised border border-border-default rounded-xl text-text-primary max-w-xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-border-default pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-text-primary">
              {editingProject ? 'Edit Project' : 'New One-Off Project'}
            </h3>
            <p className="text-xs text-text-secondary mt-0.5">
              {editingProject
                ? 'Update project details, deadline, or revision limits.'
                : 'Auto-populates milestones & scope checklist for your craft.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary p-1 rounded-lg cursor-pointer border-0 bg-transparent"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-text-secondary">Project Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROJECT_TEMPLATES.map((tpl) => {
                const active = category === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-bg-surface border-text-primary text-text-primary'
                        : 'bg-bg-surface/60 border-border-default text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      {CATEGORY_ICONS[tpl.id]}
                      <span className="truncate">{tpl.label}</span>
                    </div>
                    <p className="text-[11px] text-text-secondary mt-0.5 truncate">{tpl.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-text-secondary">Project Title *</label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputCls}
                placeholder="e.g. SaaS Marketing Site + Razorpay Checkout"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">
                Fixed Budget ({currencySymbol})
              </label>
              <input
                type="number"
                min={0}
                value={totalBudget}
                onChange={(e) => setTotalBudget(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
                placeholder="25000"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">Target Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">Project Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className={inputCls}
              >
                <option value="discovery">Discovery</option>
                <option value="in_progress">In Progress</option>
                <option value="client_review">Client Review</option>
                <option value="completed">Completed</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-text-secondary">Included Revisions</label>
              <input
                type="number"
                min={0}
                max={25}
                value={revisionsIncluded}
                onChange={(e) => setRevisionsIncluded(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-text-secondary">
                Stack / Tools (comma separated)
              </label>
              <input
                type="text"
                value={techStackText}
                onChange={(e) => setTechStackText(e.target.value)}
                className={inputCls}
                placeholder="React, Next.js, Tailwind, Stripe"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-text-secondary">Brief / Goal (Optional)</label>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className={inputCls}
                placeholder="Key deliverables, launch goals, or client expectations..."
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-default">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving || !title.trim()}>
              {saving ? 'Saving...' : editingProject ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
