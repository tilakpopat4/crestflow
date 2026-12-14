/**
 * Route-aware mount wrapper for the CrestFlow onboarding chatbot.
 * Renders for visitors, onboarding users, and workspace users while hiding on
 * client-facing public portfolio, invoice, feedback, and admin views.
 */

import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useAccess } from '../../hooks/useAccess';
import { resolveRoute, type AppRoute, type RouteMatch } from '../../lib/router';
import { resolveCrestFlowTabLabel } from '../../shared/crestflowGuideRag';
import { OnboardingChatWidget } from './OnboardingChatWidget';

export const ROUTE_CHANGE_EVENT = 'crestflow:routechange';

export interface OnboardingChatHostProps {
  user: User | null;
}

const WORKSPACE_TOOL_ROUTES = new Set<AppRoute>([
  'dashboard',
  'clients',
  'work',
  'invoices',
  'reviews',
  'onboarding',
  'portfolio',
  'profile',
  'billing',
]);

/**
 * Determines whether the onboarding guide should be hidden.
 * Visible only for signed-in users inside the CrestFlow workspace tool.
 */
export function shouldHideOnboardingChat(match: RouteMatch, isAuthenticated = false): boolean {
  if (!isAuthenticated) {
    return true;
  }
  if (match.isSpecialMode) {
    return true;
  }
  return !WORKSPACE_TOOL_ROUTES.has(match.route);
}

/**
 * Maps a resolved route match and auth status to a clear context key for the guide prompt.
 */
export function resolveGuideContextRoute(match: RouteMatch, isAuthenticated: boolean): string {
  if (match.isSpecialMode === 'auth') return 'auth';
  if (!isAuthenticated && (match.route === 'dashboard' || match.isSpecialMode === 'promo')) {
    return 'landing';
  }
  return match.route;
}

/**
 * Keeps the onboarding chatbot synced with SPA navigation inside the signed-in workspace tool.
 */
export const OnboardingChatHost: React.FC<OnboardingChatHostProps> = ({ user }) => {
  const access = useAccess();
  const [routeMatch, setRouteMatch] = useState<RouteMatch>(() => {
    if (typeof window === 'undefined') {
      return { route: 'dashboard', path: '/dashboard', params: {} };
    }
    return resolveRoute(window.location.pathname, window.location.search);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncRoute = () => {
      setRouteMatch(resolveRoute(window.location.pathname, window.location.search));
    };

    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener(ROUTE_CHANGE_EVENT, syncRoute);

    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener(ROUTE_CHANGE_EVENT, syncRoute);
    };
  }, []);

  const isAuthenticated = Boolean(user);
  if (shouldHideOnboardingChat(routeMatch, isAuthenticated)) {
    return null;
  }

  const hasCompletedOnboarding =
    typeof window !== 'undefined' && user
      ? Boolean(window.localStorage.getItem(`crestflow_onboarded_${user.uid}`))
      : false;

  const isTrialOrNew =
    access.state === 'trialing' ||
    access.state === 'none' ||
    access.justStartedTrial ||
    !hasCompletedOnboarding;

  const contextRoute = resolveGuideContextRoute(routeMatch, isAuthenticated);

  return (
    <OnboardingChatWidget
      currentRoute={contextRoute}
      activeTab={resolveCrestFlowTabLabel(contextRoute)}
      userEmail={user?.email || ''}
      isAuthenticated={isAuthenticated}
      isTrialOrNew={isTrialOrNew}
    />
  );
};
