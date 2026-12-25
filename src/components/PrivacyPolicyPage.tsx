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
      subtitle="Effective & Last Updated: December 2026 · Operator: Tilak Popat Films"
      highlights={[
        { label: 'Google APIs', value: 'Limited Use Compliant' },
        { label: 'Card Data', value: 'Never Stored on Servers' },
        { label: 'Deletion SLA', value: 'Within 30 Business Days' },
      ]}
      dark={dark}
      embedded={embedded}
    >
      <LegalSection index="01" title="Overview" dark={dark} first>
        <p>
          This Privacy Policy explains how <strong className={t.strong}>Tilak Popat Films</strong> (&quot;we&quot;,
          &quot;us&quot;, or &quot;our&quot;) collects, uses, stores, protects, and deletes information when you use{' '}
          <strong className={t.strong}>CrestFlow</strong> (<span className="font-mono">https://crestflow.space</span>),
          our end-to-end freelancer CRM, deliverable tracking, client portal, and direct UPI invoicing platform
          (&quot;Service&quot;). For details on essential browser cookies and local storage keys, see our{' '}
          <LegalLink href="/cookies" route="cookies" onNavigate={onNavigate} dark={dark}>
            Cookie Policy
          </LegalLink>
          .
        </p>
      </LegalSection>

      <LegalSection index="02" title="Data We Collect" dark={dark}>
        <p>We collect only the information strictly necessary to provide freelance CRM and invoicing workflows:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className={t.strong}>Account Identity:</strong> Google or email account profile information (email
            address, full name, and profile photo) provided during authentication.
          </li>
          <li>
            <strong className={t.strong}>Freelancer Profile &amp; Portfolio:</strong> Optional professional title,
            business bio, portfolio showcase links, and freelance start date entered by you.
          </li>
          <li>
            <strong className={t.strong}>Invoicing &amp; Payout Rails:</strong> Personal or business UPI ID (VPA),
            optional GSTIN/billing address, and optional bank account details entered by you solely to render on your
            client invoices.
          </li>
          <li>
            <strong className={t.strong}>Workflow Entities:</strong> Client contact details, deliverable work logs,
            invoice line items, and payment statuses that you create inside your workspace.
          </li>
          <li>
            <strong className={t.strong}>CrestFlow Guide (AI Support Chat):</strong> Support prompts you type, your
            active workspace screen label, optional screenshots you attach, and your email address/session identifier
            when you request a support ticket or live developer handoff.
          </li>
        </ul>
      </LegalSection>

      <LegalSection index="03" title="Google API Services User Data Policy & Limited Use" dark={dark}>
        <p>
          <strong className={t.strong}>
            CrestFlow&apos;s use and transfer to any other app of information received from Google APIs will adhere to
            the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </strong>
        </p>
        <p>
          Google Workspace integrations in CrestFlow are optional and strictly user-initiated. We request only the
          narrowest OAuth scopes needed for each feature:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className={t.strong}>Google Sign-In (openid, email, profile):</strong> Used solely to authenticate
            your account, identify your workspace, and pre-fill your name, email address, and profile avatar.
          </li>
          <li>
            <strong className={t.strong}>Google Drive (https://www.googleapis.com/auth/drive.file):</strong> Used only
            when you explicitly upload a client deliverable video or preview asset from CrestFlow to your own Google
            Drive and generate a shareable view link. Because <span className="font-mono">drive.file</span> is scoped
            exclusively to files created or opened by CrestFlow, we never browse, read, index, or modify any other
            files in your Google Drive.
          </li>
          <li>
            <strong className={t.strong}>
              Gmail (https://www.googleapis.com/auth/gmail.send):
            </strong>{' '}
            Used exclusively when you explicitly click to send a generated PDF invoice or payment reminder to your client
            from your own Gmail address. CrestFlow never reads your Gmail inbox, never accesses incoming messages, and
            never sends unsolicited or automated marketing emails through your Gmail account (platform account notices
            are sent separately from CrestFlow&apos;s own <span className="font-mono">support.crestflow@gmail.com</span>{' '}
            address).
          </li>
        </ul>
      </LegalSection>

      <LegalSection index="04" title="How Information Is Used & Google APIs Compliance" dark={dark}>
        <p>Collected information is used exclusively to deliver user-requested workspace functionality:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Generating professional PDF invoices with dynamic UPI QR codes for direct zero-commission client payouts.</li>
          <li>Hosting token-scoped client invoice links and optional published portfolio pages configured by you.</li>
          <li>Executing user-initiated Google Drive deliverable uploads and Gmail invoice sends strictly at your direction.</li>
          <li>Processing CrestFlow Pro subscription orders and verified webhooks via Razorpay.</li>
          <li>
            <strong className={t.strong}>No Sale, No Advertising, No AI Training, No Human Access, No AI NCII:</strong> We
            never sell personal or Google user data, never share it with advertisers or data brokers, and never use Google
            Workspace data to develop, improve, or train generalized AI or machine learning models. CrestFlow personnel do
            not read Google user data except with your explicit affirmative consent for support troubleshooting, when
            required for security investigations or legal compliance, or when aggregated and anonymized. CrestFlow
            strictly complies with the{' '}
            <a
              href="https://developers.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Google APIs Terms of Service
            </a>{' '}
            and does not provide image generation or use Google APIs for AI-generated non-consensual intimate imagery
            (AI NCII).
          </li>
        </ul>
      </LegalSection>

      <LegalSection index="05" title="Data Storage, Security, AI Processing & Razorpay Payments" dark={dark}>
        <p>
          Workspace records are stored in Google Cloud / Firebase Firestore with strict per-user access control rules,
          encrypted in transit via HTTPS/TLS and at rest. Short-lived Google OAuth access tokens for Gmail sends and
          encrypted server-side Drive OAuth tokens (used strictly to complete user-initiated <span className="font-mono">drive.file</span>{' '}
          uploads until disconnected or revoked) are never shared with third parties. Subscription payments for CrestFlow
          Pro are processed exclusively through Razorpay under PCI-DSS security standards; we never receive or store
          your credit card numbers, CVVs, or banking passwords.
        </p>
        <p>
          <strong className={t.strong}>CrestFlow Guide Third-Party AI Inference:</strong> When you send a message or
          screenshot to CrestFlow Guide, our server routes only your submitted chat turns, active tab label, and
          attached image using server-side credentials (never exposed in the browser) to{' '}
          <strong className={t.strong}>NVIDIA NIM</strong> (primary),{' '}
          <strong className={t.strong}>Cloudflare Workers AI</strong>, or{' '}
          <strong className={t.strong}>Google Gemini API</strong> (fallbacks) strictly to generate your support reply.
          Please avoid entering sensitive passwords, payment secrets, or government ID numbers into support chat or
          screenshots.
        </p>
        <p>
          <strong className={t.strong}>Bot &amp; Abuse Protection (Cloudflare Turnstile):</strong> We use{' '}
          <strong className={t.strong}>Cloudflare Turnstile</strong> on authentication and contact forms to distinguish
          human visitors from automated bots without displaying intrusive ads or tracking you across websites. Turnstile
          evaluates browser and request signals directly with Cloudflare to issue a one-time verification token. Its data
          handling is governed by the{' '}
          <a
            href="https://www.cloudflare.com/turnstile-privacy-policy/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Cloudflare Turnstile Privacy Addendum
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection index="06" title="Data Retention, Deletion & Revoking Access" dark={dark}>
        <p>
          Your account data and workspace records are retained only while your account remains active. Upon in-app
          account deletion in Profile Settings or written request to{' '}
          <a href="mailto:support.crestflow@gmail.com" className="underline">
            support.crestflow@gmail.com
          </a>
          , your profile and workspace records are purged from active databases within 30 business days, except where
          retention is legally mandated under Indian accounting and financial compliance laws. You can revoke
          CrestFlow&apos;s Google Drive, Gmail, or Sign-In permissions at any time via{' '}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Google Account Permissions
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection index="07" title="User Rights & Governing Law (India)" dark={dark}>
        <p>
          You maintain full control over your information and may view, update, export (JSON &amp; CSV), or delete your
          workspace data at any time. This Privacy Policy is governed by the laws of India, including the Information
          Technology Act, 2000 and the Digital Personal Data Protection Act, 2023. Disputes shall be subject to the
          exclusive jurisdiction of courts located in <strong className={t.strong}>Gandhinagar, Gujarat</strong>, India.
        </p>
      </LegalSection>

      <LegalSection index="08" title="Contact & Grievance Redressal" dark={dark}>
        <LegalGrievanceCard dark={dark} onNavigate={onNavigate} />
      </LegalSection>
    </LegalDocumentShell>
  );
}
