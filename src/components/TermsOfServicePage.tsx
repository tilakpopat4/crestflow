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

interface TermsOfServicePageProps {
  onNavigate?: (route: LegalSupportingRoute) => void;
  dark?: boolean;
  embedded?: boolean;
}

/**
 * Monochrome editorial Terms of Service page supporting both light and reversed dark themes.
 */
export default function TermsOfServicePage({
  onNavigate,
  dark = false,
  embedded = false,
}: TermsOfServicePageProps) {
  const t = getLegalTheme(dark);

  return (
    <LegalDocumentShell
      eyebrow="Legal · Terms of Service"
      title="Terms of Service"
      subtitle="Last updated: October 2026 · Review Status: Pending Legal Verification"
      highlights={[
        { label: 'Operator', value: 'Tilak Popat Films' },
        { label: 'Billing Partner', value: 'Razorpay (INR)' },
        { label: 'Jurisdiction', value: 'Gandhinagar, Gujarat' },
      ]}
      dark={dark}
      embedded={embedded}
    >
      <LegalSection index="01" title="Acceptance of Terms" dark={dark} first>
        <p>
          By accessing, registering for, or using the CrestFlow application (&quot;Service&quot;), operated by{' '}
          <strong className={t.strong}>Tilak Popat Films</strong> (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;),
          you agree to be bound by these Terms of Service (&quot;Terms&quot;). If you do not agree to these Terms,
          you may not access or use the Service.
        </p>
      </LegalSection>

      <LegalSection index="02" title="Account Responsibilities" dark={dark}>
        <p>To access the features of CrestFlow, you must authenticate through a valid Google or email account. You agree that:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>You are responsible for maintaining the confidentiality of your credentials and account access.</li>
          <li>You are entirely responsible for all activities, data entries, and communications conducted under your account.</li>
          <li>You will provide accurate, current, and complete business information when setting up your profile, UPI details, and invoices.</li>
          <li>You will promptly notify us of any unauthorized use or security compromise regarding your account.</li>
        </ul>
      </LegalSection>

      <LegalSection index="03" title="Acceptable Use" dark={dark}>
        <p>You agree to use CrestFlow strictly for lawful professional client management purposes. You agree not to:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Use the Gmail API or messaging integration to transmit unsolicited commercial messages, bulk spam, or fraudulent claims.</li>
          <li>Attempt to reverse-engineer, decompile, or disrupt the integrity or security of the Service or its underlying database.</li>
          <li>Abuse CrestFlow Guide via automated scraping, prompt-injection attempts, or intentional exhaustion of server-side AI API rate limits.</li>
          <li>Impersonate any person or business entity, or misrepresent your affiliation with another entity.</li>
          <li>Store or distribute illegal, infringing, or defamatory materials through work logs or invoice attachments.</li>
        </ul>
      </LegalSection>

      <LegalSection index="04" title="User Content and Ownership" dark={dark}>
        <p>
          You retain full, exclusive ownership of all data, client lists, work descriptions, rates, invoices, media
          assets, and files that you input into CrestFlow (&quot;User Content&quot;). We do not claim any intellectual
          property rights or ownership over your User Content. You grant us only the limited, non-exclusive license
          necessary to store, display, and transmit your User Content solely to operate the Service on your behalf.
        </p>
      </LegalSection>

      <LegalSection index="05" title="Subscription Billing and Payments via Razorpay" dark={dark}>
        <p>Paid subscriptions for CrestFlow Pro are billed and renewed through our authorized payment gateway partner, Razorpay:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>All subscription fees are stated and charged in Indian Rupees (INR) inclusive of applicable taxes.</li>
          <li>Subscriptions follow the selected billing cycle (monthly, quarterly, or yearly) as shown at checkout.</li>
          <li>
            Cancellation and refund terms are subject to our dedicated{' '}
            <LegalLink href="/refund" route="refund" onNavigate={onNavigate} dark={dark}>
              Cancellation &amp; Refund Policy
            </LegalLink>
            .
          </li>
        </ul>
      </LegalSection>

      <LegalSection index="06" title="CrestFlow Guide (AI Support Assistant) & Disclaimers" dark={dark}>
        <p>
          CrestFlow Guide uses third-party AI inference providers (NVIDIA NIM and Google Gemini API) via server-side API
          keys to answer product questions and optionally escalate support tickets or live developer chats. AI-generated
          replies are provided for informational product guidance only and do not constitute legal, tax, GST, or
          financial advice; you remain solely responsible for verifying your invoices, tax filings, and client agreements.
          Do not submit passwords, API keys, or sensitive third-party secrets into support chat prompts or screenshots.
        </p>
      </LegalSection>

      <LegalSection index="07" title="Limitation of Liability" dark={dark}>
        <p>
          To the maximum extent permitted by applicable law, in no event shall CrestFlow, its operators, or affiliates be
          liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits,
          data, goodwill, or business interruption, arising out of or related to your use of or inability to use the Service.
        </p>
      </LegalSection>

      <LegalSection index="08" title="Governing Law and Jurisdiction (India)" dark={dark}>
        <p>
          These Terms shall be governed by and construed in accordance with the laws of India. Any legal dispute, claim,
          or proceeding arising out of or related to these Terms shall be instituted exclusively in the competent courts
          located in <strong className={t.strong}>Gandhinagar, Gujarat</strong>, India.
        </p>
      </LegalSection>

      <LegalSection index="09" title="Contact & Grievance Redressal" dark={dark}>
        <p>If you have any questions about these Terms of Service or require support, please reach out below:</p>
        <LegalGrievanceCard dark={dark} onNavigate={onNavigate} />
      </LegalSection>
    </LegalDocumentShell>
  );
}
