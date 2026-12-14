import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { User } from 'firebase/auth';
import type { PartialBlock } from '@blocknote/core';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';

interface DashboardNotesPanelProps {
  user: User | null;
}

const DEFAULT_BLOCKS: PartialBlock[] = [
  {
    type: 'paragraph',
    content: 'Quick project notes, deliverables, and reminders...',
  },
];

function loadSavedBlocks(storageKey: string): PartialBlock[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Rich block editor for dashboard notes using BlockNote (without AI extensions).
 */
export const DashboardNotesPanel: React.FC<DashboardNotesPanelProps> = ({ user }) => {
  const storageKey = `cf_dashboard_blocknote_${user?.uid || 'guest'}`;
  const initialContent = useMemo(() => loadSavedBlocks(storageKey) ?? DEFAULT_BLOCKS, [storageKey]);
  const saveTimerRef = useRef<number | null>(null);

  const editor = useCreateBlockNote({
    initialContent,
  });

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleChange = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(editor.document));
      } catch {
        // Ignore storage quota errors
      }
    }, 300);
  }, [editor, storageKey]);

  return (
    <div
      className="cf-blocknote-shell rounded-2xl bg-bg-app/60 p-2 sm:p-3 max-h-[16.875rem] overflow-y-auto overflow-x-hidden"
      data-color-scheme="light"
    >
      <BlockNoteView
        editor={editor}
        theme="light"
        onChange={handleChange}
      />
    </div>
  );
};

export default DashboardNotesPanel;
