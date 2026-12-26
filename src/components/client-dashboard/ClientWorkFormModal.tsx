import React from 'react';
import { UploadCloud, Users } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/button';
import { DateInput } from '../DateInput';
import { SelectDropdown } from '../ui/SelectDropdown';
import { Client } from '../../types';

interface ClientWorkFormModalProps {
  isOpen: boolean;
  isSaving?: boolean;
  onClose: () => void;
  editingWorkId: string | null;
  workFormData: {
    description: string;
    videoUrl: string;
    quantity: string;
    rate: string;
    date: string;
  };
  setWorkFormData: React.Dispatch<React.SetStateAction<{
    description: string;
    videoUrl: string;
    quantity: string;
    rate: string;
    date: string;
  }>>;
  client: Client;
  currencySymbol: string;
  onSave: (e: React.FormEvent) => Promise<void>;
  onOpenDrive: () => void;
}

/**
 * Modal dialog for logging or editing deliverable work items for a client.
 */
export function ClientWorkFormModal({
  isOpen,
  isSaving = false,
  onClose,
  editingWorkId,
  workFormData,
  setWorkFormData,
  client,
  currencySymbol,
  onSave,
  onOpenDrive,
}: ClientWorkFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingWorkId ? 'Edit Work Entry' : 'Add New Work Entry'}
      description={`Record completed deliverable for ${client.name}.`}
      maxWidth="lg"
    >
      <form onSubmit={onSave} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-text-secondary">Work Description *</label>
          <input
            type="text"
            required
            placeholder="e.g. Wedding Highlight Reel Edit"
            value={workFormData.description}
            onChange={(e) => setWorkFormData({ ...workFormData, description: e.target.value })}
            className="w-full bg-bg-surface border border-border-default rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary outline-none focus:border-border-default"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-text-secondary">Video / Post Link (Optional)</label>
            <button
              type="button"
              onClick={onOpenDrive}
              className="text-xs font-medium text-text-primary hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-0"
            >
              <UploadCloud size={12} /> Upload to Drive
            </button>
          </div>
          <input
            type="text"
            placeholder="https://drive.google.com/... or Instagram Reel URL"
            value={workFormData.videoUrl}
            onChange={(e) => setWorkFormData({ ...workFormData, videoUrl: e.target.value })}
            className="w-full bg-bg-surface border border-border-default rounded-lg px-3 py-2 text-xs font-mono text-text-primary placeholder:text-text-secondary outline-none focus:border-border-default"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-text-secondary">Quantity *</label>
            <input
              type="number"
              required
              min="1"
              value={workFormData.quantity}
              onChange={(e) => setWorkFormData({ ...workFormData, quantity: e.target.value })}
              className="w-full bg-bg-surface border border-border-default rounded-lg px-3 py-2 text-sm font-mono text-text-primary outline-none focus:border-border-default"
            />
          </div>

          {client.paymentBasis === 'monthly_retainer' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-text-secondary">Billing Basis</label>
              <div className="px-3 py-2 bg-bg-surface border border-border-default rounded-lg text-xs font-medium text-text-secondary flex items-center h-[38px]">
                <span>Monthly Fixed Amount</span>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-text-secondary">
                Rate ({currencySymbol}) *
              </label>
              <input
                type="number"
                required
                min="0"
                value={workFormData.rate}
                onChange={(e) => setWorkFormData({ ...workFormData, rate: e.target.value })}
                className="w-full bg-bg-surface border border-border-default rounded-lg px-3 py-2 text-sm font-mono text-text-primary outline-none focus:border-border-default"
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-text-secondary">Completion Date *</label>
          <DateInput
            required
            value={workFormData.date}
            onChange={(val) => setWorkFormData({ ...workFormData, date: val })}
            className="bg-bg-surface border border-border-default rounded-lg px-3 py-2 text-sm font-mono text-text-primary outline-none focus:border-border-default"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-default">
          <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving...' : (editingWorkId ? 'Save Changes' : 'Save Work Log')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ClientWorkFormModal;
