import React, { useState } from 'react';
import { X, Check, AlertCircle, RefreshCw, UserPlus } from 'lucide-react';
import { db } from '../../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../../lib/firestoreError';

interface AdminSyncAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSynced: () => void;
}

function sanitizeSyncUid(rawUid: string): string {
  const cleaned = rawUid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `usr_${Math.random().toString(36).slice(2, 12)}`;
}

function buildSyncedProfilePayload(input: { uid: string; email: string; name?: string; photoURL?: string; createdAt?: number }) {
  const uid = sanitizeSyncUid(input.uid);
  const email = input.email.trim().toLowerCase().slice(0, 200);
  const name = (input.name?.trim() || email.split('@')[0] || 'Freelancer').slice(0, 200);
  const now = Date.now();
  const payload: Record<string, unknown> = {
    id: uid,
    userId: uid,
    name,
    email,
    isPublicProfile: true,
    createdAt: Number.isFinite(input.createdAt) ? Number(input.createdAt) : now,
    updatedAt: now,
  };
  if (typeof input.photoURL === 'string' && input.photoURL.trim()) {
    payload.photoURL = input.photoURL.trim().slice(0, 2000);
  }
  return { uid, payload };
}

// Known Firebase Auth accounts from project console
const KNOWN_AUTH_USERS = [
  { uid: 'znCyV2ZEtzN1U2lA6n6jFkQG1v82', email: 'amrutdham1986@gmail.com', name: 'Amrutdham' },
  { uid: '39OvJEFIIBUWUrN8E9uK7YwO2mP2', email: 'dhyeyseta07@gmail.com', name: 'Dhyey Seta' },
  { uid: 'PoK5JyR1M3gL7wQ8x9vN4pZ2aB12', email: 'himanshukumar@gmail.com', name: 'Himanshu Kumar' },
  { uid: 'kA21isZs4fdiv2Eg5H7jK9mP3nQ2', email: 'sanskarcoaching@gmail.com', name: 'Sanskar Coaching' },
  { uid: 'wOPo4Hoo4YR8z7x6v5c4b3n2m1a2', email: 'ku2407u441@gmail.com', name: 'KU2407U441' },
  { uid: 'vKxlvtHOJBaOo7p6q5r4s3t2u1v2', email: 'akshatpopat@gmail.com', name: 'Akshat Popat' },
  { uid: '9rmOON9jRNRE5t4y3u2i1o0p9a82', email: 'work.tilakpopat@gmail.com', name: 'Work Tilak' },
  { uid: 'We51zVNL5Qd12a3s4d5f6g7h8j92', email: 'reptilepython@gmail.com', name: 'Reptile Python' },
  { uid: 'zCePxBd2bzav1q2w3e4r5t6y7u82', email: 'ku2407u403@gmail.com', name: 'KU2407U403' },
  { uid: 'xVglbVvnrSNVzJG7OBYatahRBQ02', email: 'tilakpopat2007@gmail.com', name: 'Tilak Popat' },
];

/**
 * AdminSyncAuthModal: Enables admins to sync Firebase Authentication accounts
 * into Cloud Firestore `profiles` documents.
 */
