import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { Invoice } from '../../types';
import StatusBadge from '../StatusBadge';
import './dashboard-hero-kpi.css';

interface DashboardRecentInvoicesProps {
  recentInvoices: Invoice[];
  toggleInvoiceStatus: (id: string) => void;
  deleteInvoice: (id: string) => void;
  onNavigateToInvoices?: () => void;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Dashboard Element 2 (Recent Invoices): Borderless G2 card with Hero heading & Allo table copy.
 */
export const DashboardRecentInvoices: React.FC<DashboardRecentInvoicesProps> = ({
  recentInvoices,
  toggleInvoiceStatus,
  deleteInvoice,
  onNavigateToInvoices,
}) => {
  const reduced = useReducedMotion();

  return (
    <motion.section
      initial={reduced ? undefined : { opacity: 0, y: 14 }}
      animate={reduced ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.12 }}
      className="cf-dash-surface-card p-5 sm:p-7 flex flex-col space-y-5"
    >
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <span className="cf-dash-hero-sub block text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary mb-1">
            Billing Ledger
          </span>
          <h3 className="cf-dash-hero-title text-xl sm:text-2xl font-normal tracking-[-0.015em] text-text-primary leading-tight">
            Recent Invoices
          </h3>
        </div>

        {recentInvoices.length > 0 && onNavigateToInvoices && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onNavigateToInvoices}
            className="cf-dash-action-pill cf-dash-allo-inside inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium cursor-pointer"
          >
            View All ({recentInvoices.length})
            <ArrowUpRight size={13} strokeWidth={2} />
          </motion.button>
        )}
      </div>

      <div className="cf-dash-table-card overflow-hidden flex flex-col">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-table-header-bg border-b border-table-divider">
              <tr className="cf-dash-hero-sub text-[11px] uppercase tracking-[0.06em] text-table-header-fg font-semibold">
                <th className="px-4 sm:px-5 py-3.5 whitespace-nowrap">Date</th>
                <th className="px-4 sm:px-5 py-3.5">Client</th>
                <th className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap">Amount</th>
                <th className="px-4 sm:px-5 py-3.5 text-center whitespace-nowrap">Status</th>
                <th className="px-4 sm:px-5 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-table-divider cf-dash-allo-inside">
              {recentInvoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 sm:px-6 py-12 text-center text-text-secondary">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <p className="cf-dash-allo-inside text-sm text-text-secondary">
                        No invoices yet.
                      </p>
                      {onNavigateToInvoices && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={onNavigateToInvoices}
                          className="cf-dash-action-pill-primary cf-dash-allo-inside inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium cursor-pointer"
                        >
                          <Plus size={14} strokeWidth={2} />
                          Create Invoice
                        </motion.button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                recentInvoices.slice(0, 8).map((inv, idx) => (
                  <motion.tr
                    key={inv.id}
                    initial={reduced ? undefined : { opacity: 0, y: 6 }}
                    animate={reduced ? undefined : { opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE_OUT, delay: Math.min(idx * 0.03, 0.24) }}
                    className="h-14 hover:bg-table-row-hover transition-colors duration-150"
                  >
                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap text-xs sm:text-[13.5px] tabular-figures text-text-secondary">
                      {new Date(inv.date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs sm:text-[13.5px] font-medium text-text-primary">
                      <div className="truncate max-w-[140px] sm:max-w-none">{inv.clientName}</div>
                      {inv.discountAmount ? (
                        <div className="text-xs text-text-secondary font-normal mt-0.5 truncate">
                          -₹{inv.discountAmount.toLocaleString('en-IN')}
                          {inv.discountDescription ? ` (${inv.discountDescription})` : ''}
                        </div>
                      ) : null}
                    </td>
                    <td className="cf-dash-allo-num px-4 sm:px-5 py-3.5 text-right text-xs sm:text-[14px] tabular-figures text-text-primary whitespace-nowrap">
                      ₹{inv.totalAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-2 sm:px-5 py-3.5 text-center whitespace-nowrap">
                      <StatusBadge
                        status={inv.status}
                        onClick={() => toggleInvoiceStatus(inv.id)}
                        title="Toggle payment status"
                      />
                    </td>
                    <td className="px-3 sm:px-5 py-3.5 text-right whitespace-nowrap space-x-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleInvoiceStatus(inv.id)}
                        className="cf-dash-row-pill cf-dash-allo-inside inline-flex h-7 items-center px-3 text-xs font-medium cursor-pointer"
                      >
                        {inv.status === 'Paid' ? 'Mark Pending' : 'Mark Paid'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteInvoice(inv.id)}
                        className="cf-dash-row-pill cf-dash-allo-inside inline-flex h-7 items-center px-2.5 text-xs font-medium text-text-secondary hover:text-accent-critical cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.section>
  );
};

export default DashboardRecentInvoices;
