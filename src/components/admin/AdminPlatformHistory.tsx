import React, { useState } from 'react';
import { Search, RefreshCw, FileText, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { AdminUserUnified, PlatformHistoryStats } from '../../hooks/useAdminUsersAndHistory';

interface AdminPlatformHistoryProps {
  users: AdminUserUnified[];
  stats: PlatformHistoryStats;
  loading: boolean;
  onRefresh: () => void;
}

/**
 * AdminPlatformHistory: Global audit trail and activity feed for all historical
 * transactions, invoices, and metrics across every freelancer on CrestFlow.
 * Strictly adheres to GEMINI.md: text status with 6px dot, no colored pills, 120ms transitions.
 */
export default function AdminPlatformHistory({
  users,
  stats,
  loading,
  onRefresh,
}: AdminPlatformHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'invoiced' | 'draft' | 'overdue'>('all');

  // Flatten all invoices across all users into a global list
  const allInvoices = users.flatMap((u) =>
    (u.invoices || []).map((inv) => ({
      ...inv,
      freelancerName: u.name,
      freelancerEmail: u.email,
      freelancerUid: u.id,
    }))
  );

  // Sort by invoice creation date descending
  allInvoices.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const filteredInvoices = allInvoices.filter((inv) => {
    if (statusFilter !== 'all' && (inv.status || 'draft').toLowerCase() !== statusFilter) {
      return false;
    }
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (inv.invoiceNumber && inv.invoiceNumber.toLowerCase().includes(q)) ||
      (inv.clientName && inv.clientName.toLowerCase().includes(q)) ||
      (inv.clientEmail && inv.clientEmail.toLowerCase().includes(q)) ||
      (inv.freelancerName && inv.freelancerName.toLowerCase().includes(q)) ||
      (inv.freelancerEmail && inv.freelancerEmail.toLowerCase().includes(q)) ||
      (inv.freelancerUid && inv.freelancerUid.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Aggregation Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-bg-surface border border-border-default rounded-xl p-4 sm:p-5 space-y-1">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Total Invoices Created
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-text-primary">
            {stats.totalInvoices}
          </div>
        </div>

        <div className="bg-bg-surface border border-border-default rounded-xl p-4 sm:p-5 space-y-1">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Total Billed Volume
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-text-primary">
            ₹{stats.totalBilledVolume.toLocaleString()}
          </div>
        </div>

        <div className="bg-bg-surface border border-border-default rounded-xl p-4 sm:p-5 space-y-1">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Total Clients Added
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-text-primary">
            {stats.totalClients}
          </div>
        </div>

        <div className="bg-bg-surface border border-border-default rounded-xl p-4 sm:p-5 space-y-1">
          <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            Work Items Logged
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-text-primary">
            {stats.totalWorkItems}
          </div>
        </div>
      </div>

      {/* Invoices Audit Table */}
      <div className="bg-bg-surface border border-border-default rounded-xl overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-default">
          <div>
            <h2 className="text-lg font-bold text-text-primary">
              Platform Activity & Invoices Log
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Complete historical record of all invoices generated across the application.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter Pills */}
            <div className="flex bg-bg-app p-[5px] rounded-lg text-xs font-medium gap-0.5">
              {(['all', 'paid', 'invoiced', 'overdue'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md capitalize transition-colors duration-120 border-0 cursor-pointer text-xs ${
                    statusFilter === st
                      ? 'bg-bg-surface-raised text-text-primary font-semibold'
                      : 'bg-transparent text-text-secondary hover:text-pill-hover-fg hover:bg-pill-hover-bg'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search invoice, client, UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-bg-app border border-border-default rounded-lg pl-9 pr-3.5 py-1.5 text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-error transition-colors duration-120"
              />
            </div>

            <button
              onClick={onRefresh}
              className="p-1.5 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-surface-raised border-0 cursor-pointer"
              title="Refresh activity feed"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-text-secondary text-xs">Loading platform history...</div>
          ) : filteredInvoices.length === 0 ? (
            <div className="p-12 text-center text-text-secondary text-xs">No invoices matching criteria.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-bg-app text-text-secondary uppercase tracking-wider font-semibold border-b border-border-default">
                  <th className="p-4">Invoice #</th>
                  <th className="p-4">Freelancer</th>
                  <th className="p-4">Client</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {filteredInvoices.map((inv: any) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-bg-surface-raised transition-colors duration-120"
                  >
                    <td className="p-4 font-mono font-bold text-text-secondary">
                      {inv.invoiceNumber || inv.id.slice(0, 8)}
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-text-primary">
                        {inv.freelancerName}
                      </div>
                      <div className="text-[11px] text-text-secondary font-mono">{inv.freelancerEmail}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-text-primary">
                        {inv.clientName || 'Unnamed Client'}
                      </div>
                      {inv.clientEmail && (
                        <div className="text-[11px] text-text-secondary">{inv.clientEmail}</div>
                      )}
                    </td>
                    <td className="p-4 font-bold text-text-primary text-sm">
                      {inv.currency || '₹'} {Number(inv.totalAmount || 0).toLocaleString()}
                    </td>
                    <td className="p-4">
                      {inv.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-accent-critical-critical">
                          <span className="w-2 h-2 rounded-full bg-btn-critical-bg" />
                          Paid
                        </span>
                      ) : inv.status === 'overdue' ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-accent-critical-critical">
                          <span className="w-2 h-2 rounded-full bg-btn-critical-bg" />
                          Overdue
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-text-secondary">
                          <span className="w-2 h-2 rounded-full bg-bg-surface-raised" />
                          {inv.status || 'Draft'}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right text-text-secondary font-medium">
                      {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

