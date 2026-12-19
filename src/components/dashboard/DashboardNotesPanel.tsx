import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import type { PartialBlock } from '@blocknote/core';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { db } from '../../firebase';

interface DashboardNotesPanelProps {
  user: User | null;
}

const MAX_NOTE_CONTENT_CHARS = 5000;

const DEFAULT_BLOCKS: PartialBlock[] = [
  {
    type: 'paragraph',
    content: 'Quick project notes, deliverables, and reminders...',
  },
];

function parseSavedBlocks(raw: unknown): PartialBlock[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function loadLocalBlocks(storageKey: string): PartialBlock[] | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return parseSavedBlocks(window.localStorage.getItem(storageKey));
  } catch {
    return undefined;
  }
}

/**
 * Rich block editor for dashboard notes using BlockNote, actively synced
 * across devices per user account via Firestore (`notes/dashboard_{uid}`).
 */
export const DashboardNotesPanel: React.FC<DashboardNotesPanelProps> = ({ user }) => {
  const uid = user?.uid || null;
  const storageKey = `cf_dashboard_blocknote_${uid || 'guest'}`;
  const initialContent = useMemo(() => loadLocalBlocks(storageKey) ?? DEFAULT_BLOCKS, [storageKey]);
  const saveTimerRef = useRef<number | null>(null);
  const lastSerializedRef = useRef<string>('');
  const isApplyingRemoteRef = useRef<boolean>(false);
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'too_long' | 'error'>('idle');

  const editor = useCreateBlockNote({
    initialContent,
  });

  // Real-time Firestore listener so notes stay synced across all devices for this account
  useEffect(() => {
    if (!uid) return;
    const noteRef = doc(db, 'notes', `dashboard_${uid}`);

    const unsubscribe = onSnapshot(
      noteRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const remoteRaw = typeof data?.content === 'string' ? data.content : '';
        if (!remoteRaw || remoteRaw === lastSerializedRef.current) return;

        const remoteBlocks = parseSavedBlocks(remoteRaw);
        if (!remoteBlocks) return;

        lastSerializedRef.current = remoteRaw;
        try {
          window.localStorage.setItem(storageKey, remoteRaw);
        } catch {}

        isApplyingRemoteRef.current = true;
        try {
          editor.replaceBlocks(editor.document, remoteBlocks);
          setSyncState('saved');
        } finally {
          window.setTimeout(() => {
            isApplyingRemoteRef.current = false;
          }, 0);
        }
      },
      () => {
        setSyncState('error');
      },
    );

    return () => {
      unsubscribe();
    };
  }, [editor, storageKey, uid]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleChange = useCallback(() => {
    if (isApplyingRemoteRef.current) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    if (uid) setSyncState('saving');

    saveTimerRef.current = window.setTimeout(() => {
      let serialized = '';
      try {
        serialized = JSON.stringify(editor.document);
      } catch {
        return;
      }

      if (serialized === lastSerializedRef.current) {
        if (uid) setSyncState('saved');
        return;
      }

      try {
        window.localStorage.setItem(storageKey, serialized);
      } catch {}

      if (!uid) return;
      if (serialized.length > MAX_NOTE_CONTENT_CHARS) {
        setSyncState('too_long');
        return;
      }

      lastSerializedRef.current = serialized;
      const noteRef = doc(db, 'notes', `dashboard_${uid}`);
      void setDoc(
        noteRef,
        {
          userId: uid,
          title: 'Dashboard Notes',
          content: serialized,
          updatedAt: Date.now(),
        },
        { merge: true },
      )
        .then(() => setSyncState('saved'))
        .catch(() => setSyncState('error'));
    }, 450);
  }, [editor, storageKey, uid]);

  const statusText =
    syncState === 'saving'
      ? 'Saving...'
      : syncState === 'saved'
        ? 'Synced'
        : syncState === 'too_long'
          ? 'Note too long for cloud sync'
          : syncState === 'error'
            ? 'Saved locally'
            : null;

  return (
    <div className="space-y-1.5">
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
      {uid && statusText && (
        <div className="flex justify-end px-1">
          <span className="text-[10px] text-text-secondary/80">{statusText}</span>
        </div>
      )}
    </div>
  );
};

export default DashboardNotesPanel;
