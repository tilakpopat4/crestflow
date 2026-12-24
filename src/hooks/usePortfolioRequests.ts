import { useMemo } from 'react';
import { Client, ServiceRequest } from '../types';
import { useFirestore } from './useFirestore';
import { useAccess } from './useAccess';
import { useToast } from '../context/ToastContext';
import { generateUUID } from '../lib/utils';
import { buildProjectFromServiceRequest } from '../lib/projectTemplates';
import { normalizeInstagramUrl, resolveClientAvatarUrl } from '../shared/avatarUtils';

interface UsePortfolioRequestsOptions {
  userId: string;
  enabled: boolean;
  onNavigateToClients?: () => void;
}

/**
 * Manages paid-only Firestore reads and accept/decline/restore mutations for
 * client requests submitted through the freelancer's Portfolio.
 */
export function usePortfolioRequests({
  userId,
  enabled,
  onNavigateToClients,
}: UsePortfolioRequestsOptions) {
  const access = useAccess();
  const { showToast } = useToast();
  const liveUid = enabled ? userId : undefined;

  const {
    data: serviceRequests,
    loading,
    addOrUpdateItem: updateServiceRequest,
  } = useFirestore<ServiceRequest>('serviceRequests', liveUid);
  const { addOrUpdateItem: saveClient } = useFirestore<Client>('clients', liveUid);

  const pendingCount = useMemo(
    () => serviceRequests.filter((r) => r.status === 'pending').length,
    [serviceRequests],
  );

  const handleAcceptRequest = async (request: ServiceRequest) => {
    if (!access.requirePaidPlan('portfolio_premium')) return;
    try {
      const initialProject = buildProjectFromServiceRequest(request);
      const newClient: Client = {
        id: generateUUID(),
        name: request.clientName || request.contactName || 'New Client',
        phone: request.contactPhone || '',
        email: request.contactEmail || '',
        logoUrl: resolveClientAvatarUrl({
          logoUrl: request.clientPhotoUrl,
          instagram: request.instagram,
          email: request.contactEmail,
        }),
        defaultRate: request.proposedRate || 0,
        instagram: normalizeInstagramUrl(request.instagram) || request.instagram || '',
        paymentBasis: 'per_reel',
        notes: `Client onboarding request submitted on ${new Date(request.createdAt).toLocaleDateString()}:\n${request.projectDetails}`,
        ...(initialProject ? { projects: [initialProject] } : {}),
        createdAt: Date.now(),
      };

      await saveClient(newClient);
      await updateServiceRequest({ ...request, status: 'accepted' });
      showToast('Client request accepted and added to Clients.', 'success');
      if (onNavigateToClients) onNavigateToClients();
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Could not accept request. Please try again.', 'error');
    }
  };

  const handleDeclineRequest = async (request: ServiceRequest) => {
    if (!access.requirePaidPlan('portfolio_premium')) return;
    try {
      await updateServiceRequest({ ...request, status: 'declined' });
      showToast('Request moved to Declined.', 'info');
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Could not decline request.', 'error');
    }
  };

  const handleRestoreRequest = async (request: ServiceRequest) => {
    if (!access.requirePaidPlan('portfolio_premium')) return;
    try {
      await updateServiceRequest({ ...request, status: 'pending' });
      showToast('Request restored to Pending.', 'success');
    } catch (err: any) {
      console.error(err);
      showToast(err?.message || 'Could not restore request.', 'error');
    }
  };

  return {
    serviceRequests,
    loading,
    pendingCount,
    handleAcceptRequest,
    handleDeclineRequest,
    handleRestoreRequest,
  };
}
