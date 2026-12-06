import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { FernlyMagneticButton, FernlyMatteCard } from './ui/fernly-matte';
import PrivacyPolicyPage from './PrivacyPolicyPage';
import TermsOfServicePage from './TermsOfServicePage';
import RefundPolicyPage from './RefundPolicyPage';
import CookiePolicyPage from './CookiePolicyPage';
import ContactPage from './ContactPage';
import './auth/auth-screen.css';

export type SupportingRoute = 'privacy' | 'terms' | 'refund' | 'cookies' | 'contact';

interface SupportingInfoModalProps {
  route: SupportingRoute | null;
  onClose: () => void;
  onNavigate: (route: SupportingRoute) => void;
}

/**
 * Monochrome modal dialog for viewing legal/support documents inline in light or dark mode.
 */
export default function SupportingInfoModal({
  route,
  onClose,
  onNavigate,
}: SupportingInfoModalProps) {
  const { isDark } = useTheme();

  useEffect(() => {
    if (!route) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [route, onClose]);

  if (!route) return null;

  const titleMap: Record<SupportingRoute, string> = {
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    refund: 'Cancellation & Refund Policy',
    cookies: 'Cookie Policy',
    contact: 'Contact Us',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleMap[route]}
      onClick={onClose}
      className={`cf-auth-screen-root ${
        isDark ? 'cf-theme-dark bg-black/75' : 'bg-[#111111]/45'
      } fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 backdrop-blur-xs cursor-pointer select-none`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] md:max-h-[85vh] flex flex-col cursor-default select-text"
      >
        <FernlyMatteCard
          tone={isDark ? 'dark' : 'white'}
          className="flex flex-col overflow-hidden max-h-[90vh] md:max-h-[85vh]"
        >
          <div
            className={`px-6 py-4 flex items-center justify-between border-b shrink-0 ${
              isDark ? 'border-[#22222C]' : 'border-[#E4E4E7]'
            }`}
          >
            <h2
              className={`lt-font-hero text-[22px] font-normal tracking-tight ${
                isDark ? 'text-[#FFFFFF]' : 'text-[#111111]'
              }`}
            >
              {titleMap[route]}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-full transition-colors cursor-pointer border-0 bg-transparent ${
                isDark
                  ? 'text-[#B4B4BE] hover:text-[#FFFFFF] hover:bg-[#1E1E27]'
                  : 'text-[#71717A] hover:text-[#111111] hover:bg-[#F3F4F6]'
              }`}
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto p-5 sm:p-7 flex-1">
            {route === 'privacy' && (
              <PrivacyPolicyPage onNavigate={(r) => onNavigate(r)} dark={isDark} embedded />
            )}
            {route === 'terms' && (
              <TermsOfServicePage onNavigate={(r) => onNavigate(r)} dark={isDark} embedded />
            )}
            {route === 'refund' && (
              <RefundPolicyPage onNavigate={(r) => onNavigate(r)} dark={isDark} embedded />
            )}
            {route === 'cookies' && (
              <CookiePolicyPage onNavigate={(r) => onNavigate(r)} dark={isDark} embedded />
            )}
            {route === 'contact' && <ContactPage dark={isDark} embedded />}
          </div>

          <div
            className={`px-6 py-3.5 border-t flex items-center justify-end shrink-0 ${
              isDark ? 'border-[#22222C]' : 'border-[#E4E4E7]'
            }`}
          >
            <FernlyMagneticButton
              type="button"
              variant="secondary"
              dark={isDark}
              onClick={onClose}
              className="min-h-[38px] px-5 py-1.5 text-xs font-semibold"
            >
              Close
            </FernlyMagneticButton>
          </div>
        </FernlyMatteCard>
      </div>
    </div>
  );
}
