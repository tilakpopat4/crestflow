/* Draft: review with a qualified legal professional before publishing. */

import React from 'react';
import {
  getLegalTheme,
  LegalDocumentShell,
  LegalGrievanceCard,
  LegalLink,
  LegalSection,
  type LegalSupportingRoute,
} from './legal/MonochromeLegalPrimitives';

interface CookiePolicyPageProps {
  onNavigate?: (route: LegalSupportingRoute) => void;
  dark?: boolean;
  embedded?: boolean;
}

/**
 * Monochrome editorial Cookie & Storage Policy detailing strictly essential session markers and preferences.
 */
export default function CookiePolicyPage({
  onNavigate,
  dark = false,
  embedded = false,
}: CookiePolicyPageProps) {
  const t = getLegalTheme(dark);

  const storageItems = [
    {
      name: 'cf_auth_session',
      type: 'Essential Cookie',
      purpose: 'Marks active signed-in browser state (SameSite=Lax, 30 days) for route redirection.',
    },
    {
      name: 'Firebase Auth (IndexedDB)',
      type: 'Essential Auth Storage',
      purpose: 'Stores signed-in Firebase ID and refresh tokens securely on your device.',
    },
    {
      name: 'theme',
      type: 'Preference Storage',
      purpose: 'Remembers your Light or Dark theme selection across visits.',
    },
    {
      name: 'crestflow_footer_config_v1',
      type: 'UI Cache',
      purpose: 'Caches public footer links locally for instant first-paint navigation.',
    },
    {
      name: 'crestflow_chosen_plan',
      type: 'Session Storage',
      purpose: 'Preserves your selected plan across signup/login redirects during the active tab session.',
    },
    {
      name: 'CrestFlow Guide Session Keys',
      type: 'Session Storage',
      purpose: 'Stores active CrestFlow Guide chat history, session ID, and nudge state for the current tab session.',
    },
  ] as const;

  return (
    <LegalDocumentShell
      eyebrow="Legal · Cookie Policy"
      title="Cookie Policy"
      subtitle="Last updated: December 2026 · Strictly Essential Session & Preference Storage Only"
      highlights={[
        { label: 'Ad / Tracking Cookies', value: 'None (Zero Third-Party)' },
        { label: 'Session Cookie', value: 'cf_auth_session (Lax)' },
        { label: 'Portfolio Analytics', value: '100% Cookie-Free' },
      ]}
      dark={dark}
      embedded={embedded}
    >
      <LegalSection index="01" title="Overview" dark={dark} first>
        <p>
          CrestFlow (<strong className={t.strong}>Tilak Popat Films</strong>) uses only strictly essential cookies and
          first-party browser storage required to keep your workspace signed in, route authenticated sessions safely, and
          preserve your Light/Dark appearance choice. We do <strong className={t.strong}>not</strong> use third-party
          advertising networks or cross-site behavioral tracking cookies.
        </p>
      </LegalSection>

      <LegalSection index="02" title="Cookies & Storage We Use" dark={dark}>
        <p>The list below documents every browser cookie and client storage key set by CrestFlow:</p>
        <div className="mt-3 space-y-2.5">
          {storageItems.map((item) => (
            <div key={item.name} className={`rounded-[14px] p-4 ${t.softCard}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`lt-font-sub text-sm font-semibold tracking-[-0.01em] ${t.strong}`}>
                  {item.name}
                </span>
                <span className={`lt-font-sub text-[11px] font-medium uppercase tracking-[0.06em] ${t.muted}`}>
                  {item.type}
                </span>
              </div>
              <p className={`mt-1.5 text-xs sm:text-sm leading-relaxed ${t.body}`}>{item.purpose}</p>
            </div>
          ))}
        </div>
      </LegalSection>

      <LegalSection index="03" title="Cookie-Free Analytics & Third Parties" dark={dark}>
        <p>
          Public portfolio views record weekly aggregate metrics without placing tracking cookies on your visitors.
          When you initiate Google OAuth sign-in, Google Drive attachment workflows, or Razorpay checkout, those
          external providers apply their own strictly necessary security cookies on their respective origins.
        </p>
      </LegalSection>

      <LegalSection index="04" title="Managing Browser Storage" dark={dark}>
        <p>
          Signing out clears <strong className={t.strong}>cf_auth_session</strong> and your local Firebase Auth
          session. You can also inspect, block, or clear cookies and site storage anytime via your browser settings; note
          that blocking essential session storage will prevent signing into the dashboard. For more on data handling,
          review our{' '}
          <LegalLink href="/privacy" route="privacy" onNavigate={onNavigate} dark={dark}>
            Privacy Policy
          </LegalLink>
          .
        </p>
      </LegalSection>

      <LegalSection index="05" title="Questions & Support" dark={dark}>
        <LegalGrievanceCard dark={dark} onNavigate={onNavigate} />
      </LegalSection>
    </LegalDocumentShell>
  );
}
