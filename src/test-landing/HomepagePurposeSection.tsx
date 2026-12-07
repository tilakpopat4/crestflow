import React from 'react';
import type { FooterPublicRoute } from './StickyFooter';

interface HomepagePurposeSectionProps {
  onNavigate?: (route: FooterPublicRoute) => void;
}

const CAPABILITIES = [
  {
    title: 'Client CRM & Retainers',
    body: 'Track active clients, sub-brands, agreed per-deliverable or monthly retainer rates, and 30-day billing cycles in one calm workspace.',
  },
  {
    title: 'Deliverable Logs & Approvals',
    body: 'Log daily video edits and creative work items with preview links so clients can review cuts and approve deliverables without scattered chats.',
  },
  {
    title: 'Direct UPI QR & GST Invoicing',
    body: 'Generate print-ready PDF invoices with embedded offline UPI QR codes and GST fields so clients pay directly to your bank with 0% commission.',
  },
  {
    title: 'Creator Portfolio & Reviews',
    body: 'Publish a curated public portfolio link showcasing approved work alongside verified client testimonials and onboarding inquiry intake.',
  },
] as const;

const GOOGLE_SCOPES = [
  {
    name: 'Google Sign-In',
    scope: 'openid, email, profile',
    detail: 'Authenticates your CrestFlow account securely and pre-fills your display name, email address, and profile avatar.',
  },
  {
    name: 'Google Drive (Optional)',
    scope: 'drive.file',
    detail: 'Used only when you explicitly upload deliverable preview videos from CrestFlow to your own Drive to attach shareable client links. Never accesses other Drive files.',
  },
  {
    name: 'Gmail (Optional)',
    scope: 'gmail.send, gmail.compose',
    detail: 'Used only when you explicitly click to compose or send your generated PDF invoices from your own Gmail address. Never reads your inbox or sends unsolicited mail.',
  },
] as const;

/**
 * Monochrome editorial product-purpose and Google APIs compliance section
 * rendered visibly on the public homepage for visitors and OAuth verification review.
 */
export const HomepagePurposeSection: React.FC<HomepagePurposeSectionProps> = ({ onNavigate }) => {
  const handleLegalNav = (e: React.MouseEvent<HTMLAnchorElement>, route: FooterPublicRoute) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <section
      id="overview"
      aria-labelledby="crestflow-purpose-heading"
      className="mx-auto w-full max-w-[76.25rem] bg-[#FFFFFF] px-6 py-12 sm:px-10 sm:py-16"
    >
      <div className="border-t border-[#E4E4E7] pt-12 sm:pt-16">
        <div className="max-w-[44rem]">
          <p className="lt-font-sub text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-[#71717A]">
            What CrestFlow Does
          </p>
          <h2
            id="crestflow-purpose-heading"
            className="lt-font-hero mt-3 text-[2rem] leading-[1.12] tracking-[-0.02em] text-[#111111] sm:text-[2.625rem]"
          >
            Built for independent freelancers to run clients, deliverables &amp; invoicing
          </h2>
          <p className="lt-font-sub mt-4 text-[0.9375rem] leading-[1.65] text-[#52525B]">
            <strong className="font-semibold text-[#111111]">CrestFlow</strong> (operated by Tilak Popat Films) is an
            end-to-end client workspace designed for video editors, designers, and solo creative studios. Everything
            needed to manage client relationships, log billable work, and collect zero-commission UPI payouts lives in
            one place—accessible to review publicly without signing in.
          </p>
        </div>

        {/* Core Product Capabilities */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((item) => (
            <div
              key={item.title}
              className="rounded-[0.875rem] border border-[#E4E4E7] bg-[#F7F7F8] p-5"
            >
              <h3 className="lt-font-sub text-[0.9375rem] font-semibold text-[#111111]">
                {item.title}
              </h3>
              <p className="lt-font-sub mt-2 text-[0.8125rem] leading-[1.6] text-[#52525B]">
                {item.body}
              </p>
            </div>
          ))}
        </div>

        {/* Transparent Google Workspace Integrations & Terms Compliance */}
        <div
          id="google-apis"
          className="mt-8 rounded-[1rem] border border-[#E4E4E7] bg-[#FAF9F4] p-6 sm:p-8"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="lt-font-sub text-[0.71875rem] font-semibold uppercase tracking-[0.16em] text-[#71717A]">
                Google Workspace Integrations &amp; Data Transparency
              </p>
              <h3 className="lt-font-sub mt-1.5 text-[1.125rem] font-semibold text-[#111111]">
                How CrestFlow uses Google APIs
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[0.8125rem] font-medium lt-font-sub">
              <a
                href="/privacy"
                onClick={(e) => handleLegalNav(e, 'privacy')}
                className="text-[#111111] underline underline-offset-4 hover:text-[#52525B]"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => handleLegalNav(e, 'terms')}
                className="text-[#111111] underline underline-offset-4 hover:text-[#52525B]"
              >
                Terms of Service
              </a>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {GOOGLE_SCOPES.map((item) => (
              <div
                key={item.name}
                className="rounded-[0.75rem] border border-[#E4E4E7] bg-[#FFFFFF] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="lt-font-sub text-[0.875rem] font-semibold text-[#111111]">
                    {item.name}
                  </span>
                  <span className="font-mono text-[0.6875rem] text-[#52525B] bg-[#F7F7F8] border border-[#E4E4E7] rounded px-2 py-0.5">
                    {item.scope}
                  </span>
                </div>
                <p className="lt-font-sub mt-2 text-[0.8125rem] leading-[1.55] text-[#52525B]">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <p className="lt-font-sub mt-5 border-t border-[#E4E4E7] pt-4 text-[0.8125rem] leading-[1.65] text-[#52525B]">
            <strong className="font-semibold text-[#111111]">Google APIs Terms of Service &amp; Limited Use:</strong>{' '}
            CrestFlow&apos;s use and transfer to any other app of information received from Google APIs adheres to the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111111] underline underline-offset-2"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements, and the{' '}
            <a
              href="https://developers.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#111111] underline underline-offset-2"
            >
              Google APIs Terms of Service
            </a>
            . CrestFlow is strictly a business CRM and invoicing platform—it does not provide AI image generation, does
            not use Google APIs or user data for AI-generated non-consensual intimate imagery (AI NCII), and never uses
            Google Workspace data to train generalized AI or machine learning models.
          </p>
        </div>
      </div>
    </section>
  );
};
