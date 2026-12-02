import React from 'react';

interface AdminUserInvoicesTabProps {
  invoices: any[];
}

export default function AdminUserInvoicesTab({ invoices }: AdminUserInvoicesTabProps) {
  if (invoices.length === 0) {
    return <div className="text-center py-12 text-text-secondary text-xs">No invoices created yet.</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-border-default text-text-secondary uppercase font-semibold">
            <th className="pb-2">Invoice #</th>
            <th className="pb-2">Client</th>
            <th className="pb-2">Amount</th>
            <th className="pb-2">Status</th>
            <th className="pb-2 text-right">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-default">
          {invoices.map((inv: any) => (
            <tr key={inv.id} className="hover:bg-bg-surface">
              <td className="py-2.5 font-mono text-text-secondary">
                {inv.invoiceNumber || inv.id.slice(0, 8)}
              </td>
              <td className="py-2.5">
                <div className="font-semibold text-text-primary">
                  {inv.clientName || 'Unnamed'}
                </div>
                {inv.clientEmail && (
                  <div className="text-[11px] text-text-secondary">{inv.clientEmail}</div>
                )}
              </td>
              <td className="py-2.5 font-semibold text-text-primary">
                {inv.currency || '₹'} {Number(inv.totalAmount || 0).toLocaleString()}
              </td>
              <td className="py-2.5">
                <span
                  className={`font-medium ${
                    inv.status === 'paid'
                      ? 'text-accent-critical-critical'
                      : inv.status === 'overdue'
                      ? 'text-accent-critical-critical'
                      : 'text-text-secondary'
                  }`}
                >
                  {inv.status || 'draft'}
                </span>
              </td>
              <td className="py-2.5 text-right text-text-secondary">
                {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

