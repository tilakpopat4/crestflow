import React from 'react';
import { User } from 'firebase/auth';
import { Award, FileText, StickyNote as StickyNoteIcon } from 'lucide-react';
import { Client, WorkItem, UserProfile } from '../../types';
import StickyNotesWidget from '../StickyNotesWidget';
import AISummarizer from '../AISummarizer';

interface DashboardWorkspaceToolsProps {
  activeWorkspaceTool: 'none' | 'notes' | 'ai' | 'milestones';
  setActiveWorkspaceTool: React.Dispatch<React.SetStateAction<'none' | 'notes' | 'ai' | 'milestones'>>;
  isAiEnabled: boolean;
  journey: any;
  user: User | null;
  clients: Client[];
  workItems: WorkItem[];
  profile?: UserProfile | null;
}

export const DashboardWorkspaceTools: React.FC<DashboardWorkspaceToolsProps> = ({
  activeWorkspaceTool,
  setActiveWorkspaceTool,
  isAiEnabled,
  journey,
  user,
  clients,
  workItems,
  profile,
}) => {
  return (
    <div className="bg-bg-surface-raised border border-border-default p-4 sm:p-6 rounded-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 mb-4">
        <div>
          <h3 className="text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider">
            Workspace Tools
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            {isAiEnabled
              ? 'Quick access to scratchpad notes and Gemini AI summaries'
              : 'Quick access to scratchpad notes and client snippets'}
          </p>
        </div>
        <div className="inline-flex gap-1 p-1 bg-bg-surface rounded-lg shrink-0 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setActiveWorkspaceTool((prev) => (prev === 'notes' ? 'none' : 'notes'))}
            className={`px-3 py-1.5 rounded-full text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${
              activeWorkspaceTool === 'notes'
                ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                : 'bg-transparent text-pill-inactive-fg font-medium hover:bg-pill-hover-bg hover:text-pill-hover-fg'
            }`}
          >
            <StickyNoteIcon size={13} strokeWidth={1.5} /> Notes {activeWorkspaceTool === 'notes' ? '(Active)' : ''}
          </button>
          {isAiEnabled && (
            <button
              type="button"
              onClick={() => setActiveWorkspaceTool((prev) => (prev === 'ai' ? 'none' : 'ai'))}
              className={`px-3 py-1.5 rounded-full text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${
                activeWorkspaceTool === 'ai'
                  ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                  : 'bg-transparent text-pill-inactive-fg font-medium hover:bg-pill-hover-bg hover:text-pill-hover-fg'
              }`}
            >
              <FileText size={13} strokeWidth={1.5} /> AI Summarizer {activeWorkspaceTool === 'ai' ? '(Active)' : ''}
            </button>
          )}
          {journey && (
            <button
              type="button"
              onClick={() => setActiveWorkspaceTool((prev) => (prev === 'milestones' ? 'none' : 'milestones'))}
              className={`px-3 py-1.5 rounded-full text-xs transition-colors duration-150 flex items-center gap-1.5 cursor-pointer border-0 ${
                activeWorkspaceTool === 'milestones'
                  ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                  : 'bg-transparent text-pill-inactive-fg font-medium hover:bg-pill-hover-bg hover:text-pill-hover-fg'
              }`}
            >
              <Award size={13} strokeWidth={1.5} /> Milestones {activeWorkspaceTool === 'milestones' ? '(Active)' : ''}
            </button>
          )}
        </div>
      </div>

      {activeWorkspaceTool === 'notes' && (
        <div>
          <StickyNotesWidget user={user} clients={clients} />
        </div>
      )}

      {isAiEnabled && activeWorkspaceTool === 'ai' && (
        <div>
          <AISummarizer clients={clients} workItems={workItems} profile={profile} />
        </div>
      )}

      {activeWorkspaceTool === 'milestones' && journey && (
        <div className="bg-bg-surface border border-border-default text-text-primary p-4 sm:p-5 rounded-lg flex items-center justify-between gap-4 relative">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-bg-surface-raised border border-border-default flex items-center justify-center shrink-0 text-text-secondary">
              <Award size={20} strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider bg-bg-surface-raised text-text-secondary px-2 py-0.5 rounded-full">
                  Freelancing Journey
                </span>
                <span className="text-xs text-text-secondary tabular-figures">
                  {journey.workedDays} days worked ({journey.formattedDuration})
                </span>
              </div>
              {journey.currentAnniversary ? (
                <>
                  <h3 className="text-base font-bold mt-0.5 text-text-primary">{journey.currentAnniversary.title}!</h3>
                  <p className="text-xs text-text-secondary max-w-xl">{journey.currentAnniversary.description}</p>
                </>
              ) : (
                <p className="text-xs text-text-secondary mt-0.5">
                  Started on {journey.startDateFormatted}. Next milestone: {journey.nextMilestone?.badge || 'Career growth'}.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardWorkspaceTools;
