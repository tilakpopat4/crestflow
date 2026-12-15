import React from 'react';
import { Client, Invoice, WorkItem } from '../../types';
import { Edit2, Trash2, Download, Archive, ArchiveRestore, Users, ChevronRight } from 'lucide-react';
import { cn, getDriveDirectImageUrl } from '../../lib/utils';
import { exportClientCSV } from '../../lib/csvExport';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import StatusBadge from '../StatusBadge';
import { Button } from '../ui/button';
import '../dashboard/dashboard-hero-kpi.css';

interface ClientCardProps {
  client: Client;
  statusInfo: { nextDueDate: string | number; isOverdue?: boolean; daysRemaining?: number; [key: string]: any };
  financials: { totalPendingAmount?: number; totalEarned?: number; paidTotal?: number; [key: string]: any };
  invoices: Invoice[];
  workItems: WorkItem[];
  onSelect: (clientId: string) => void;
  onEdit: (client: Client) => void;
  onCloseClient: (client: Client) => void;
  onReopenClient: (client: Client) => void;
  onDeleteClient: (clientId: string, clientName: string) => void;
  adminClientCode?: string;
}

export const ClientCard: React.FC<ClientCardProps> = ({
  client,
  statusInfo,
  financials,
  invoices,
  workItems,
  onSelect,
  onEdit,
  onCloseClient,
  onReopenClient,
  onDeleteClient,
  adminClientCode,
}) => {
  const formattedPrevDate =
    client.lastPaymentDate && !isNaN(new Date(client.lastPaymentDate).getTime())
      ? new Date(client.lastPaymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
      : 'Not set';

  const nextDueTime = typeof statusInfo.nextDueDate === 'number'
    ? statusInfo.nextDueDate
    : new Date(statusInfo.nextDueDate).getTime();
  const formattedNextDate = !isNaN(nextDueTime)
    ? new Date(nextDueTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    : '—';

  const isRetainer = client.paymentBasis === 'monthly_retainer';

  return (
    <div
      className={cn(
        'cf-dash-surface-card cf-tune-bubble-pad transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 flex flex-col justify-between space-y-4 overflow-hidden w-full min-w-0',
        client.isClosed ? 'opacity-80' : '',
      )}
    >
      <div className="space-y-3.5 min-w-0 w-full flex-1 flex flex-col">
        {/* Top row: Full-bleed Studio Client Identity Header */}
        <div
          className="py-4 flex items-center justify-between gap-3 min-w-0 bg-bg-app border-b border-border-default/70"
          style={{
            marginTop: 'calc(var(--cf-tune-bubble-p, 26px) * var(--cf-geo-scale, 1) * -1)',
            marginInline: 'calc(var(--cf-tune-bubble-p, 26px) * var(--cf-geo-scale, 1) * -1)',
            paddingInline: 'calc(var(--cf-tune-bubble-p, 26px) * var(--cf-geo-scale, 1))',
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="relative shrink-0">
              {client.logoUrl ? (
                <img
                  src={getDriveDirectImageUrl(client.logoUrl)}
                  alt={client.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover bg-bg-surface border border-border-default/80"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(client.name)}&background=282828&color=f1f1f1&size=128&rounded=true&bold=true`;
                  }}
                />
              ) : (
                <div className="cf-dash-allo-heading w-11 h-11 rounded-full bg-bg-surface border border-border-default/80 text-text-primary flex items-center justify-center font-bold text-base tracking-tight">
                  {client.name.charAt(0).toUpperCase()}
                </div>
              )}
              <span
                aria-hidden="true"
                title={client.isClosed ? 'Closed client' : 'Active client'}
                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-bg-app ${
                  client.isClosed ? 'bg-[#A1A1AA]' : 'bg-[#2DD4A0]'
                }`}
              />
            </div>
            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <h3
                className="cf-dash-allo-heading text-base sm:text-[17px] font-semibold tracking-[-0.015em] text-text-primary leading-tight truncate"
                title={client.name}
              >
                {client.name}
              </h3>
              {adminClientCode && (
                <span
                  className="mt-1 text-[11.5px] tracking-[0.02em] text-text-secondary font-mono tabular-nums truncate max-w-full"
                  title={`Client ID: ${adminClientCode}`}
                >
                  {adminClientCode}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {client.isClosed ? (
              <Button
                variant="icon"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  onReopenClient(client);
                }}
                title="Reopen Client"
                aria-label="Reopen Client"
              >
                <ArchiveRestore size={14} />
              </Button>
            ) : (
              <Button
                variant="icon"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseClient(client);
                }}
                title="Close Work with Client"
                aria-label="Close Work with Client"
              >
                <Archive size={14} />
              </Button>
            )}
            <Button
              variant="icon"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteClient(client.id, client.name);
              }}
              className="hover:text-accent-critical"
              title="Delete Client"
              aria-label="Delete Client"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        </div>

        {/* Consistent fixed-min-height billing mode & sub-client strip for row alignment */}
        <div className="flex items-center gap-2 flex-wrap min-h-[22px] min-w-0">
          {client.isClosed && (
            <StatusBadge
              status="Closed"
              label={`Closed${client.closedAt ? ` · ${new Date(client.closedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}`}
            />
          )}
          <span className="cf-dash-allo-sub inline-flex items-center rounded-full bg-bg-app px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
            {isRetainer ? 'Monthly Retainer' : 'Per-Reel Rate'}
          </span>
          {client.subClients && client.subClients.length > 0 && (
            <span className="text-[11px] text-text-secondary font-medium inline-flex items-center gap-1">
              <Users size={12} className="shrink-0 text-text-secondary" /> {client.subClients.length} Subs
            </span>
          )}
        </div>

        {/* 30-Day Cycle Dates Bubble Well */}
        <div className="bg-bg-app p-3 sm:p-3.5 rounded-[20px] grid grid-cols-2 gap-3 text-xs w-full min-w-0">
          <div className="min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[10px] font-semibold uppercase tracking-wider truncate">
              Prev Payment
            </span>
            <span className="cf-dash-allo-num text-text-primary text-xs sm:text-sm truncate block mt-0.5 tabular-figures">
              {formattedPrevDate}
            </span>
          </div>

          <div className="border-l border-border-default/70 pl-3 min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[10px] font-semibold uppercase tracking-wider truncate">
              Next Due
            </span>
            <span className="cf-dash-allo-num text-text-primary text-xs sm:text-sm truncate block mt-0.5 tabular-figures">
              {formattedNextDate}
            </span>
          </div>
        </div>

        {/* Financials & Rates */}
        <div className="flex items-center justify-between text-xs pt-0.5 gap-2 w-full min-w-0 mt-auto">
          <div className="min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[11px] truncate">
              {isRetainer ? 'Retainer' : 'Default Rate'}
            </span>
            <span className="cf-dash-allo-num text-text-primary text-sm truncate block mt-0.5 tabular-figures">
              {formatCurrencyAmount(
                isRetainer
                  ? client.monthlyRetainerAmount || client.defaultRate
                  : client.defaultRate,
                client.currency
              )}
              {isRetainer ? ' / mo' : ' / reel'}
            </span>
          </div>

          <div className="text-right min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[11px] truncate">Pending</span>
            <span
              className={`cf-dash-allo-num text-sm truncate block mt-0.5 tabular-figures ${
                (financials.totalPendingAmount ?? 0) > 0 ? 'text-accent-critical' : 'text-text-secondary'
              }`}
            >
              {formatCurrencyAmount(financials.totalPendingAmount ?? 0, client.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Action Row */}
      <div className="flex items-center gap-2 pt-1 w-full min-w-0">
        <button
          type="button"
          onClick={() => onSelect(client.id)}
          className="cf-dash-action-pill-primary flex-1 h-9 px-3.5 inline-flex items-center justify-between text-xs font-semibold cursor-pointer"
        >
          <span className="truncate">{client.isClosed ? 'View History' : 'Open Dashboard'}</span>
          <ChevronRight size={14} className="shrink-0 text-btn-primary-fg" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(client);
          }}
          className="cf-dash-action-pill h-9 w-9 shrink-0 inline-flex items-center justify-center cursor-pointer"
          title="Edit Client Profile"
          aria-label="Edit Client Profile"
        >
          <Edit2 size={13} />
        </button>

        {client.isClosed ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReopenClient(client);
            }}
            className="cf-dash-action-pill h-9 px-3 shrink-0 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            title="Reopen Client"
          >
            <ArchiveRestore size={13} /> <span className="hidden min-[380px]:inline">Reopen</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const cWorkItems = workItems.filter((item) => item.clientId === client.id);
              const cInvoices = invoices.filter((inv) => inv.clientId === client.id);
              exportClientCSV(client, cWorkItems, cInvoices);
            }}
            className="cf-dash-action-pill h-9 px-3 shrink-0 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            title="Export to CSV"
          >
            <Download size={13} /> <span>CSV</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default ClientCard;
