/**
 * Route-aware mount wrapper for the CrestFlow onboarding chatbot.
 * Renders for visitors, onboarding users, and workspace users while hiding on
 * client-facing public portfolio, invoice, feedback, and admin views.
 */

import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useAccess } from '../../hooks/useAccess';
import { resolveRoute, type RouteMatch } from '../../lib/router';
import { OnboardingChatWidget } from './OnboardingChatWidget';

export const ROUTE_CHANGE_EVENT = 'crestflow:routechange';

export interface OnboardingChatHostProps {
  user: User | null;
}

/**
 * Determines whether the onboarding guide should be hidden for the matched route.
 */
export function shouldHideOnboardingChat(match: RouteMatch): boolean {
  if (
    match.isSpecialMode === 'freelancer_profile' ||
    match.isSpecialMode === 'public_invoice' ||
    match.isSpecialMode === 'feedback'
  ) {
    return true;
  }
  return match.route === 'admin' || match.route === 'not_found';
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
 * Keeps the onboarding chatbot synced with SPA navigation across public and workspace routes.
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

  if (shouldHideOnboardingChat(routeMatch)) {
    return null;
  }

  const isAuthenticated = Boolean(user);
  const hasCompletedOnboarding =
    typeof window !== 'undefined' && user
      ? Boolean(window.localStorage.getItem(`crestflow_onboarded_${user.uid}`))
      : false;

  const isTrialOrNew =
    !isAuthenticated ||
    access.state === 'trialing' ||
    access.state === 'none' ||
    access.justStartedTrial ||
    !hasCompletedOnboarding;

  return (
    <OnboardingChatWidget
      currentRoute={resolveGuideContextRoute(routeMatch, isAuthenticated)}
      isAuthenticated={isAuthenticated}
      isTrialOrNew={isTrialOrNew}
    />
  );
};
