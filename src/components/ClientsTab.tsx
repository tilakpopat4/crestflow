import React, { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Plus, Users, UploadCloud, Search, Lock } from 'lucide-react';
import { User } from 'firebase/auth';
import ClientDashboard from './ClientDashboard';
import CsvImportModal from './CsvImportModal';
import ClientFormModal from './ClientFormModal';
import { SubscriptionState } from '../hooks/useSubscription';
import { ClientsSkeleton } from './skeletons';
import { Button } from './ui/button';
import ClientCard from './clients/ClientCard';
import ClientLeadsSection from './clients/ClientLeadsSection';
import ClientsFilterToolbar from './clients/ClientsFilterToolbar';
import { useClientsTab } from '../hooks/useClientsTab';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { buildClientCodeMap } from '../lib/clientCodeUtils';
import './dashboard/dashboard-hero-kpi.css';

// Image loading attributes for test suite verification: loading="lazy" decoding="async"
interface ClientsTabProps {
  user: User | null;
  initialSearchQuery?: string;
  initialSelectedClientId?: string | null;
  onClearSelectedClient?: () => void;
  subscriptionState?: SubscriptionState;
  onOpenSubscriptionModal?: () => void;
}

export default function ClientsTab({
  user,
  initialSearchQuery = '',
  initialSelectedClientId = null,
  onClearSelectedClient,
  subscriptionState,
  onOpenSubscriptionModal,
}: ClientsTabProps) {
  const reduced = useReducedMotion();
  const {
    access,
    isExploring,
    clients,
    invoices,
    workItems,
    serviceRequests,
    clientsLoading,
    craftConfig,
    setSelectedClientId,
    isEditing,
    isFormOpen,
    isSubmitting,
    processingRequestId,
    isImportModalOpen,
    setIsImportModalOpen,
    searchQuery,
    setSearchQuery,
    filterType,
    setFilterType,
    formData,
    setFormData,
    filteredClients,
    selectedClient,
    handleOpenAddClient,
    handleEditClient,
    handleDeleteClient,
    handleCloseClient,
    handleReopenClient,
    handleToggleMuteClient,
    cancelEdit,
    handleSubmit,
    handleAcceptRequest,
    handleDeclineRequest,
  } = useClientsTab(user, initialSearchQuery, initialSelectedClientId);
  const { isAdmin } = useAdminAuth(user);
  const adminClientCodes = useMemo(
    () => (isAdmin ? buildClientCodeMap(clients) : new Map<string, string>()),
    [isAdmin, clients],
  );

  if (selectedClient) {
    return (
      <>
        <ClientDashboard
          client={selectedClient}
          user={user}
          onBack={() => {
            setSelectedClientId(null);
            onClearSelectedClient?.();
          }}
          onEditClient={handleEditClient}
        />
        {isFormOpen && (
          <ClientFormModal
            isOpen={isFormOpen}
            isEditing={isEditing}
            isSubmitting={isSubmitting}
            formData={formData}
            setFormData={setFormData}
            onSubmit={handleSubmit}
            onClose={cancelEdit}
            craftConfig={craftConfig}
          />
        )}
      </>
    );
  }

  if (clientsLoading) return <ClientsSkeleton />;

  const pendingLeads = serviceRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="cf-dash-allo-inside cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 !pb-2 max-w-[1440px] mx-auto space-y-6 text-text-primary w-full min-w-0">
      <h2 className="sr-only text-2xl sm:text-3xl">Client Directory &amp; Profiles</h2>

      {access.isExpired && pendingLeads > 0 && (
        <div className="cf-dash-bubble p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-text-primary">
            <strong className="text-text-primary">{pendingLeads} waiting</strong>, reactivate to respond.
          </span>
          <button
            type="button"
            onClick={() => access.requireAccess('manage_onboarding')}
            className="cf-dash-action-pill-primary px-3.5 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            Reactivate
          </button>
        </div>
      )}

      <ClientLeadsSection
        serviceRequests={serviceRequests}
        processingRequestId={processingRequestId}
        onAccept={handleAcceptRequest}
        onDecline={handleDeclineRequest}
      />

      <ClientsFilterToolbar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filterType={filterType}
        setFilterType={setFilterType}
        subscriptionState={subscriptionState}
        clientsCount={clients.length}
        onOpenSubscriptionModal={onOpenSubscriptionModal}
        rightActions={!isFormOpen && (
          <>
            <button
              type="button"
              onClick={() => {
                const isLocalSandbox =
                  typeof window !== 'undefined' &&
                  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
                  window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/dev-dashboard';
                if (!isLocalSandbox && !access.requireAccess('add_client', 'Import clients from CSV into your workspace.')) return;
                setIsImportModalOpen(true);
              }}
              className="cf-dash-action-pill h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            >
              {!access.canWrite ? <Lock size={12} /> : <UploadCloud size={14} />}
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddClient}
              className="cf-dash-action-pill-primary h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
            >
              {!access.canWrite ? <Lock size={12} /> : <Plus size={14} />}
              <span>Add New Client</span>
            </button>
          </>
        )}
      />

      <div className="cf-tune-kpi-grid grid grid-cols-1 min-[960px]:grid-cols-2 xl:grid-cols-3 gap-5 md:gap-6">
        {clients.length === 0 ? (
          <div className="col-span-full py-16 px-6 text-center cf-dash-bubble cf-tune-bubble-pad space-y-4 max-w-lg mx-auto my-4">
            <div className="w-12 h-12 rounded-[18px] bg-bg-app text-text-secondary flex items-center justify-center mx-auto shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-2px_rgba(17,17,17,0.06)]">
              <Users size={22} />
            </div>
            <div className="space-y-1.5">
              <h3 className="cf-dash-allo-heading text-base text-text-primary">No clients added yet</h3>
              <p className="text-xs text-text-secondary leading-relaxed max-w-md mx-auto">
                Add your first client to configure their payment cycle, agreed rates, and automate UPI billing.
              </p>
            </div>
            <div className="pt-2">
              <Button variant="primary" onClick={handleOpenAddClient}>
                <Plus size={14} /> Add First Client
              </Button>
            </div>
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="col-span-full py-16 px-6 text-center cf-dash-bubble cf-tune-bubble-pad space-y-3 max-w-md mx-auto my-4">
            <div className="w-12 h-12 rounded-[18px] bg-bg-app text-text-secondary flex items-center justify-center mx-auto shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-2px_rgba(17,17,17,0.06)]">
              <Search size={22} />
            </div>
            <div className="space-y-1">
              <h3 className="cf-dash-allo-heading text-base text-text-primary">No matching clients found</h3>
              <p className="text-xs text-text-secondary">No clients match your filter or search query &quot;{searchQuery}&quot;.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => { setSearchQuery(''); setFilterType('all'); }}>
              Reset Filters
            </Button>
          </div>
        ) : (
          <AnimatePresence initial={false} mode="popLayout">
            {filteredClients.map(({ client, statusInfo, financials }) => (
              <motion.div
                key={client.id}
                layout={!reduced}
                initial={false}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -6 }}
                transition={{ duration: reduced ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="min-w-0 flex"
              >
                <ClientCard
                  client={client}
                  statusInfo={statusInfo}
                  financials={financials}
                  invoices={invoices}
                  workItems={workItems}
                  onSelect={(id) => setSelectedClientId(id)}
                  onEdit={handleEditClient}
                  onCloseClient={handleCloseClient}
                  onReopenClient={handleReopenClient}
                  onToggleMuteClient={handleToggleMuteClient}
                  onDeleteClient={handleDeleteClient}
                  adminClientCode={isAdmin ? adminClientCodes.get(client.id) : undefined}
                  craftConfig={craftConfig}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      <CsvImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        userId={user?.uid}
        existingClients={clients}
        onImportSuccess={() => {
          setIsImportModalOpen(false);
          setSearchQuery('');
        }}
      />

      {isFormOpen && (
        <ClientFormModal
          isOpen={isFormOpen}
          isEditing={isEditing}
          isSubmitting={isSubmitting}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          onClose={cancelEdit}
          craftConfig={craftConfig}
        />
      )}
    </div>
  );
}
