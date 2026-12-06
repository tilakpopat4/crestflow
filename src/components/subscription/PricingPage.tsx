import React from 'react';
import { User } from 'firebase/auth';
import { UserProfile } from '../../types';
import { AppRoute } from '../../lib/router';
import { useTheme } from '../../context/ThemeContext';
import { MonochromeComparePlans } from './MonochromeComparePlans';

interface PricingPageProps {
  user?: User | null;
  profile?: UserProfile | null;
  dark?: boolean;
  onNavigate?: (route: AppRoute) => void;
  onNavigateToDashboard?: () => void;
  onSubscriptionActivated?: () => void;
  onNavigateToAuth?: (path?: string) => void;
}

/**
 * Monochrome editorial Compare Plans & Razorpay Pricing page supporting Light and Dark themes.
 */
export default function PricingPage({
  user,
  profile,
  dark,
  onNavigate,
  onNavigateToDashboard,
  onSubscriptionActivated,
  onNavigateToAuth,
}: PricingPageProps) {
  const { isDark } = useTheme();
  const effectiveDark = dark ?? isDark;

  return (
    <MonochromeComparePlans
      user={user}
      profile={profile}
      dark={effectiveDark}
      showHeader={false}
      onNavigate={(r) => {
        if (r === 'dashboard' && onNavigateToDashboard) {
          onNavigateToDashboard();
          return;
        }
        onNavigate?.(r);
      }}
      onActivated={onSubscriptionActivated}
      onRequireAuth={(planId) => {
        const dest = planId ? `/signup?plan=${encodeURIComponent(planId)}` : '/signup';
        if (onNavigateToAuth) {
          onNavigateToAuth(dest);
          return;
        }
        window.history.pushState({}, '', dest);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }}
    />
  );
}