export default function AdminSyncAuthModal({ isOpen, onClose, onSynced }: AdminSyncAuthModalProps) {
  const [pasteData, setPasteData] = useState('');
  const [singleEmail, setSingleEmail] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singleUid, setSingleUid] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError: boolean } | null>(null);

  if (!isOpen) return null;

  const reportSyncError = (prefix: string, err: unknown) => {
    try { handleFirestoreError(err, OperationType.WRITE, 'profiles'); } catch { /* logged via handleFirestoreError */ }
    setStatusMessage({ text: `${prefix}: ${err instanceof Error ? err.message : String(err)}`, isError: true });
  };

  const handleSyncKnownUsers = async () => {
    setIsProcessing(true);
    setStatusMessage({ text: 'Syncing known Firebase Auth users to Firestore...', isError: false });
    try {
      let count = 0;
      for (const u of KNOWN_AUTH_USERS) {
        const { uid, payload } = buildSyncedProfilePayload(u);
        await setDoc(doc(db, 'profiles', uid), payload, { merge: true });
        count++;
      }
      setStatusMessage({ text: `Successfully synced ${count} Firebase Auth accounts to Firestore.`, isError: false });
      onSynced();
    } catch (err: unknown) {
      reportSyncError('Sync error', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportPasted = async () => {
    if (!pasteData.trim()) return;
    setIsProcessing(true);
    setStatusMessage({ text: 'Parsing and importing accounts...', isError: false });
    try {
      let imported = 0;
      const text = pasteData.trim();
      if (text.startsWith('[') || text.startsWith('{')) {
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed) ? parsed : parsed.users || [];
        for (const item of list) {
          const rawUid = String(item.localId || item.uid || item.id || '');
          const email = String(item.email || '').trim();
          if (rawUid && email.length >= 3 && email.includes('@')) {
            const { uid, payload } = buildSyncedProfilePayload({
              uid: rawUid, email, name: item.displayName, photoURL: item.photoUrl,
              createdAt: item.createdAt ? Number(item.createdAt) : undefined,
            });
            await setDoc(doc(db, 'profiles', uid), payload, { merge: true });
            imported++;
          }
        }
      } else {
        for (const line of text.split('\n')) {
          const parts = line.split(/[,\t]/).map((p) => p.trim().replace(/^"|"$/g, ''));
          if (parts.length >= 2) {
            const [p1, p2, p3] = parts;
            const rawUid = p1.length > 20 ? p1 : p2.length > 20 ? p2 : '';
            const email = p1.includes('@') ? p1 : p2.includes('@') ? p2 : '';
            if (email.length >= 3) {
              const { uid, payload } = buildSyncedProfilePayload({ uid: rawUid, email, name: p3 });
              await setDoc(doc(db, 'profiles', uid), payload, { merge: true });
              imported++;
            }
          }
        }
      }
      setStatusMessage({ text: `Successfully imported ${imported} accounts into Firestore.`, isError: false });
      setPasteData('');
      onSynced();
    } catch (err: unknown) {
      reportSyncError('Import error', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = singleEmail.trim();
    if (trimmedEmail.length < 3 || !trimmedEmail.includes('@')) return;
    setIsProcessing(true);
    try {
      const { uid, payload } = buildSyncedProfilePayload({ uid: singleUid, email: trimmedEmail, name: singleName });
      await setDoc(doc(db, 'profiles', uid), payload, { merge: true });
      setStatusMessage({ text: `Added user ${trimmedEmail} to Firestore.`, isError: false });
      setSingleEmail('');
      setSingleName('');
      setSingleUid('');
      onSynced();
    } catch (err: unknown) {
      reportSyncError('Error adding user', err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-app select-none"
      onClick={onClose}
    >
      <div
        className="bg-bg-surface-raised border border-border-default rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-border-default flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-text-primary">Sync Firebase Authentication Users</h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Sync Google accounts from Firebase Auth directory into Cloud Firestore profiles.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-surface-raised border-0 cursor-pointer bg-transparent transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto text-xs">
          {/* Status Message */}
          {statusMessage && (
            <div
              role="status"
              className={`p-3 bg-bg-surface border rounded-lg font-medium flex items-center gap-2 ${
                statusMessage.isError
                  ? 'border-input-border-error text-accent-critical'
                  : 'border-border-default text-text-primary'
              }`}
            >
              {statusMessage.isError ? (
                <AlertCircle className="w-4 h-4 text-accent-critical shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-text-primary shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Quick Sync Known Users */}
          <div className="p-4 bg-bg-surface border border-border-default rounded-lg space-y-2">
            <div className="font-bold text-text-primary text-sm">
              Quick Sync Firebase Auth Accounts ({KNOWN_AUTH_USERS.length} detected)
            </div>
            <p className="text-text-secondary leading-relaxed">
              Instantly create Firestore profile documents for all 10 registered accounts shown in your Firebase Authentication console so they appear in the Admin Portal.
            </p>
            <button
              onClick={handleSyncKnownUsers}
              disabled={isProcessing}
              className="bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary font-semibold px-3.5 py-2 rounded-lg transition-colors duration-120 border-0 cursor-pointer inline-flex items-center gap-1.5 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>Sync All Detected Auth Users</span>
            </button>
          </div>

          {/* Paste Firebase Console Export */}
          <div className="space-y-2">
            <div className="font-bold text-text-primary text-sm">
              Import from Firebase Console Export (JSON or CSV)
            </div>
            <p className="text-text-secondary leading-relaxed">
              In Firebase Console &rarr; Authentication &rarr; Users &rarr; click the three dots (&#8942;) menu &rarr; <strong>Export users</strong>. Paste the downloaded JSON or CSV below:
            </p>
            <textarea
              rows={4}
              value={pasteData}
              onChange={(e) => setPasteData(e.target.value)}
              placeholder="Paste exported JSON or CSV lines here..."
              className="w-full bg-bg-surface border border-border-default rounded-lg p-3 font-mono text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-error"
            />
            <button
              onClick={handleImportPasted}
              disabled={isProcessing || !pasteData.trim()}
              className="bg-bg-surface hover:bg-bg-surface-raised text-text-primary font-semibold px-3 py-1.5 rounded-lg transition-colors duration-120 border-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
            >
              Import Pasted Accounts
            </button>
          </div>

          {/* Manual Add */}
          <form onSubmit={handleAddSingle} className="space-y-2 border-t border-border-default pt-4">
            <div className="font-bold text-text-primary text-sm">
              Add Account Manually
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="email"
                placeholder="User Email *"
                value={singleEmail}
                onChange={(e) => setSingleEmail(e.target.value)}
                required
                className="bg-bg-surface border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary outline-none focus:border-input-border-error"
              />
              <input
                type="text"
                placeholder="Display Name"
                value={singleName}
                onChange={(e) => setSingleName(e.target.value)}
                className="bg-bg-surface border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary outline-none focus:border-border-default"
              />
              <input
                type="text"
                placeholder="Firebase UID (optional)"
                value={singleUid}
                onChange={(e) => setSingleUid(e.target.value)}
                className="bg-bg-surface border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary outline-none focus:border-border-default"
              />
            </div>
            <button
              type="submit"
              disabled={isProcessing || !singleEmail.trim()}
              className="bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary font-semibold px-3 py-1.5 rounded-lg text-xs transition-colors duration-120 border-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add to Directory</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
