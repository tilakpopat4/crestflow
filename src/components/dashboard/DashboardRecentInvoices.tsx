import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Check, Clock, FileText, Plus, Trash2 } from 'lucide-react';
import { Invoice } from '../../types';
import StatusBadge from '../StatusBadge';
import { AnimatedList } from '../ui/AnimatedList';
import './dashboard-hero-kpi.css';

interface DashboardRecentInvoicesProps {
  recentInvoices: Invoice[];
  toggleInvoiceStatus: (id: string) => void;
  deleteInvoice: (id: string) => void;
  onNavigateToInvoices?: () => void;
  maxListHeight?: number;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Dashboard Element 2 (Recent Invoices): Borderless G2 bubble with fast vertical AnimatedList
 * and direct, uncongested status & delete actions.
 */
export const DashboardRecentInvoices: React.FC<DashboardRecentInvoicesProps> = ({
  recentInvoices,
  toggleInvoiceStatus,
  deleteInvoice,
  onNavigateToInvoices,
  maxListHeight = 270,
}) => {
  const reduced = useReducedMotion();

  return (
    <motion.section
      initial={reduced ? undefined : { opacity: 0, y: 12 }}
      animate={reduced ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: EASE_OUT, delay: 0.08 }}
      className="flex flex-col space-y-4 h-full min-w-0"
    >
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <span className="cf-dash-allo-sub block text-[0.6875rem] uppercase tracking-[0.12em] text-text-secondary mb-0.5">
            Billing Ledger
          </span>
          <h3 className="cf-dash-allo-heading text-lg sm:text-xl text-text-primary leading-tight">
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

      {recentInvoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center space-y-3 rounded-[18px] bg-bg-app/60">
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
      ) : (
        <AnimatedList
          items={recentInvoices}
          theme="crestflow"
          animation="pop"
          stagger={0.025}
          maxHeight={maxListHeight}
          radius={16}
          gap={8}
          frame={false}
          showGradients
          fadeSize={32}
          displayScrollbar={false}
          style={{
            '--al-ring': 'transparent',
            '--al-ring-fill': 'rgba(17, 17, 17, 0.03)',
          } as React.CSSProperties}
          onItemSelect={(inv) => toggleInvoiceStatus(inv.id)}
          renderItem={(inv) => {
            const formattedDate = new Date(inv.date).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
            });
            const isPaid = inv.status === 'Paid';
            return (
              <div className="flex items-center justify-between gap-3 w-full min-w-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`animated-list__lead shrink-0 ${
                      isPaid ? 'text-text-primary' : 'text-text-secondary'
                    }`}
                    title={isPaid ? 'Paid' : undefined}
                  >
                    {isPaid ? (
                      <Check size={15} strokeWidth={2.2} aria-label="Paid" />
                    ) : (
                      <FileText size={15} strokeWidth={1.8} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="cf-dash-allo-heading text-[0.84375rem] text-text-primary truncate">
                      {inv.clientName}
                    </div>
                    <div className="cf-dash-allo-inside text-[0.71875rem] text-text-secondary truncate">
                      {formattedDate}
                      {inv.discountAmount ? ` · -₹${inv.discountAmount.toLocaleString('en-IN')}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="cf-dash-allo-num text-[0.84375rem] text-text-primary">
                    ₹{inv.totalAmount.toLocaleString('en-IN')}
                  </span>
                  {!isPaid && (
                    <StatusBadge
                      status={inv.status}
                      onClick={() => toggleInvoiceStatus(inv.id)}
                      title="Toggle payment status"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleInvoiceStatus(inv.id);
                    }}
                    title={isPaid ? 'Mark Pending' : 'Mark Paid'}
                    aria-label={isPaid ? 'Mark Pending' : 'Mark Paid'}
                    className="cf-dash-row-pill inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
                  >
                    {isPaid ? <Clock size={12} strokeWidth={2} /> : <Check size={12} strokeWidth={2.2} />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteInvoice(inv.id);
                    }}
                    title="Delete invoice"
                    aria-label="Delete invoice"
                    className="cf-dash-row-pill inline-flex h-7 w-7 items-center justify-center rounded-full text-text-secondary hover:text-accent-critical cursor-pointer"
                  >
                    <Trash2 size={12} strokeWidth={1.9} />
                  </button>
                </div>
              </div>
            );
          }}
        />
      )}
    </motion.section>
  );
};

export default DashboardRecentInvoices;
