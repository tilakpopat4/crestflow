import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc, limit, query } from 'firebase/firestore';
import { UserPlus, Trash2, RefreshCw } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../../lib/firestoreError';
import { logAdminAudit } from '../../lib/adminExecutionService';

interface WhitelistRow {
  id: string;
  email: string;
  reason?: string;
  created_at: string;
}

/**
 * VIP Whitelist Manager.
 * Grants free VIP subscription bypass to specified email addresses via Cloud Firestore.
 * Adheres strictly to GEMINI.md: flat, restrained SaaS aesthetic with 120ms transitions.
 */
export default function AdminWhitelistManager() {
  const [whitelist, setWhitelist] = useState<WhitelistRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState('');
  const [newReason, setNewReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'subscription_whitelist'), limit(200)),
      (snapshot) => {
        const items: WhitelistRow[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          items.push({
            id: d.id,
            email: data.email || d.id,
            reason: data.reason || '',
            created_at: data.createdAt ? new Date(data.createdAt).toISOString() : new Date().toISOString()
          });
        });
        items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setWhitelist(items);
        setLoading(false);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'subscription_whitelist');
        } catch (wrapped) {
          console.warn('Error loading whitelist:', wrapped);
        }
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) return;

    setIsSubmitting(true);
    try {
      const reason = newReason.trim().slice(0, 300) || 'Approved by Admin';
      await setDoc(doc(db, 'subscription_whitelist', cleanEmail), {
        email: cleanEmail,
        reason,
        createdAt: Date.now()
      });
      await logAdminAudit({
        action: 'whitelist_add',
        target: cleanEmail,
        details: reason,
      }).catch(() => {});
      setNewEmail('');
      setNewReason('');
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `subscription_whitelist/${cleanEmail}`);
      } catch (wrapped) {
        console.error(wrapped);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async (id: string, email: string) => {
    setActionLoading(id);
    try {
      await deleteDoc(doc(db, 'subscription_whitelist', id));
      await logAdminAudit({
        action: 'whitelist_remove',
        target: email,
        details: 'Revoked VIP whitelist access',
      }).catch(() => {});
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `subscription_whitelist/${id}`);
      } catch (wrapped) {
        console.error(wrapped);
      }
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden space-y-4">
      {/* Header and Add Form */}
      <div className="p-5 border-b border-border-default">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">
              VIP Email Whitelist
            </h2>
            <p className="text-sm text-text-secondary mt-0.5">
              Whitelisted emails bypass subscriptions and receive full lifetime VIP access.
            </p>
          </div>
          <button
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 300);
            }}
            className="p-2 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-surface transition-colors duration-120 self-start sm:self-auto border-0 cursor-pointer"
            title="Refresh whitelist"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Add Email Form */}
        <form onSubmit={handleAddEmail} className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            placeholder="freelancer@example.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            required
            className="flex-1 bg-bg-surface border border-border-default rounded-lg px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-error transition-colors duration-120"
          />
          <input
            type="text"
            placeholder="Reason (e.g. VIP Partner / Beta tester)"
            value={newReason}
            onChange={(e) => setNewReason(e.target.value)}
            className="sm:w-72 bg-bg-surface border border-border-default rounded-lg px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-border-default transition-colors duration-120"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-btn-critical-bg hover:bg-btn-critical-bg text-text-primary font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center justify-center gap-2 border-0 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Whitelist</span>
          </button>
        </form>
      </div>

      {/* Whitelist Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-text-secondary text-sm">
            Loading whitelist...
          </div>
        ) : whitelist.length === 0 ? (
          <div className="p-12 text-center text-text-secondary text-sm">
            No whitelisted emails yet. Add an email above to grant full free VIP access.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-bg-surface text-text-secondary text-xs uppercase tracking-wider font-semibold border-b border-border-default">
                <th className="p-4">Email Address</th>
                <th className="p-4">Approval Reason</th>
                <th className="p-4">Granted On</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {whitelist.map((row) => {
                const isProcessing = actionLoading === row.id;

                return (
                  <tr
                    key={row.id}
                    className="hover:bg-bg-surface transition-colors duration-120"
                  >
                    <td className="p-4">
                      <span className="font-semibold text-text-primary text-sm">
                        {row.email}
                      </span>
                    </td>
                    <td className="p-4 text-text-secondary text-sm">
                      {row.reason || 'Approved by Admin'}
                    </td>
                    <td className="p-4 text-text-secondary text-xs">
                      {new Date(row.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleRemove(row.id, row.email)}
                        disabled={isProcessing}
                        className="text-text-secondary hover:text-accent-critical-critical px-2.5 py-1.5 rounded-lg hover:bg-bg-surface transition-colors duration-120 disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg inline-flex items-center gap-1.5 border-0 cursor-pointer font-medium text-xs sm:text-sm"
                        title="Remove VIP access"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
