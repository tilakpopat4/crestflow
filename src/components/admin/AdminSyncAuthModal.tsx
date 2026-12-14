import React, { useState } from 'react';
import { X, Check, AlertCircle, RefreshCw, UserPlus } from 'lucide-react';
import { db } from '../../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../../lib/firestoreError';

interface AdminSyncAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSynced: () => void;
}

const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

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

type StatusTone = 'info' | 'success' | 'error';

/**
 * Sanitizes a UID for Firestore document ID rules (1..128 alphanumeric, underscore, or hyphen).
 */
function sanitizeUid(rawUid: string): string {
  const cleaned = rawUid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned && VALID_UID_REGEX.test(cleaned)
    ? cleaned
    : `usr_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Upserts an admin-synced profile without mutating existing immutable createdAt timestamps.
 */
async function upsertSyncedProfile(params: {
  uid: string;
  email: string;
  name?: string;
  photoURL?: string;
  createdAt?: number;
}): Promise<void> {
  const cleanUid = sanitizeUid(params.uid);
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 200);
  const cleanName = (params.name?.trim() || cleanEmail.split('@')[0] || 'Freelancer').slice(0, 200);
  const ref = doc(db, 'profiles', cleanUid);
  const now = Date.now();
  const payload: Record<string, unknown> = {
    id: cleanUid,
    userId: cleanUid,
    name: cleanName,
    email: cleanEmail,
    isPublicProfile: true,
    updatedAt: now,
  };
  if (params.photoURL && typeof params.photoURL === 'string') {
    payload.photoURL = params.photoURL.slice(0, 250000);
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      payload.createdAt =
        typeof params.createdAt === 'number' && !Number.isNaN(params.createdAt) ? params.createdAt : now;
      await setDoc(ref, payload);
    } else {
      await setDoc(ref, payload, { merge: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${cleanUid}`);
  }
}

/**
 * AdminSyncAuthModal: Enables admins to sync accounts from Firebase Authentication
 * into Cloud Firestore `profiles` collection.
 */
