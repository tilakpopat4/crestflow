import { useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { AppRoute, RouteMatch } from '../lib/router';
import {
  resolveAuthenticatedRedirect,
  resolvePortfolioTrialRedirect,
  resolveUnauthenticatedRedirect,
} from '../lib/authRedirect';
import { trackAccessEvent } from '../lib/analytics';

interface UseWorkspaceRedirectsOptions {
  authLoading: boolean;
  user: User | null;
  rawPathname: string;
  currentRoute: AppRoute;
  isSpecialMode?: RouteMatch['isSpecialMode'];
  isPaidSubscriber: boolean;
  isAccessLoading: boolean;
  navigate: (target: AppRoute | string, queryParams?: Record<string, string>, replace?: boolean) => void;
}

/**
 * Coordinates auth-state route redirects and 7-day trial Portfolio-to-Pricing redirects.
 */
export function useWorkspaceRedirects({
  authLoading,
  user,
  rawPathname,
  currentRoute,
  isSpecialMode,
  isPaidSubscriber,
  isAccessLoading,
  navigate,
}: UseWorkspaceRedirectsOptions) {
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const target = resolveUnauthenticatedRedirect(rawPathname, currentRoute, isSpecialMode);
      if (target) navigate(target, undefined, true);
      return;
    }
    const authTarget = resolveAuthenticatedRedirect(rawPathname, isSpecialMode, currentRoute);
    if (authTarget) navigate(authTarget, undefined, true);
  }, [authLoading, user, rawPathname, currentRoute, isSpecialMode, navigate]);

  useEffect(() => {
    if (authLoading || !user || isSpecialMode || currentRoute === 'admin') return;
    const pricingRedirect = resolvePortfolioTrialRedirect(currentRoute, isPaidSubscriber, isAccessLoading);
    if (pricingRedirect) {
      trackAccessEvent('upgrade_sheet_opened', {
        action: 'portfolio_premium',
        source: 'direct_url',
      });
      navigate('pricing', { reason: 'portfolio' }, true);
    }
  }, [authLoading, user, isSpecialMode, currentRoute, isPaidSubscriber, isAccessLoading, navigate]);

  const redirectPortfolioToPricing = useCallback(() => {
    trackAccessEvent('upgrade_sheet_opened', {
      action: 'portfolio_premium',
      source: 'sidebar',
    });
    navigate('pricing', { reason: 'portfolio' });
  }, [navigate]);

  return { redirectPortfolioToPricing };
}
