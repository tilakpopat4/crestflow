import React from 'react';
import { User } from 'firebase/auth';
import { AppRoute } from '../../lib/router';
import PrivacyPolicyPage from '../PrivacyPolicyPage';
import TermsOfServicePage from '../TermsOfServicePage';
import RefundPolicyPage from '../RefundPolicyPage';
import ContactPage from '../ContactPage';
import PricingPage from '../subscription/PricingPage';
import Footer from '../Footer';
import Logo from '../Logo';

interface PublicPageViewProps {
  currentRoute: AppRoute;
  user: User | null;
  onNavigate: (route: AppRoute) => void;
}

export default function PublicPageView({
  currentRoute,
  user,
  onNavigate,
}: PublicPageViewProps) {
  return (
    <div className="min-h-screen bg-bg-app text-text-primary flex flex-col justify-between">
      {/* Public Top Header */}
      <header className="border-b border-border-default bg-bg-surface px-4 sm:px-8 py-3 sticky top-0 z-40">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2 cursor-pointer border-0 bg-transparent"
          >
            <Logo className="w-7 h-7" />
            <span className="font-bold text-text-primary text-base tracking-tight">CrestFlow</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className={`text-xs px-3 py-1.5 rounded-full transition-colors duration-150 cursor-pointer border-0 ${
                currentRoute === 'pricing'
                  ? 'bg-pill-active-bg text-pill-active-fg font-semibold'
                  : 'bg-transparent text-pill-inactive-fg font-medium hover:bg-pill-hover-bg hover:text-pill-hover-fg'
              }`}
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg border-0 transition-colors duration-150 cursor-pointer"
            >
              {user ? 'Open Workspace' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {currentRoute === 'privacy' && <PrivacyPolicyPage onNavigate={onNavigate} />}
        {currentRoute === 'terms' && <TermsOfServicePage onNavigate={onNavigate} />}
        {currentRoute === 'refund' && <RefundPolicyPage onNavigate={onNavigate} />}
        {currentRoute === 'contact' && <ContactPage />}
        {currentRoute === 'pricing' && (
          <PricingPage
            user={user}
            onNavigateToDashboard={() => onNavigate('dashboard')}
            onNavigateToAuth={() => onNavigate('dashboard')}
          />
        )}
      </main>

      {/* Unified Footer */}
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
