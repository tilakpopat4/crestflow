import React, { Suspense } from 'react';
import { AppRoute, RouteMatch } from '../../lib/router';
import { lazyWithRetry } from '../../lib/lazyWithRetry';

const PublicFreelancerProfile = lazyWithRetry(() => import('../PublicFreelancerProfile'));
const ClientFeedbackForm = lazyWithRetry(() => import('../ClientFeedbackForm'));
const PublicInvoicePage = lazyWithRetry(() => import('../invoice/PublicInvoicePage'));
const FeatureTilePreview = lazyWithRetry(() => import('../FeatureTile'));
const NotFoundScreen = lazyWithRetry(() => import('../NotFoundScreen'));

interface SpecialRouteViewProps {
  currentRoute: AppRoute;
  isSpecialMode?: RouteMatch['isSpecialMode'];
  params: Record<string, string>;
  onNavigate: (route: AppRoute) => void;
  fallback: React.ReactNode;
}

/**
 * Handles standalone public routes (/invoice/:id, ?feedback=true, /portfolio/:id, /404)
 * cleanly before workspace authentication checks run.
 */
export const SpecialRouteView: React.FC<SpecialRouteViewProps> = ({
  currentRoute,
  isSpecialMode,
  params,
  onNavigate,
  fallback,
}) => {
  if (isSpecialMode === 'public_invoice' && params.invoiceId) {
    return (
      <Suspense fallback={fallback}>
        <PublicInvoicePage invoiceId={params.invoiceId} token={params.t || ''} />
      </Suspense>
    );
  }

  if (isSpecialMode === 'feedback') {
    return (
      <Suspense fallback={fallback}>
        <ClientFeedbackForm />
      </Suspense>
    );
  }

  if (isSpecialMode === 'freelancer_profile' && (params.freelancerId || params.username)) {
    const targetHandle = params.username || params.freelancerId;
    return (
      <Suspense fallback={fallback}>
        <PublicFreelancerProfile freelancerId={targetHandle} />
      </Suspense>
    );
  }

  if (currentRoute === 'feature_tile') {
    return (
      <Suspense fallback={fallback}>
        <FeatureTilePreview />
      </Suspense>
    );
  }

  if (currentRoute === 'not_found') {
    return (
      <Suspense fallback={fallback}>
        <NotFoundScreen onBack={() => onNavigate('dashboard')} />
      </Suspense>
    );
  }

  return null;
};
