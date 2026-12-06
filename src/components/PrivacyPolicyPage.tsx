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

interface PrivacyPolicyPageProps {
  onNavigate?: (route: LegalSupportingRoute) => void;
  dark?: boolean;
  embedded?: boolean;
}

/**
 * Monochrome editorial Privacy Policy page supporting both light and reversed dark themes.
 */
export default function PrivacyPolicyPage({
  onNavigate,
  dark = false,
  embedded = false,
}: PrivacyPolicyPageProps) {
  const t = getLegalTheme(dark);

  return (
    <LegalDocumentShell
      eyebrow="Legal · Privacy Policy"
      title="Privacy Policy"
      subtitle="Last updated: October 2026 · Review Status: Pending Legal Verification"
      highlights={[
        { label: 'Compliance', value: 'IT Act 2000 & DPDP 2023' },
        { label: 'Card Data', value: 'Never Stored on Servers' },
        { label: 'Deletion SLA', value: 'Within 30 Business Days' },
      ]}
      dark={dark}
      embedded={embedded}
    >
      <LegalSection index="01" title="Overview" dark={dark} first>
        <p>
          This Privacy Policy explains how <strong className={t.strong}>Tilak Popat Films</strong> (&quot;we&quot;,
          &quot;us&quot;, or &quot;our&quot;) collects, uses, and safeguards information when you use our product, the{' '}
          <strong className={t.strong}>CrestFlow</strong> platform (&quot;Service&quot;). For details on browser
          cookies and local storage keys, see our{' '}
          <LegalLink href="/cookies" route="cookies" onNavigate={onNavigate} dark={dark}>
            Cookie Policy
          </LegalLink>
          .
        </p>
      </LegalSection>

      <LegalSection index="02" title="Data We Collect" dark={dark}>
        <p>We collect information strictly necessary to provide freelance workflow and invoicing services:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className={t.strong}>Account Identity:</strong> Google or email account profile information (email,
            full name, profile picture) during authentication.
          </li>
          <li>
            <strong className={t.strong}>Freelancer Profile:</strong> Professional title, business bio, portfolio links,
            and freelance start date.
          </li>
          <li>
            <strong className={t.strong}>Invoicing &amp; Payout Rails:</strong> Personal UPI ID (VPA) and optional bank
            account details entered by you to render on your client invoices.
          </li>
          <li>
            <strong className={t.strong}>Workflow Entities:</strong> Client contact details, work item logs, deliverables,
            and invoice line items.
          </li>
        </ul>
      </LegalSection>

      <LegalSection index="03" title="How Your Information Is Used" dark={dark}>
        <p>Collected information is used solely to operate the core platform:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Generating professional invoices with dynamic UPI QR codes for direct zero-commission client payment.</li>
          <li>Hosting token-scoped client review portals and portfolio share links for deliverable review and sign-off.</li>
          <li>Automating invoice scheduling and delivery via authorized integrations when configured by you.</li>
          <li>Processing Pro subscription orders and verified webhooks via Razorpay.</li>
        </ul>
      </LegalSection>

      <LegalSection index="04" title="Payment Processing via Razorpay" dark={dark}>
        <p>
          Subscription payments for CrestFlow Pro are processed through Razorpay. We do not process, receive, or store
          your credit card numbers, CVVs, or net banking passwords. Transaction data is secured under Razorpay&apos;s
          PCI-DSS compliant payment gateway standards.
        </p>
      </LegalSection>

      <LegalSection index="05" title="Data Retention and Deletion" dark={dark}>
        <p>
          Your account data and workspace records are retained as long as your account remains active. Upon deletion in
          Settings or written request, your profile and workspace records are purged from active databases within 30
          business days, except where retention is legally mandated under Indian accounting and financial compliance laws.
        </p>
      </LegalSection>

      <LegalSection index="06" title="User Rights and Controls" dark={dark}>
        <p>As a CrestFlow user, you maintain full control over your information:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>You may update or remove client, invoice, or UPI details directly within your dashboard at any time.</li>
          <li>You may revoke Google permissions via your Google Security account settings.</li>
          <li>You may export your workspace (JSON &amp; CSV) or request deletion directly from Settings or support.</li>
        </ul>
      </LegalSection>

      <LegalSection index="07" title="Governing Law (India)" dark={dark}>
        <p>
          This Privacy Policy is governed by the laws of India, including the Information Technology Act, 2000 and the
          Digital Personal Data Protection Act, 2023. Disputes shall be subject to the exclusive jurisdiction of courts
          located in <strong className={t.strong}>Gandhinagar, Gujarat</strong>, India.
        </p>
      </LegalSection>

      <LegalSection index="08" title="Contact & Grievance Redressal" dark={dark}>
        <LegalGrievanceCard dark={dark} onNavigate={onNavigate} />
      </LegalSection>
    </LegalDocumentShell>
  );
}
