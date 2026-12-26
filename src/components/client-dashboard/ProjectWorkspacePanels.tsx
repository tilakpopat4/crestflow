import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
} from 'lucide-react';
import {
  ClientProject,
  ProjectCredentialEntry,
  ProjectLinks,
  ProjectScopeItem,
} from '../../types';
import { computeProjectMetrics } from '../../lib/projectTemplates';
import { FreelancerCraftConfig, getFreelancerCraftConfig } from '../../lib/freelancerCraft';
import { generateUUID } from '../../lib/utils';
import { Button } from '@/components/ui/button';

interface ProjectWorkspacePanelsProps {
  project: ClientProject;
  craftConfig?: FreelancerCraftConfig;
  onUpdateProject: (updated: ClientProject) => Promise<void>;
}

export function ProjectWorkspacePanels({
  project,
  craftConfig: providedCraftConfig,
  onUpdateProject,
}: ProjectWorkspacePanelsProps) {
  const craftConfig = providedCraftConfig || getFreelancerCraftConfig(null);
  const [newScopeLabel, setNewScopeLabel] = useState('');
  const [credLabel, setCredLabel] = useState('');
  const [credUser, setCredUser] = useState('');
  const [credSecret, setCredSecret] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [linksDraft, setLinksDraft] = useState<ProjectLinks>(project.links || {});
  const [notesDraft, setNotesDraft] = useState(project.handoverNotes || '');

  React.useEffect(() => {
    setLinksDraft(project.links || {});
    setNotesDraft(project.handoverNotes || '');
  }, [project.id, project.links, project.handoverNotes]);

  const metrics = computeProjectMetrics(project);

  const handleCopy = async (id: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      alert('Failed to copy to clipboard.');
    }
  };

  const handleToggleScope = async (itemId: string) => {
    const nextScope: ProjectScopeItem[] = project.scopeItems.map((s) =>
      s.id === itemId ? { ...s, done: !s.done } : s,
    );
    try {
      await onUpdateProject({ ...project, scopeItems: nextScope });
    } catch (err: any) {
      alert('Failed to update scope item: ' + (err?.message || String(err)));
    }
  };

  const handleAddScope = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScopeLabel.trim()) return;
    const nextScope: ProjectScopeItem[] = [
      ...project.scopeItems,
      { id: generateUUID(), label: newScopeLabel.trim(), done: false },
    ];
    try {
      await onUpdateProject({ ...project, scopeItems: nextScope });
      setNewScopeLabel('');
    } catch (err: any) {
      alert('Failed to add scope item: ' + (err?.message || String(err)));
    }
  };

  const handleDeleteScope = async (itemId: string) => {
    try {
      await onUpdateProject({
        ...project,
        scopeItems: project.scopeItems.filter((s) => s.id !== itemId),
      });
    } catch (err: any) {
      alert('Failed to delete scope item: ' + (err?.message || String(err)));
    }
  };

  const handleStepRevisions = async (delta: number) => {
    const next = Math.max(0, (project.revisionsUsed || 0) + delta);
    try {
      await onUpdateProject({ ...project, revisionsUsed: next });
    } catch (err: any) {
      alert('Failed to update revisions: ' + (err?.message || String(err)));
    }
  };

  const handleSaveLinks = async () => {
    try {
      await onUpdateProject({ ...project, links: linksDraft });
    } catch (err: any) {
      alert('Failed to save links: ' + (err?.message || String(err)));
    }
  };

  const handleAddCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credLabel.trim() || !credSecret.trim()) return;
    const entry: ProjectCredentialEntry = {
      id: generateUUID(),
      label: credLabel.trim(),
      username: credUser.trim() || undefined,
      secret: credSecret.trim(),
    };
    try {
      await onUpdateProject({
        ...project,
        credentials: [...(project.credentials || []), entry],
      });
      setCredLabel('');
      setCredUser('');
      setCredSecret('');
    } catch (err: any) {
      alert('Failed to add credential: ' + (err?.message || String(err)));
    }
  };

  const handleDeleteCredential = async (id: string) => {
    try {
      await onUpdateProject({
        ...project,
        credentials: (project.credentials || []).filter((c) => c.id !== id),
      });
    } catch (err: any) {
      alert('Failed to delete credential: ' + (err?.message || String(err)));
    }
  };

  const handleSaveNotes = async () => {
    await onUpdateProject({ ...project, handoverNotes: notesDraft });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Scope & Revision Guardrail */}
      <div className="bg-bg-surface border border-border-default rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-text-primary">Scope &amp; Revisions</h4>
            <p className="text-xs text-text-secondary font-mono tabular-nums">
              {metrics.doneScope}/{project.scopeItems.length} deliverables done ({metrics.scopePct}%)
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs ${
              metrics.isOverRevisions
                ? 'border-[#F0607A]/50 bg-[#F0607A]/10 text-[#F0607A]'
                : 'border-border-default bg-bg-surface-raised text-text-primary'
            }`}
          >
            {metrics.isOverRevisions && <AlertTriangle size={13} />}
            <span className="font-mono tabular-nums">
              Rev {project.revisionsUsed}/{project.revisionsIncluded}
            </span>
            <button
              type="button"
              onClick={() => handleStepRevisions(-1)}
              className="px-1.5 py-0.5 rounded bg-bg-surface border border-border-default text-[11px] cursor-pointer hover:text-text-primary"
              title="Decrease revision count"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => handleStepRevisions(1)}
              className="px-1.5 py-0.5 rounded bg-bg-surface border border-border-default text-[11px] cursor-pointer hover:text-text-primary"
              title="Log a client revision round"
            >
              +
            </button>
          </div>
        </div>

        {metrics.isOverRevisions && (
          <div className="flex items-center gap-2 text-xs text-[#F0607A] bg-[#F0607A]/10 border border-[#F0607A]/30 rounded-lg px-3 py-2">
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              Revision limit exceeded ({project.revisionsUsed} used vs {project.revisionsIncluded} included). Consider adding a paid change-request milestone.
            </span>
          </div>
        )}

        <div className="h-1.5 w-full rounded-full bg-bg-surface-raised overflow-hidden">
          <div
            className="h-full bg-[#2DD4A0] transition-all duration-200"
            style={{ width: `${metrics.scopePct}%` }}
          />
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {project.scopeItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-bg-surface-raised border border-border-default/70"
            >
              <button
                type="button"
                onClick={() => handleToggleScope(item.id)}
                className="flex items-center gap-2 text-left min-w-0 flex-1 bg-transparent border-0 p-0 cursor-pointer"
              >
                {item.done ? (
                  <CheckSquare size={15} className="text-[#2DD4A0] shrink-0" />
                ) : (
                  <Square size={15} className="text-text-secondary shrink-0" />
                )}
                <span
                  className={`text-xs truncate ${
                    item.done ? 'line-through text-text-secondary' : 'text-text-primary'
                  }`}
                >
                  {item.label}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleDeleteScope(item.id)}
                className="p-1 text-text-secondary hover:text-[#F0607A] bg-transparent border-0 cursor-pointer shrink-0"
                title="Remove scope item"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddScope} className="flex gap-2">
          <input
            type="text"
            value={newScopeLabel}
            onChange={(e) => setNewScopeLabel(e.target.value)}
            placeholder="Add deliverable or feature to scope..."
            className="flex-1 border border-border-default rounded-lg px-3 py-1.5 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none focus:border-text-secondary"
          />
          <Button type="submit" variant="secondary" size="sm" className="gap-1 shrink-0" disabled={!newScopeLabel.trim()}>
            <Plus size={13} />
            <span>Add</span>
          </Button>
        </form>
      </div>

      {/* Links, Env/Credentials Vault & Handover Notes */}
      <div className="bg-bg-surface border border-border-default rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Link2 size={15} className="text-text-secondary" />
            <h4 className="text-sm font-semibold text-text-primary">Links &amp; Handover Hub</h4>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleSaveLinks}
            className="h-7 px-2.5 text-[11px]"
          >
            Save Links
          </Button>
        </div>

        <div className="space-y-2">
          {craftConfig.linkFields.map(({ key, label, placeholder }) => {
            const val = linksDraft[key] || '';
            return (
              <div key={key} className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-text-secondary w-28 shrink-0 truncate">
                  {label}
                </span>
                <input
                  type="url"
                  value={val}
                  onChange={(e) => setLinksDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                  onBlur={handleSaveLinks}
                  placeholder={placeholder}
                  className="flex-1 border border-border-default rounded-lg px-2.5 py-1 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none focus:border-text-secondary min-w-0"
                />
                {val && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopy(`link-${key}`, val)}
                      className="p-1.5 rounded-lg bg-bg-surface-raised border border-border-default text-text-secondary hover:text-text-primary cursor-pointer shrink-0"
                      title="Copy URL"
                    >
                      {copiedId === `link-${key}` ? <Check size={12} className="text-[#2DD4A0]" /> : <Copy size={12} />}
                    </button>
                    <a
                      href={val}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-bg-surface-raised border border-border-default text-text-secondary hover:text-text-primary shrink-0"
                      title="Open URL"
                    >
                      <ExternalLink size={12} />
                    </a>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-border-default pt-3 space-y-2.5">
          <div className="flex items-center gap-1.5">
            <KeyRound size={14} className="text-text-secondary" />
            <h5 className="text-xs font-semibold text-text-primary">
              {craftConfig.vaultTitle} ({(project.credentials || []).length})
            </h5>
          </div>

          {(project.credentials || []).length > 0 && (
            <div className="space-y-1.5">
              {(project.credentials || []).map((cred) => {
                const isRevealed = !!revealedIds[cred.id];
                return (
                  <div
                    key={cred.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-bg-surface-raised border border-border-default text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-text-primary">{cred.label}</span>
                      {cred.username && (
                        <span className="text-text-secondary ml-2 font-mono text-[11px]">
                          {cred.username}
                        </span>
                      )}
                      <span className="text-text-secondary ml-2 font-mono text-[11px]">
                        {isRevealed ? cred.secret : '••••••••'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => ({ ...prev, [cred.id]: !prev[cred.id] }))
                        }
                        className="p-1 text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
                        title={isRevealed ? 'Hide' : 'Reveal'}
                      >
                        {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(`cred-${cred.id}`, cred.secret)}
                        className="p-1 text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
                        title="Copy value"
                      >
                        {copiedId === `cred-${cred.id}` ? (
                          <Check size={12} className="text-[#2DD4A0]" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCredential(cred.id)}
                        className="p-1 text-text-secondary hover:text-[#F0607A] bg-transparent border-0 cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleAddCredential} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={credLabel}
              onChange={(e) => setCredLabel(e.target.value)}
              placeholder={craftConfig.vaultPlaceholderLabel}
              className="border border-border-default rounded-lg px-2.5 py-1 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none"
            />
            <input
              type="text"
              value={credUser}
              onChange={(e) => setCredUser(e.target.value)}
              placeholder="User / ID (optional)"
              className="border border-border-default rounded-lg px-2.5 py-1 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="password"
                value={credSecret}
                onChange={(e) => setCredSecret(e.target.value)}
                placeholder="Key / Pass"
                className="flex-1 min-w-0 border border-border-default rounded-lg px-2.5 py-1 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none"
              />
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                className="px-2.5 shrink-0"
                disabled={!credLabel.trim() || !credSecret.trim()}
              >
                <Plus size={12} />
              </Button>
            </div>
          </form>
        </div>

        <div className="border-t border-border-default pt-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-text-primary">Handover &amp; Deployment Notes</label>
            <button
              type="button"
              onClick={handleSaveNotes}
              className="text-[11px] text-text-secondary hover:text-text-primary bg-transparent border-0 cursor-pointer"
            >
              Save Notes
            </button>
          </div>
          <textarea
            rows={2}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            onBlur={handleSaveNotes}
            placeholder={craftConfig.notesPlaceholder}
            className="w-full border border-border-default rounded-lg px-3 py-2 text-xs bg-bg-surface-raised text-text-primary placeholder:text-text-secondary outline-none focus:border-text-secondary"
          />
        </div>
      </div>
    </div>
  );
}
