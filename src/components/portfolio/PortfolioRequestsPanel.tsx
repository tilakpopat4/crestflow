import React, { useMemo, useState } from 'react';
import { Search, Inbox, Users, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ServiceRequest } from '../../types';
import { OnboardingRequestCard } from '../onboarding/OnboardingRequestCard';
import { StatCard } from '../ui/StatCard';
import { EmptyState } from '../ui/EmptyState';

type FilterStatus = 'pending' | 'accepted' | 'declined' | 'all';

interface PortfolioRequestsPanelProps {
  serviceRequests: ServiceRequest[];
  loading: boolean;
  onAccept: (request: ServiceRequest) => Promise<void>;
  onDecline: (request: ServiceRequest) => Promise<void>;
  onRestore: (request: ServiceRequest) => Promise<void>;
  onNavigateToClients?: () => void;
}

/**
 * Streamlined incoming client requests panel rendered inside the merged Portfolio tab.
 */
export function PortfolioRequestsPanel({
  serviceRequests,
  loading,
  onAccept,
  onDecline,
  onRestore,
  onNavigateToClients,
}: PortfolioRequestsPanelProps) {
  const shouldReduceMotion = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('pending');

  const counts = useMemo(
    () => ({
      all: serviceRequests.length,
      pending: serviceRequests.filter((r) => r.status === 'pending').length,
      accepted: serviceRequests.filter((r) => r.status === 'accepted').length,
      declined: serviceRequests.filter((r) => r.status === 'declined').length,
    }),
    [serviceRequests],
  );

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return serviceRequests
      .filter((req) => {
        if (statusFilter !== 'all' && req.status !== statusFilter) return false;
        if (!query) return true;
        return (
          req.clientName?.toLowerCase().includes(query) ||
          req.contactName?.toLowerCase().includes(query) ||
          req.contactEmail?.toLowerCase().includes(query) ||
          req.projectDetails?.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [serviceRequests, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5">
        <StatCard label="Pending" value={counts.pending} icon={Inbox} />
        <StatCard label="Accepted" value={counts.accepted} icon={CheckCircle2} />
        <StatCard label="Total Requests" value={counts.all} icon={Users} />
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" size={15} />
          <input
            type="text"
            placeholder="Search requests..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-bg-surface border border-border-default rounded-lg pl-9 pr-4 py-2 text-xs text-text-primary placeholder:text-text-secondary outline-none focus:border-input-border-focus transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 bg-bg-surface border border-border-default p-1 rounded-lg self-start sm:self-auto overflow-x-auto max-w-full">
          {(['pending', 'accepted', 'declined', 'all'] as FilterStatus[]).map((tab) => {
            const isActive = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer border-0 ${
                  isActive
                    ? 'bg-bg-surface-raised text-text-primary'
                    : 'bg-transparent text-text-secondary hover:text-pill-hover-fg hover:bg-pill-hover-bg'
                }`}
              >
                {tab}{' '}
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  ({counts[tab]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-text-secondary font-mono">
          Loading requests...
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={statusFilter + (searchQuery ? `-${searchQuery}` : '')}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            {filteredRequests.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title={
                  searchQuery
                    ? 'No matching requests'
                    : statusFilter === 'pending'
                    ? 'No pending requests'
                    : 'No requests yet'
                }
                description={
                  searchQuery
                    ? 'Try a different search term or status filter.'
                    : 'Client inquiries submitted through your portfolio link will appear here.'
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                {filteredRequests.map((req) => (
                  <OnboardingRequestCard
                    key={req.id}
                    request={req}
                    onAccept={onAccept}
                    onDecline={onDecline}
                    onRestore={onRestore}
                    onNavigateToClients={onNavigateToClients}
                  />
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
