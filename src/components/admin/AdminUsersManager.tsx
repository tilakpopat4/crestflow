import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc, limit, query } from 'firebase/firestore';
import { ShieldPlus, Trash2, Shield, Lock } from 'lucide-react';
import { SUPER_ADMIN_EMAIL } from '../../lib/adminConfig';
import { handleFirestoreError, OperationType } from '../../lib/firestoreError';
import { logAdminAudit } from '../../lib/adminExecutionService';

export interface AdminUserRecord {
  email: string;
  name?: string;
  role?: 'superadmin' | 'admin';
  addedBy?: string;
  addedAt?: number;
}

interface AdminUsersManagerProps {
  currentUserEmail?: string | null;
}

/**
 * AdminUsersManager manages administrator Google accounts in Cloud Firestore.
 * Allows the superadmin to view authorized admins and manually grant or revoke admin access.
 * Strictly adheres to GEMINI.md design standards: flat, restrained SaaS aesthetic.
 */
export default function AdminUsersManager({ currentUserEmail }: AdminUsersManagerProps) {
  const [adminList, setAdminList] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'admin_users'), limit(100)),
      (snapshot) => {
        const items: AdminUserRecord[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          const email = (data.email || d.id || '').toLowerCase().trim();
          if (email && email !== SUPER_ADMIN_EMAIL) {
            items.push({
              email,
              name: data.name || '',
              role: 'admin',
              addedBy: data.addedBy || 'tilakpopat2007@gmail.com',
              addedAt: data.addedAt || Date.now(),
            });
          }
        });
        items.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
        setAdminList(items);
        setLoading(false);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'admin_users');
        } catch (wrapped) {
          console.warn('Error fetching admin_users collection:', wrapped);
        }
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail === SUPER_ADMIN_EMAIL) {
      setNewEmail('');
      setNewName('');
      return;
    }

    setIsSubmitting(true);
    try {
      const displayName = newName.trim().slice(0, 200) || 'Admin User';
      await setDoc(doc(db, 'admin_users', cleanEmail), {
        email: cleanEmail,
        name: displayName,
        role: 'admin',
        addedBy: currentUserEmail || SUPER_ADMIN_EMAIL,
        addedAt: Date.now(),
      });
      await logAdminAudit({
        action: 'admin_add',
        target: cleanEmail,
        details: `Granted admin access (${displayName})`,
      }).catch(() => {});
      setNewEmail('');
      setNewName('');
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `admin_users/${cleanEmail}`);
      } catch (wrapped) {
        console.error(wrapped);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeAdmin = async (email: string) => {
    if (email === SUPER_ADMIN_EMAIL) return;

    setActionLoading(email);
    try {
      await deleteDoc(doc(db, 'admin_users', email));
      await logAdminAudit({
        action: 'admin_remove',
        target: email,
        details: 'Revoked administrator access',
      }).catch(() => {});
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `admin_users/${email}`);
      } catch (wrapped) {
        console.error(wrapped);
      }
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden space-y-4">
      {/* Top Header and Add Form */}
      <div className="p-5 border-b border-border-default">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <Shield className="w-5 h-5 text-accent-critical-critical" />
              <span>Authorized Admin Google Accounts</span>
            </h2>
            <p className="text-sm text-text-secondary mt-0.5">
              Only Google IDs listed here can access and administer the CrestFlow Command Center.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Admin Google Email
            </label>
            <input
              type="email"
              placeholder="e.g. administrator@gmail.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              className="w-full bg-bg-surface border border-border-default rounded-lg px-3.5 py-2 text-sm text-text-primary placeholder:text-input-placeholder focus:outline-none focus:border-input-border-error transition-colors duration-120"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
              Name or Department
            </label>
            <input
              type="text"
              placeholder="e.g. Operations / Co-founder"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-bg-surface border border-border-default rounded-lg px-3.5 py-2 text-sm text-text-primary placeholder:text-input-placeholder focus:outline-none focus:border-input-border-error transition-colors duration-120"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting || !newEmail.trim()}
              className="w-full bg-btn-critical-bg hover:bg-btn-critical-bg disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg text-text-primary px-4 py-2 rounded-lg text-sm font-semibold transition-colors duration-120 flex items-center justify-center gap-1.5 cursor-pointer border-0"
            >
              <ShieldPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Adding...' : 'Add Admin'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Admin Accounts Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-border-default bg-bg-surface text-xs font-semibold text-text-secondary uppercase tracking-wider">
              <th className="py-3 px-5">Administrator Account</th>
              <th className="py-3 px-5">Role</th>
              <th className="py-3 px-5">Description</th>
              <th className="py-3 px-5">Added Date</th>
              <th className="py-3 px-5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default">
            {/* Super Admin Permanent Row */}
            <tr className="bg-bg-surface-raised">
              <td className="py-3.5 px-5">
                <div className="font-semibold text-text-primary">
                  {SUPER_ADMIN_EMAIL}
                </div>
                <div className="text-xs text-text-secondary">
                  Platform Owner
                </div>
              </td>
              <td className="py-3.5 px-5">
                <span className="text-xs font-medium text-accent-critical-critical">
                  Super Admin
                </span>
              </td>
              <td className="py-3.5 px-5 text-text-secondary">
                Primary Root Administrator
              </td>
              <td className="py-3.5 px-5 text-text-secondary text-xs">
                Permanent
              </td>
              <td className="py-3.5 px-5 text-right">
                <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Protected</span>
                </span>
              </td>
            </tr>

            {/* Manually Added Admins */}
            {adminList.map((admin) => (
              <tr key={admin.email} className="hover:bg-bg-surface transition-colors duration-120">
                <td className="py-3.5 px-5">
                  <div className="font-medium text-text-primary">
                    {admin.email}
                  </div>
                  {admin.addedBy && (
                    <div className="text-xs text-text-secondary">
                      Added by: {admin.addedBy}
                    </div>
                  )}
                </td>
                <td className="py-3.5 px-5">
                  <span className="text-xs font-medium text-text-secondary">
                    Admin
                  </span>
                </td>
                <td className="py-3.5 px-5 text-text-secondary">
                  {admin.name || '—'}
                </td>
                <td className="py-3.5 px-5 text-text-secondary text-xs">
                  {admin.addedAt ? new Date(admin.addedAt).toLocaleDateString() : '—'}
                </td>
                <td className="py-3.5 px-5 text-right">
                  <button
                    onClick={() => handleRevokeAdmin(admin.email)}
                    disabled={actionLoading === admin.email}
                    className="p-1.5 text-text-secondary hover:text-accent-critical-critical rounded transition-colors duration-120 border-0 bg-transparent cursor-pointer disabled:bg-btn-disabled-bg disabled:text-btn-disabled-fg"
                    title={`Revoke admin privileges for ${admin.email}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}

            {adminList.length === 0 && !loading && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-text-secondary">
                  No additional administrators added. Only {SUPER_ADMIN_EMAIL} has access.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
