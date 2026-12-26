import React from 'react';
import { ServiceRequest } from '../../types';
import { Briefcase, Phone, Mail, Instagram } from 'lucide-react';
import { Button } from '../ui/button';
import { normalizeInstagramUrl, resolveEmailAvatarUrl } from '../../shared/avatarUtils';

interface ClientLeadsSectionProps {
  serviceRequests: ServiceRequest[];
  processingRequestId?: string | null;
  onAccept: (req: ServiceRequest) => void;
  onDecline: (req: ServiceRequest) => void;
}

export const ClientLeadsSection: React.FC<ClientLeadsSectionProps> = ({
  serviceRequests,
  processingRequestId,
  onAccept,
  onDecline,
}) => {
  const pendingRequests = serviceRequests.filter((req) => req.status === 'pending');
  if (pendingRequests.length === 0) return null;

  return (
    <div className="bg-bg-surface-raised border border-border-default rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2.5 text-text-primary font-semibold text-sm">
        <div className="w-7 h-7 rounded-lg bg-bg-surface-raised border border-border-default flex items-center justify-center text-text-secondary">
          <Briefcase size={15} />
        </div>
        <span>Incoming Client Onboardings & Inquiries ({pendingRequests.length})</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {pendingRequests.map((req) => (
          <div
            key={req.id}
            className="bg-bg-surface border border-bg-surface-raised p-4 rounded-xl flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ClientLeadAvatar
                    name={req.clientName || req.contactName}
                    email={req.contactEmail}
                    photoUrl={req.clientPhotoUrl}
                  />
                  <div className="min-w-0">
                    <h4 className="font-semibold text-text-primary text-sm truncate">{req.clientName}</h4>
                    <p className="text-xs text-text-secondary truncate">Contact: {req.contactName}</p>
                  </div>
                </div>
                {req.proposedRate ? (
                  <span className="text-xs font-mono tabular-nums text-text-secondary">
                    ₹{req.proposedRate}/reel
                  </span>
                ) : null}
              </div>

              <p className="text-xs text-text-secondary leading-relaxed bg-bg-surface-raised border border-bg-surface-raised p-2.5 rounded-lg">
                {req.projectDetails}
              </p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-text-secondary">
                <span className="flex items-center gap-1 font-mono">
                  <Phone size={12} /> {req.contactPhone}
                </span>
                <span className="flex items-center gap-1">
                  <Mail size={12} /> {req.contactEmail}
                </span>
                {normalizeInstagramUrl(req.instagram) && (
                  <a
                    href={normalizeInstagramUrl(req.instagram)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-text-secondary hover:text-text-primary hover:underline"
                  >
                    <Instagram size={12} /> Instagram
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-bg-surface-raised">
              <Button
                variant="ghost"
                size="sm"
                disabled={processingRequestId === req.id}
                onClick={() => onDecline(req)}
              >
                Decline
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={processingRequestId === req.id}
                onClick={() => onAccept(req)}
              >
                {processingRequestId === req.id ? 'Processing...' : 'Accept & Create Client'}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

function ClientLeadAvatar({ name, email, photoUrl }: { name: string; email?: string; photoUrl?: string }) {
  const [failed, setFailed] = React.useState(false);
  const src = resolveEmailAvatarUrl(email, photoUrl);
  React.useEffect(() => { setFailed(false); }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-8 h-8 rounded-full object-cover border border-border-default bg-bg-surface-raised shrink-0"
      />
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-bg-surface-raised border border-border-default text-text-primary flex items-center justify-center font-semibold text-xs shrink-0">
      {(name || 'C').charAt(0).toUpperCase()}
    </div>
  );
}

export default ClientLeadsSection;