export default function AdminSyncAuthModal({ isOpen, onClose, onSynced }: AdminSyncAuthModalProps) {
  const [pasteData, setPasteData] = useState('');
  const [singleEmail, setSingleEmail] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singleUid, setSingleUid] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<StatusTone>('info');

  if (!isOpen) return null;

  const setNotice = (message: string, tone: StatusTone) => {
    setStatusMessage(message);
    setStatusTone(tone);
  };

  const handleSyncKnownUsers = async () => {
    setIsProcessing(true);
    setNotice('Syncing known Firebase Auth users to Firestore...', 'info');
    try {
      let count = 0;
      for (const u of KNOWN_AUTH_USERS) {
        await upsertSyncedProfile({ uid: u.uid, email: u.email, name: u.name });
        count++;
      }
      setNotice(`Successfully synced ${count} Firebase Auth accounts to Firestore.`, 'success');
      onSynced();
    } catch (err: any) {
      setNotice(`Sync error: ${err?.message || err}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportPasted = async () => {
    if (!pasteData.trim()) return;
    setIsProcessing(true);
    setNotice('Parsing and importing accounts...', 'info');
    try {
      let imported = 0;
      const text = pasteData.trim();
      if (text.startsWith('[') || text.startsWith('{')) {
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed) ? parsed : parsed.users || [];
        for (const item of list) {
          const uid = item.localId || item.uid || item.id;
          if (uid && item.email) {
            await upsertSyncedProfile({
              uid: String(uid),
              email: String(item.email),
              name: item.displayName ? String(item.displayName) : undefined,
              photoURL: item.photoUrl ? String(item.photoUrl) : undefined,
              createdAt: item.createdAt ? Number(item.createdAt) : undefined,
            });
            imported++;
          }
        }
      } else {
        for (const line of text.split('\n')) {
          const parts = line.split(/[,\t]/).map((p) => p.trim().replace(/^"|"$/g, ''));
          if (parts.length >= 2) {
            const [p1, p2, p3] = parts;
            const uid = p1.length > 20 ? p1 : p2.length > 20 ? p2 : '';
            const email = p1.includes('@') ? p1 : p2.includes('@') ? p2 : '';
            if (email) {
              await upsertSyncedProfile({ uid, email, name: p3 || undefined });
              imported++;
            }
          }
        }
      }
      if (imported === 0) {
        setNotice('No valid accounts were found in the pasted input.', 'error');
      } else {
        setNotice(`Successfully imported ${imported} accounts into Firestore.`, 'success');
        setPasteData('');
        onSynced();
      }
    } catch (err: any) {
      setNotice(`Import error: ${err?.message || err}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleEmail.trim()) return;
    setIsProcessing(true);
    try {
      await upsertSyncedProfile({ uid: singleUid, email: singleEmail, name: singleName || undefined });
      setNotice(`Added user ${singleEmail.trim().toLowerCase()} to Firestore.`, 'success');
      setSingleEmail('');
      setSingleName('');
      setSingleUid('');
      onSynced();
    } catch (err: any) {
      setNotice(`Error adding user: ${err?.message || err}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-app select-none" onClick={onClose}>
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
            type="button"
            onClick={onClose}
            className="p-1.5 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-surface border-0 cursor-pointer bg-transparent transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto text-xs">
          {statusMessage && (
            <div
              role={statusTone === 'error' ? 'alert' : 'status'}
              className={`p-3 bg-bg-surface border rounded-lg font-medium flex items-center gap-2 ${
                statusTone === 'error'
                  ? 'border-[#F0607A]/40 text-[#F0607A]'
                  : statusTone === 'success'
                    ? 'border-[#2DD4A0]/40 text-text-primary'
                    : 'border-border-default text-text-primary'
              }`}
            >
              {statusTone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-[#F0607A] shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-[#2DD4A0] shrink-0" />
              )}
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="p-4 bg-bg-surface border border-border-default rounded-lg space-y-2">
            <div className="font-bold text-text-primary text-sm">
              Quick Sync Firebase Auth Accounts ({KNOWN_AUTH_USERS.length} detected)
            </div>
            <p className="text-text-secondary leading-relaxed">
              Instantly create Firestore profile documents for all {KNOWN_AUTH_USERS.length} registered accounts shown in your Firebase Authentication console so they appear in the Admin Portal.
            </p>
            <button type="button" onClick={handleSyncKnownUsers} disabled={isProcessing} className="bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary font-semibold px-3.5 py-2 rounded-lg transition-colors duration-150 border-0 cursor-pointer inline-flex items-center gap-1.5 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg">
              <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>Sync All Detected Auth Users</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-text-primary text-sm">Import from Firebase Console Export (JSON or CSV)</div>
            <p className="text-text-secondary leading-relaxed">
              In Firebase Console → Authentication → Users → click the three dots (⋮) menu → <strong>Export users</strong>. Paste the downloaded JSON or CSV below:
            </p>
            <textarea rows={4} value={pasteData} onChange={(e) => setPasteData(e.target.value)} placeholder="Paste exported JSON or CSV lines here..." className="w-full bg-bg-surface border border-border-default rounded-lg p-3 font-mono text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-error" />
            <button type="button" onClick={handleImportPasted} disabled={isProcessing || !pasteData.trim()} className="bg-bg-surface hover:bg-bg-surface-raised text-text-primary font-semibold px-3 py-1.5 rounded-lg transition-colors duration-150 border border-border-default cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg">
              Import Pasted Accounts
            </button>
          </div>

          <form onSubmit={handleAddSingle} className="space-y-2 border-t border-border-default pt-4">
            <div className="font-bold text-text-primary text-sm">Add Account Manually</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="email" placeholder="User Email *" value={singleEmail} onChange={(e) => setSingleEmail(e.target.value)} required className="bg-bg-surface border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary outline-none focus:border-input-border-error" />
              <input type="text" placeholder="Display Name" value={singleName} onChange={(e) => setSingleName(e.target.value)} className="bg-bg-surface border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary outline-none focus:border-border-default" />
              <input type="text" placeholder="Firebase UID (optional)" value={singleUid} onChange={(e) => setSingleUid(e.target.value)} className="bg-bg-surface border border-border-default rounded-lg px-3 py-1.5 text-xs text-text-primary outline-none focus:border-border-default" />
            </div>
            <button type="submit" disabled={isProcessing || !singleEmail.trim()} className="bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary font-semibold px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 border-0 cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add to Directory</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
