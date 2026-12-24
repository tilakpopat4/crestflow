import React from 'react';
import { Client, Invoice, WorkItem } from '../../types';
import { Edit2, Trash2, Download, Archive, ArchiveRestore, ChevronRight, Bell, BellOff } from 'lucide-react';
import { cn, getDriveDirectImageUrl } from '../../lib/utils';
import { resolveClientAvatarUrl, upgradeAvatarQuality } from '../../shared/avatarUtils';
import { exportClientCSV } from '../../lib/csvExport';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import StatusBadge from '../StatusBadge';
import { Button } from '../ui/button';
import { FreelancerCraftConfig, getFreelancerCraftConfig } from '../../lib/freelancerCraft';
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
  onToggleMuteClient?: (client: Client) => void;
  onDeleteClient: (clientId: string, clientName: string) => void;
  adminClientCode?: string;
  craftConfig?: FreelancerCraftConfig;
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
  onToggleMuteClient,
  onDeleteClient,
  adminClientCode,
  craftConfig: providedCraftConfig,
}) => {
  const craftConfig = providedCraftConfig || getFreelancerCraftConfig(null);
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
  const pendingAmount = financials.totalPendingAmount ?? 0;
  const [avatarFailed, setAvatarFailed] = React.useState(false);
  const avatarSrc = client.logoUrl
    ? getDriveDirectImageUrl(upgradeAvatarQuality(client.logoUrl) || client.logoUrl)
    : resolveClientAvatarUrl({ instagram: client.instagram, email: client.email });

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);

  return (
    <div
      className={cn(
        'group rounded-xl border border-border-default/80 bg-bg-surface p-6 min-h-[268px] transition-all duration-200 hover:-translate-y-0.5 hover:border-border-default hover:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.18)] flex flex-col justify-between gap-5 overflow-hidden w-full min-w-0',
        client.isClosed ? 'opacity-75' : '',
      )}
    >
      <div className="space-y-5 min-w-0 w-full flex-1 flex flex-col">
        {/* Clean integrated identity header */}
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="relative shrink-0">
              {avatarSrc && !avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={client.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover bg-bg-surface-raised border border-border-default/80"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <div className="cf-dash-allo-heading w-10 h-10 rounded-full bg-bg-surface-raised border border-border-default/80 text-text-primary flex items-center justify-center font-semibold text-sm tracking-tight">
                  {client.name.charAt(0).toUpperCase()}
                </div>
              )}
              <span
                aria-hidden="true"
                title={client.isClosed ? 'Closed client' : 'Active client'}
                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-bg-surface ${
                  client.isClosed ? 'bg-[#A1A1AA]' : 'bg-[#2DD4A0]'
                }`}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h3
                className="cf-dash-allo-heading text-[15px] font-semibold tracking-[-0.015em] text-text-primary leading-snug truncate"
                title={client.name}
              >
                {client.name}
              </h3>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-secondary truncate">
                {adminClientCode && (
                  <>
                    <span className="font-mono tabular-nums" title={`Client ID: ${adminClientCode}`}>
                      {adminClientCode}
                    </span>
                    <span aria-hidden="true" className="opacity-45">·</span>
                  </>
                )}
                <span>{isRetainer ? 'Monthly Fixed Amount' : craftConfig.perUnitBadge}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity duration-150">
            {onToggleMuteClient && (
              <Button
                variant="icon"
                size="icon"
                onClick={(e) => { e.stopPropagation(); onToggleMuteClient(client); }}
                title={client.notificationsMuted ? 'Unmute Client Notifications' : 'Mute Client Notifications'}
                aria-label={client.notificationsMuted ? 'Unmute Client Notifications' : 'Mute Client Notifications'}
                aria-pressed={Boolean(client.notificationsMuted)}
                className={client.notificationsMuted ? 'text-text-primary opacity-100' : ''}
              >
                {client.notificationsMuted ? <BellOff size={14} /> : <Bell size={14} />}
              </Button>
            )}
            {client.isClosed ? (
              <Button
                variant="icon"
                size="icon"
                onClick={(e) => { e.stopPropagation(); onReopenClient(client); }}
                title="Reopen Client"
                aria-label="Reopen Client"
              >
                <ArchiveRestore size={14} />
              </Button>
            ) : (
              <Button
                variant="icon"
                size="icon"
                onClick={(e) => { e.stopPropagation(); onCloseClient(client); }}
                title="Close Work with Client"
                aria-label="Close Work with Client"
              >
                <Archive size={14} />
              </Button>
            )}
            <Button
              variant="icon"
              size="icon"
              onClick={(e) => { e.stopPropagation(); onDeleteClient(client.id, client.name); }}
              className="hover:text-accent-critical"
              title="Delete Client"
              aria-label="Delete Client"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        </div>

        {client.isClosed && (
          <div>
            <StatusBadge
              status="Closed"
              label={`Closed${client.closedAt ? ` · ${new Date(client.closedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}`}
            />
          </div>
        )}

        {/* Subtle 2x2 hairline metrics surface */}
        <div className="rounded-lg border border-border-default/60 bg-bg-app/45 grid grid-cols-2 divide-x divide-y divide-border-default/50 text-xs w-full min-w-0 mt-auto">
          <div className="px-3.5 py-3 min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[10px] font-medium uppercase tracking-wider truncate">
              Prev Payment
            </span>
            <span className="cf-dash-allo-num text-text-primary text-[13px] truncate block mt-0.5 tabular-figures">
              {formattedPrevDate}
            </span>
          </div>

          <div className="px-3.5 py-3 min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[10px] font-medium uppercase tracking-wider truncate">
              Next Due
            </span>
            <span className="cf-dash-allo-num text-text-primary text-[13px] truncate block mt-0.5 tabular-figures">
              {formattedNextDate}
            </span>
          </div>

          <div className="px-3.5 py-3 min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[10px] font-medium uppercase tracking-wider truncate">
              {isRetainer ? 'Retainer' : 'Default Rate'}
            </span>
            <span className="cf-dash-allo-num text-text-primary text-[13px] truncate block mt-0.5 tabular-figures">
              {formatCurrencyAmount(
                isRetainer ? client.monthlyRetainerAmount || client.defaultRate : client.defaultRate,
                client.currency
              )}
              {isRetainer ? ' / mo' : craftConfig.perUnitRateSuffix}
            </span>
          </div>

          <div className="px-3.5 py-3 min-w-0">
            <span className="cf-dash-allo-sub text-text-secondary block text-[10px] font-medium uppercase tracking-wider truncate">
              Pending
            </span>
            <span
              className={`cf-dash-allo-num text-[13px] truncate block mt-0.5 tabular-figures ${
                pendingAmount > 0 ? 'text-accent-critical' : 'text-text-secondary'
              }`}
            >
              {formatCurrencyAmount(pendingAmount, client.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Subtle refined action bar */}
      <div className="flex items-center gap-2 w-full min-w-0">
        <button
          type="button"
          onClick={() => onSelect(client.id)}
          className="flex-1 h-9 px-3.5 rounded-lg border-0 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg inline-flex items-center justify-between text-xs font-semibold cursor-pointer transition-colors duration-150"
        >
          <span className="truncate">{client.isClosed ? 'View History' : 'Open Dashboard'}</span>
          <ChevronRight size={13} className="shrink-0 text-btn-primary-fg transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onEdit(client); }}
          className="h-8.5 w-8.5 shrink-0 rounded-lg border border-border-default/70 bg-transparent hover:bg-bg-surface-raised text-text-secondary hover:text-text-primary inline-flex items-center justify-center cursor-pointer transition-colors duration-150"
          title="Edit Client Profile"
          aria-label="Edit Client Profile"
        >
          <Edit2 size={13} />
        </button>

        {client.isClosed ? (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onReopenClient(client); }}
            className="h-8.5 px-2.5 shrink-0 rounded-lg border border-border-default/70 bg-transparent hover:bg-bg-surface-raised text-text-secondary hover:text-text-primary inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer transition-colors duration-150"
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
            className="h-8.5 px-2.5 shrink-0 rounded-lg border border-border-default/70 bg-transparent hover:bg-bg-surface-raised text-text-secondary hover:text-text-primary inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer transition-colors duration-150"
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
