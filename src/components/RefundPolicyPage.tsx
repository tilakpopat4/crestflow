/* Draft: review with a qualified legal professional before publishing. */

import React from 'react';
import { TRIAL_PROMISE_COPY } from '../shared/pricing';
import {
  getLegalTheme,
  LegalDocumentShell,
  LegalGrievanceCard,
  LegalLink,
  LegalSection,
  type LegalSupportingRoute,
} from './legal/MonochromeLegalPrimitives';

interface RefundPolicyPageProps {
  onNavigate?: (route: LegalSupportingRoute) => void;
  dark?: boolean;
  embedded?: boolean;
}

/**
 * Monochrome editorial Cancellation & Refund Policy page for both light and reversed dark themes.
 */
export default function RefundPolicyPage({
  onNavigate,
  dark = false,
  embedded = false,
}: RefundPolicyPageProps) {
  const t = getLegalTheme(dark);

  return (
    <LegalDocumentShell
      eyebrow="Billing · Cancellation & Refund"
      title="Cancellation & Refund Policy"
      subtitle="Last updated: November 2026 · Review Status: Pending Legal Verification"
      highlights={[
        { label: 'Free Trial', value: '7 Days · ₹0 · No Card' },
        { label: 'Refund Window', value: '7 Calendar Days (Initial)' },
        { label: 'Processing', value: '5–7 Business Days' },
      ]}
      dark={dark}
      embedded={embedded}
    >
      <LegalSection index="01" title="Overview" dark={dark} first>
        <p>
          This Cancellation &amp; Refund Policy applies to all subscriptions and digital services offered on{' '}
          <strong className={t.strong}>CrestFlow</strong>, operated by{' '}
          <strong className={t.strong}>Tilak Popat Films</strong> (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;).
        </p>
      </LegalSection>

      <LegalSection index="02" title="Trial & Paid Plans" dark={dark}>
        <p>New accounts can activate a single-use free trial or choose any Pro pass:</p>
        <ul className="list-disc pl-5 space-y-1.5 tabular-figures">
          <li><strong className={t.strong}>7-Day Free Trial:</strong> &#8377;0 ({TRIAL_PROMISE_COPY})</li>
          <li><strong className={t.strong}>Pro Monthly:</strong> &#8377;79 for month 1 (standard &#8377;109/month, 28% off 1st month)</li>
          <li><strong className={t.strong}>Pro Quarterly:</strong> &#8377;299 per 3 months (standard &#8377;327, 9% off)</li>
          <li><strong className={t.strong}>Pro Yearly:</strong> &#8377;1,109 per year (standard &#8377;1,308, 15% off &middot; Save &#8377;199 — biggest total discount)</li>
        </ul>
      </LegalSection>

      <LegalSection index="03" title="Cancellation Terms" dark={dark}>
        <p>You may cancel auto-renewal anytime from Settings or Billing:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Cancellation stops future automatic renewals immediately.</li>
          <li>You keep full Pro access until the end of your current paid period.</li>
          <li>After expiry, your workspace data remains readable and exportable (JSON &amp; CSV) anytime.</li>
        </ul>
      </LegalSection>

      <LegalSection index="04" title="Refund Conditions" dark={dark}>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className={t.strong}>7-Day Refund Window:</strong> You may request a refund within{' '}
            <strong className={t.strong}>7 calendar days</strong> of your initial paid subscription charge.
          </li>
          <li>
            <strong className={t.strong}>Duplicate Charges:</strong> Verified duplicate transactions caused by network
            retries are refunded in full.
          </li>
          <li>
            <strong className={t.strong}>Renewal Notice:</strong> Renewal charges are non-refundable once the renewal
            cycle starts; cancel prior to the renewal date to prevent the next charge.
          </li>
          <li>
            <strong className={t.strong}>Processing Timeline:</strong> Approved refunds are returned via Razorpay to the
            original payment method within 5&ndash;7 business days.
          </li>
        </ul>
      </LegalSection>

      <LegalSection index="05" title="Contact & Billing Support" dark={dark}>
        <p>
          To request a refund or ask billing questions, email{' '}
          <a href="mailto:support.crestflow@gmail.com" className={`underline font-medium ${t.link}`}>
            support.crestflow@gmail.com
          </a>{' '}
          or visit our{' '}
          <LegalLink href="/contact" route="contact" onNavigate={onNavigate} dark={dark}>
            Contact Page
          </LegalLink>
          .
        </p>
        <LegalGrievanceCard dark={dark} onNavigate={onNavigate} />
      </LegalSection>
    </LegalDocumentShell>
  );
}
