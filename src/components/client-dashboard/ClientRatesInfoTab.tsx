import React from 'react';
import { Edit3, Edit2 } from 'lucide-react';
import { Client } from '../../types';
import { Button } from '@/components/ui/button';
import { formatCurrencyAmount } from '../../lib/currencyUtils';
import { FreelancerCraftConfig, getFreelancerCraftConfig } from '../../lib/freelancerCraft';

interface ClientRatesInfoTabProps {
  client: Client;
  craftConfig?: FreelancerCraftConfig;
  onOpenRatesModal: () => void;
  onEditClient: (client: Client) => void;
}

/**
 * Rates & Pricing tab view for a client.
 * Displays billing basis, unit rates, shoot rates (when relevant), and fixed project rates.
 */
export function ClientRatesInfoTab({
  client,
  craftConfig: providedCraftConfig,
  onOpenRatesModal,
  onEditClient,
}: ClientRatesInfoTabProps) {
  const craftConfig = providedCraftConfig || getFreelancerCraftConfig(null);
  return (
    <div className="p-4 sm:p-6 space-y-5 w-full min-w-0">
      <div className="flex justify-between items-center gap-2">
        <h3 className="text-base sm:text-lg font-semibold text-text-primary">Rates &amp; Pricing</h3>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenRatesModal}
            className="gap-1.5"
          >
            <Edit3 size={13} />
            <span>Modify Rates</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEditClient(client)}
            className="gap-1.5"
            title="Edit Full Client Profile"
          >
            <Edit2 size={13} />
            <span>Full Profile</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={onOpenRatesModal}
          className="p-[17px] bg-bg-surface hover:bg-btn-secondary-hover rounded-xl space-y-1.5 cursor-pointer transition-colors group"
          title="Click to modify billing basis"
        >
          <div className="flex justify-between items-center">
            <span className="text-[11px] text-text-secondary font-semibold uppercase tracking-wider">
              Payment Basis
            </span>
            <Edit3 size={12} className="text-text-secondary group-hover:text-text-primary transition-opacity" />
          </div>
          <div className="text-base font-semibold text-text-primary">
            {client.paymentBasis === 'monthly_retainer' ? 'Monthly Fixed Amount' : craftConfig.perUnitBadge}
          </div>
          <span className="text-xs text-text-secondary block font-mono tabular-nums">
            {client.paymentBasis === 'monthly_retainer'
              ? `Fixed ${formatCurrencyAmount(client.monthlyRetainerAmount || client.defaultRate || 0, client.currency)}/mo`
              : 'Billed per deliverable'}
          </span>
        </div>

        <div
          onClick={onOpenRatesModal}
          className="p-[17px] bg-bg-surface hover:bg-btn-secondary-hover rounded-xl space-y-1.5 cursor-pointer transition-colors group"
          title="Click to modify default reel rate"
        >
          <div className="flex justify-between items-center">
            <span className="text-[11px] text-text-secondary font-semibold uppercase tracking-wider">
              {craftConfig.defaultRateLabel}
            </span>
            <Edit3 size={12} className="text-text-secondary group-hover:text-text-primary transition-opacity" />
          </div>
          <div className="text-xl font-bold text-text-primary font-mono tabular-nums">
            {formatCurrencyAmount(client.defaultRate, client.currency)}
          </div>
          <span className="text-xs text-text-secondary">{craftConfig.defaultRateSubtext}</span>
        </div>

        {craftConfig.showShootRate && (
          <div
            onClick={onOpenRatesModal}
            className="p-[17px] bg-bg-surface hover:bg-btn-secondary-hover rounded-xl space-y-1.5 cursor-pointer transition-colors group"
            title="Click to modify on-site shoot rate"
          >
            <div className="flex justify-between items-center">
              <span className="text-[11px] text-text-secondary font-semibold uppercase tracking-wider">
                On Site Shoot Rate
              </span>
              <Edit3 size={12} className="text-text-secondary group-hover:text-text-primary transition-opacity" />
            </div>
            <div className="text-xl font-bold text-text-primary font-mono tabular-nums">
              {client.onSiteShootRate
                ? formatCurrencyAmount(client.onSiteShootRate, client.currency)
                : 'Not Set'}
            </div>
            <span className="text-xs text-text-secondary">Per shoot day</span>
          </div>
        )}

        <div
          onClick={onOpenRatesModal}
          className="p-[17px] bg-bg-surface hover:bg-btn-secondary-hover rounded-xl space-y-1.5 cursor-pointer transition-colors group"
          title="Click to modify fixed project rate"
        >
          <div className="flex justify-between items-center">
            <span className="text-[11px] text-text-secondary font-semibold uppercase tracking-wider">
              {craftConfig.websiteRateLabel}
            </span>
            <Edit3 size={12} className="text-text-secondary group-hover:text-text-primary transition-opacity" />
          </div>
          <div className="text-xl font-bold text-text-primary font-mono tabular-nums">
            {client.websiteMakingRate
              ? formatCurrencyAmount(client.websiteMakingRate, client.currency)
              : 'Not Set'}
          </div>
          <span className="text-xs text-text-secondary">{craftConfig.websiteRateSubtext}</span>
        </div>
      </div>
    </div>
  );
}

export default ClientRatesInfoTab;
