import React from 'react';
import { Invoice } from '../../types';
import StatusBadge from '../StatusBadge';
import { Button } from '../ui/button';

interface DashboardRecentInvoicesProps {
  recentInvoices: Invoice[];
  toggleInvoiceStatus: (id: string) => void;
  deleteInvoice: (id: string) => void;
  onNavigateToInvoices?: () => void;
}

export const DashboardRecentInvoices: React.FC<DashboardRecentInvoicesProps> = ({
  recentInvoices,
  toggleInvoiceStatus,
  deleteInvoice,
  onNavigateToInvoices,
}) => {
  return (
    <div className="bg-bg-surface-raised border border-border-default rounded-lg overflow-hidden flex flex-col">
      <div className="p-4 sm:p-5 flex justify-between items-center bg-bg-surface-raised border-b border-border-default">
        <h3 className="text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider">
          Recent Invoices
        </h3>
        {recentInvoices.length > 0 && onNavigateToInvoices && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onNavigateToInvoices}
            className="text-xs text-text-secondary hover:text-text-primary border-0"
          >
            View all ({recentInvoices.length}) &rarr;
          </Button>
        )}
      </div>

      <div className="overflow-x-auto w-full">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-table-header-bg border-b border-table-divider">
            <tr className="text-xs uppercase tracking-wider text-table-header-fg font-semibold">
              <th className="px-4 py-3 whitespace-nowrap">Date</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3 text-right whitespace-nowrap">Amount</th>
              <th className="px-4 py-3 text-center whitespace-nowrap">Status</th>
              <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-table-divider">
            {recentInvoices.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 sm:px-6 py-10 text-center text-text-secondary">
                  <div className="flex flex-col items-center justify-center space-y-2.5">
                    <p className="text-xs">No invoices yet.</p>
                    {onNavigateToInvoices && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={onNavigateToInvoices}
                      >
                        Create Invoice
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              recentInvoices.slice(0, 8).map((inv) => (
                <tr
                  key={inv.id}
                  className="h-12 hover:bg-table-row-hover transition-colors duration-150"
                >
                  <td className="px-4 py-3 whitespace-nowrap text-xs tabular-figures text-text-secondary">
                    {new Date(inv.date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3 text-xs sm:text-sm font-medium text-text-primary">
                    <div className="truncate max-w-[120px] sm:max-w-none">{inv.clientName}</div>
                    {inv.discountAmount ? (
                      <div className="text-xs text-text-secondary font-normal mt-0.5 truncate">
                        -₹{inv.discountAmount.toLocaleString('en-IN')}
                        {inv.discountDescription ? ` (${inv.discountDescription})` : ''}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right text-xs sm:text-sm font-semibold tabular-figures text-text-primary whitespace-nowrap">
                    ₹{inv.totalAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-2 sm:px-6 py-3 text-center whitespace-nowrap">
                    <StatusBadge
                      status={inv.status}
                      onClick={() => toggleInvoiceStatus(inv.id)}
                      title="Toggle payment status"
                    />
                  </td>
                  <td className="px-3 sm:px-6 py-3 text-right whitespace-nowrap space-x-1.5 text-xs">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleInvoiceStatus(inv.id)}
                      className="text-xs h-7 px-2 border-0"
                    >
                      {inv.status === 'Paid' ? 'Mark Pending' : 'Mark Paid'}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteInvoice(inv.id)}
                      className="text-xs h-7 px-2 text-text-secondary hover:text-accent-critical border-0"
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DashboardRecentInvoices;
