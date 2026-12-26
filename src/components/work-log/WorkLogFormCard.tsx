import React from 'react';
import { X, Users, UploadCloud } from 'lucide-react';
import { Client } from '../../types';
import { Button } from '@/components/ui/button';
import { DateInput } from '../DateInput';
import { SelectDropdown } from '../ui/SelectDropdown';
import { WorkLogFormData } from '../../hooks/useWorkLog';
import LinkPreviewCard from '../LinkPreviewCard';

interface WorkLogFormCardProps {
  editingWorkId: string | null;
  isSubmitting?: boolean;
  formData: WorkLogFormData;
  setFormData: React.Dispatch<React.SetStateAction<WorkLogFormData>>;
  clients: Client[];
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onCancel: () => void;
  onOpenDrive: () => void;
}

/**
 * Form card for logging or editing deliverable work items in WorkLogTab.
 */
export function WorkLogFormCard({
  editingWorkId,
  isSubmitting = false,
  formData,
  setFormData,
  clients,
  onSubmit,
  onCancel,
  onOpenDrive,
}: WorkLogFormCardProps) {
  const selectedClient = clients.find((c) => c.id === formData.clientId);
  const isMonthly = selectedClient?.paymentBasis === 'monthly_retainer';

  return (
    <div className="bg-bg-surface-raised border-0 p-5 sm:p-6 rounded-xl space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-base font-semibold text-text-primary">
          {editingWorkId ? 'Edit Entry' : 'Log Work'}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-text-secondary hover:text-text-primary cursor-pointer bg-transparent border-0 p-1"
        >
          <X size={16} />
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">Client</label>
            <SelectDropdown
              value={formData.clientId}
              placeholder="Select client"
              ariaLabel="Client"
              onChange={(clientId) => {
                const client = clients.find((c) => c.id === clientId);
                const isClientMonthly = client?.paymentBasis === 'monthly_retainer';
                setFormData({
                  ...formData,
                  clientId,
                  rate: isClientMonthly ? '0' : client ? String(client.defaultRate) : '',
                });
              }}
              options={clients
                .filter((c) => !c.isClosed || c.id === formData.clientId)
                .map((c) => ({
                  value: c.id,
                  label: c.name,
                  meta: c.isClosed ? 'Closed' : c.paymentBasis === 'monthly_retainer' ? 'Retainer' : undefined,
                }))}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">Date</label>
            <DateInput
              required
              className="p-2.5 bg-bg-surface text-text-primary border border-border-default rounded-lg outline-none focus:border-border-default text-xs font-mono"
              value={formData.date}
              onChange={(val) => setFormData({ ...formData, date: val })}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Description
          </label>
          <input
            type="text"
            required
            className="w-full p-2.5 bg-bg-surface text-text-primary placeholder:text-text-secondary border border-border-default rounded-lg outline-none focus:border-border-default text-xs"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Deliverable name"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-text-secondary">Link</label>
            <button
              type="button"
              onClick={onOpenDrive}
              className="text-xs font-medium text-text-secondary hover:text-text-primary flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
            >
              <UploadCloud size={12} /> Upload to Drive
            </button>
          </div>
          <input
            type="text"
            className="w-full p-2.5 bg-bg-surface text-text-primary placeholder:text-text-secondary border border-border-default rounded-lg outline-none focus:border-border-default text-xs font-mono"
            value={formData.videoUrl}
            onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
            placeholder="Website, document, PDF, Drive, or video URL"
          />
          {formData.videoUrl.trim() && (
            <div className="mt-2">
              <LinkPreviewCard url={formData.videoUrl} compact />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">Qty</label>
            <input
              type="number"
              min="1"
              step="1"
              required
              className="w-full p-2.5 bg-bg-surface text-text-primary border border-border-default rounded-lg outline-none focus:border-border-default text-xs font-mono"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
            />
          </div>

          {isMonthly ? (
            <div className="flex items-end">
              <div className="w-full p-2.5 bg-bg-surface border-0 rounded-lg text-xs text-text-secondary flex items-center h-[38px]">
                <span>Included in retainer</span>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Rate</label>
              <input
                type="number"
                min="0"
                step="any"
                required
                className="w-full p-2.5 bg-bg-surface text-text-primary border border-border-default rounded-lg outline-none focus:border-border-default text-xs font-mono"
                value={formData.rate}
                onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : (editingWorkId ? 'Save' : 'Log Work')}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default WorkLogFormCard;
