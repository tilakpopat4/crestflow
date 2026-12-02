import React, { useState } from 'react';
import { Client, WorkItem, UserProfile } from '../types';
import { FileText, Lock, Copy, Calendar, Loader2 } from 'lucide-react';
import { useAiSummarizerConfig } from '../lib/aiConfig';
import { useAccess } from '../hooks/useAccess';

interface AISummarizerProps {
  clients: Client[];
  workItems: WorkItem[];
  profile: UserProfile | null | undefined;
}

export default function AISummarizer({ clients, workItems, profile }: AISummarizerProps) {
  const { isEnabled: isAiEnabled } = useAiSummarizerConfig();
  const access = useAccess();
  const [targetDate, setTargetDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [summary, setSummary] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!access.requireAccess('ai_summary', 'Summarize deliverables and draft client portfolio notes.')) {
      return;
    }
    setIsGenerating(true);
    setError(null);
    setSummary('');
    setCopied(false);
    try {
      const upToDate = new Date(targetDate);
      upToDate.setHours(23, 59, 59, 999);

      const { generateWorkSummary } = await import('../lib/geminiService');
      const generatedText = await generateWorkSummary(clients, workItems, upToDate, profile);
      setSummary(generatedText);
    } catch (err: any) {
      if (err?.code === 'ENTITLEMENT_REQUIRED') {
        access.requireAccess('ai_summary');
      }
      setError(err.message || 'Failed to generate summary.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (summary) {
      navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isAiEnabled) return null;

  return (
    <div className="bg-bg-surface border border-border-default rounded-lg overflow-hidden flex flex-col mt-6">
      <div className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-bg-surface-raised border-b border-border-default">
        <div>
          <h3 className="text-base font-semibold text-text-primary flex items-center gap-2">
            <FileText className="text-text-secondary" size={18} strokeWidth={1.5} />
            AI Work Summarizer
          </h3>
          <p className="text-xs text-text-secondary mt-1">
            Generate a concise summary of your work experience and achievements up to a specific date.
          </p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-40">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Calendar size={14} strokeWidth={1.5} className="text-text-secondary" />
            </div>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              className="pl-9 w-full h-10 rounded-lg border border-input-border text-xs bg-input-bg text-input-fg focus:border-input-border-focus"
            />
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="flex items-center gap-2 bg-btn-primary-bg hover:bg-btn-primary-hover disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg text-btn-primary-fg px-4 h-10 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0"
          >
            {isGenerating ? <Loader2 size={14} strokeWidth={1.5} className="animate-spin" /> : !access.canWrite ? <Lock size={14} strokeWidth={1.5} /> : <FileText size={14} strokeWidth={1.5} />}
            {isGenerating ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>

      <div className="p-5 bg-bg-surface">
        {error && (
          <div className="p-3 bg-bg-inset border border-input-border-error text-accent-critical-critical font-bold rounded-lg text-sm mb-4">
            {error}
          </div>
        )}

        {!summary && !isGenerating && !error && (
          <div className="text-center py-6 text-text-secondary text-xs">
            Select a date and click &quot;Generate&quot; to create your AI summary.
          </div>
        )}

        {isGenerating && (
          <div className="py-6 flex flex-col items-center justify-center gap-2 select-none">
            <div className="w-5 h-5 rounded-full border-2 border-text-primary border-t-transparent animate-spin" />
            <span className="text-xs text-text-secondary">Generating summary...</span>
          </div>
        )}

        {summary && !isGenerating && (
          <div className="relative group">
            <div className="absolute -top-3 -right-3">
              <button
                onClick={handleCopy}
                className="p-2 bg-btn-secondary-bg hover:bg-btn-secondary-hover border border-btn-secondary-border rounded-lg text-btn-secondary-fg transition-colors duration-150 cursor-pointer"
                title="Copy to clipboard"
              >
                {copied ? <span className="text-xs font-semibold text-text-primary px-1">Copied!</span> : <Copy size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <p className="text-text-primary text-sm sm:text-base leading-relaxed bg-bg-surface-raised p-5 rounded-lg border border-border-default">
              {summary}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
