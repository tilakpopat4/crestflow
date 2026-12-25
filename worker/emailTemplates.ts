/**
 * CrestFlow Server-Side Email Template Registry
 * Strict schemas, zero emojis, 100% inline-styled monochrome studio layout.
 */

import {
  EMAIL_STYLES,
  escapeHtml,
  renderEmailButton,
  renderEmailDetailCard,
  wrapEmailHtml,
} from './emailWrapper';
import { SERVER_PLAN_CATALOG } from '../src/shared/pricing';

export { escapeHtml, wrapEmailHtml };

export interface EmailTemplateRenderResult {
  subject: string;
  html: string;
  text: string;
}

export type SupportedEventType =
  | 'contact_submission'
  | 'contact_auto_reply'
  | 'welcome_freelancer'
  | 'payment_charged'
  | 'work_milestone'
  | 'payment_due_today'
  | 'new_client_request'
  | 'scheduled_reminder'
  | 'promotional_campaign'
  | 'trial_ending_soon';

const DEFAULT_BASE_URL = 'https://crestflow.space';

/**
 * 1. Contact Form Submission (Sent to CrestFlow Support)
 */
export function renderContactSubmissionTemplate(data: {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): EmailTemplateRenderResult {
  const name = escapeHtml(data.senderName);
  const email = escapeHtml(data.senderEmail);
  const subj = escapeHtml(data.subject);
  const msg = escapeHtml(data.message).replace(/\n/g, '<br>');

  const emailSubject = `Contact Inquiry: ${data.subject}`;
  const text = `Contact Inquiry from ${data.senderName} (${data.senderEmail})\n\nSubject: ${data.subject}\n\nMessage:\n${data.message}\n\n— CrestFlow System`;
  const html = wrapEmailHtml(
    emailSubject,
    `<h1 style="${EMAIL_STYLES.h1}">New Contact Form Submission</h1>
     <p style="${EMAIL_STYLES.p}">A new message has been submitted through the CrestFlow contact form.</p>
     ${renderEmailDetailCard([
       { label: 'Sender Name', valueHtml: name },
       { label: 'Email Address', valueHtml: `<a href="mailto:${email}" style="${EMAIL_STYLES.link}">${email}</a>` },
       { label: 'Subject', valueHtml: subj },
     ])}
     <div style="${EMAIL_STYLES.mutedLabel}">Message</div>
     <div style="${EMAIL_STYLES.noteBox}white-space:pre-wrap;">${msg}</div>`,
    { headerBadge: 'Support Inquiry', headerBadgeTone: 'neutral' },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 2. Contact Form Auto-Reply (Guaranteed 48h Response SLA)
 */
export function renderContactAutoReplyTemplate(data: {
  senderName: string;
  subject: string;
  originalMessage?: string;
}): EmailTemplateRenderResult {
  const name = escapeHtml(data.senderName);
  const subj = escapeHtml(data.subject);
  const msg = data.originalMessage ? escapeHtml(data.originalMessage).replace(/\n/g, '<br>') : '';

  const emailSubject = `We received your message — Our team will contact you within 48 hours | CrestFlow`;
  const text = `Hi ${data.senderName},\n\nThank you for getting in touch with CrestFlow.\n\nWe have received your message regarding "${data.subject}". Our team will contact you within 48 hours.\n\n${data.originalMessage ? `Your inquiry:\n${data.originalMessage}\n\n` : ''}If you have any follow-up details, please reply directly to this email at support.crestflow@gmail.com.\n\nBest regards,\n— The CrestFlow Support Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `<h1 style="${EMAIL_STYLES.h1}">We Received Your Message</h1>
     <p style="${EMAIL_STYLES.p}">Hi ${name}, thank you for reaching out to CrestFlow regarding <strong style="color:#111111;">${subj}</strong>.</p>
     <div style="${EMAIL_STYLES.noteBox}">
       <div style="font-size:14px;font-weight:600;color:#111111;margin:0 0 4px 0;">Our team will reply within 48 hours</div>
       <div style="font-size:13px;color:#616161;">A member of our support team is reviewing your message and will follow up shortly.</div>
     </div>
     ${
       msg
         ? `<div style="${EMAIL_STYLES.mutedLabel}">Summary of your message</div>
            <div style="${EMAIL_STYLES.noteBox}background-color:#FFFFFF;border:1px solid #ECECEF;white-space:pre-wrap;">${msg}</div>`
         : ''
     }
     <p style="${EMAIL_STYLES.p}margin-bottom:0;">Need to add anything in the meantime? Reply directly to <a href="mailto:support.crestflow@gmail.com" style="${EMAIL_STYLES.link}">support.crestflow@gmail.com</a>.</p>`,
    { headerBadge: 'Received', headerBadgeTone: 'neutral' },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 3. Welcome Freelancer Onboarding ("Congrats You've Started Your Journey")
 */
export function renderWelcomeFreelancerTemplate(data: {
  name?: string;
  workspaceUrl?: string;
}): EmailTemplateRenderResult {
  const greeting = data.name ? `Hi ${escapeHtml(data.name)},` : 'Hello,';
  const rawUrl = data.workspaceUrl || `${DEFAULT_BASE_URL}/profile`;

  const emailSubject = "Congrats You've Started Your Journey | CrestFlow";
  const text = `${data.name ? `Hi ${data.name},` : 'Hello,'}\n\nCongrats! You've started your journey with CrestFlow — your independent client manager and invoicing workspace.\n\nHere are 3 quick steps to get fully set up:\n1. Configure your UPI ID in Profile Settings for zero-touch invoice QR generation.\n2. Share your public client intake link with prospective clients.\n3. Log your first active deliverable or client contract.\n\nOpen Workspace: ${rawUrl}\n\nIf you have any questions, our support team is available at support.crestflow@gmail.com.\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `<h1 style="${EMAIL_STYLES.h1}">Congrats You've Started Your Journey</h1>
     <p style="${EMAIL_STYLES.p}">${greeting} CrestFlow keeps your deliverables, client relationships, and direct UPI invoicing organized in one calm workspace.</p>
     ${renderEmailDetailCard([
       { label: 'Step 1', valueHtml: 'Configure your UPI ID in Profile Settings' },
       { label: 'Step 2', valueHtml: 'Share your public intake or portfolio link' },
       { label: 'Step 3', valueHtml: 'Log your first deliverable or client' },
     ])}
     ${renderEmailButton(rawUrl, 'Open Your Workspace')}`,
    { headerBadge: 'Welcome', headerBadgeTone: 'neutral' },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 4. Monthly Payment Cycle Receipt
 */
export function renderPaymentChargedTemplate(data: {
  name?: string;
  planName: string;
  amountFormatted: string;
  periodStart: string;
  periodEnd: string;
  nextBillingDate?: string;
  invoiceId?: string;
}): EmailTemplateRenderResult {
  const greeting = data.name ? `Hi ${escapeHtml(data.name)},` : 'Hello,';
  const plan = escapeHtml(data.planName);
  const amount = escapeHtml(data.amountFormatted);
  const pStart = escapeHtml(data.periodStart);
  const pEnd = escapeHtml(data.periodEnd);
  const nextDate = escapeHtml(data.nextBillingDate || data.periodEnd);
  const inv = escapeHtml(data.invoiceId || 'N/A');

  const emailSubject = `Payment Confirmation: CrestFlow ${data.planName}`;
  const text = `${data.name ? `Hi ${data.name},` : 'Hello,'}\n\nYour payment of ${data.amountFormatted} for CrestFlow ${data.planName} has been processed successfully.\n\nBilling Summary:\n- Plan: CrestFlow ${data.planName}\n- Amount: ${data.amountFormatted}\n- Period: ${data.periodStart} to ${data.periodEnd}\n- Next Renewal Date: ${data.nextBillingDate || data.periodEnd}\n- Reference ID: ${data.invoiceId || 'N/A'}\n\nYour access remains active uninterrupted.\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:20px;">
       <tr>
         <td>
           <div style="${EMAIL_STYLES.mutedLabel}">Amount Paid</div>
           <div style="font-size:30px;font-weight:700;letter-spacing:-0.03em;color:#111111;font-variant-numeric:tabular-nums;">${amount}</div>
         </td>
         <td align="right" valign="bottom" style="font-size:12px;color:#616161;font-variant-numeric:tabular-nums;">
           <div>CrestFlow ${plan}</div>
         </td>
       </tr>
     </table>
     <h1 style="${EMAIL_STYLES.h1}">Payment Confirmed</h1>
     <p style="${EMAIL_STYLES.p}">${greeting} Thank you for your payment. Your subscription is active and uninterrupted.</p>
     ${renderEmailDetailCard([
       { label: 'Plan', valueHtml: `CrestFlow ${plan}` },
       { label: 'Amount Paid', valueHtml: amount },
       { label: 'Coverage Period', valueHtml: `${pStart} &ndash; ${pEnd}` },
       { label: 'Next Billing Date', valueHtml: nextDate },
       { label: 'Reference ID', valueHtml: inv },
     ])}
     ${renderEmailButton(`${DEFAULT_BASE_URL}/profile`, 'View Subscription')}`,
    {
      headerRef: data.invoiceId ? `#${data.invoiceId}` : undefined,
      headerBadge: 'Paid',
      headerBadgeTone: 'neutral',
    },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 5. Work Days Milestone Celebration
 */
export function renderWorkMilestoneTemplate(data: {
  name?: string;
  milestoneTitle: string;
  daysWorked: number;
  durationFormatted: string;
}): EmailTemplateRenderResult {
  const greeting = data.name ? `Hi ${escapeHtml(data.name)},` : 'Hello,';
  const title = escapeHtml(data.milestoneTitle);
  const days = data.daysWorked;
  const duration = escapeHtml(data.durationFormatted);

  const emailSubject = `Milestone Reached: ${data.milestoneTitle} | CrestFlow`;
  const text = `${data.name ? `Hi ${data.name},` : 'Hello,'}\n\nCongratulations on reaching a major career milestone: ${data.milestoneTitle} (${data.daysWorked} days worked, ${data.durationFormatted}).\n\nYour dedication and consistent client delivery continue to build a lasting independent business.\n\nKeep building,\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `<h1 style="${EMAIL_STYLES.h1}">Milestone Reached</h1>
     <p style="${EMAIL_STYLES.p}">${greeting} Congratulations on reaching a new milestone in your freelancing journey.</p>
     <div style="${EMAIL_STYLES.noteBox}text-align:center;padding:24px 20px;">
       <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#111111;margin-bottom:6px;">${title}</div>
       <div style="font-size:13px;color:#616161;font-variant-numeric:tabular-nums;">${days} active days of freelancing &middot; ${duration}</div>
     </div>
     <p style="${EMAIL_STYLES.p}">Every logged deliverable, invoice, and completed project reflects your consistency as an independent professional.</p>
     ${renderEmailButton(`${DEFAULT_BASE_URL}/dashboard`, 'View Dashboard')}`,
    { headerBadge: 'Milestone', headerBadgeTone: 'neutral' },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 6. Client Payment Due Today Notifier
 */
export function renderPaymentDueTodayTemplate(data: {
  freelancerName?: string;
  clientName: string;
  amountDueFormatted: string;
  paymentBasis?: string;
  dueDateFormatted: string;
  invoiceId?: string;
  workspaceUrl?: string;
}): EmailTemplateRenderResult {
  const greeting = data.freelancerName ? `Hi ${escapeHtml(data.freelancerName)},` : 'Hello,';
  const client = escapeHtml(data.clientName);
  const amount = escapeHtml(data.amountDueFormatted);
  const basis = escapeHtml(data.paymentBasis || 'Monthly Fixed Amount');
  const dueDate = escapeHtml(data.dueDateFormatted);
  const inv = data.invoiceId ? escapeHtml(data.invoiceId) : 'Scheduled Cycle';
  const rawUrl = data.workspaceUrl || `${DEFAULT_BASE_URL}/invoices`;

  const emailSubject = `Payment Due Today: ${data.clientName} (${data.amountDueFormatted})`;
  const text = `${data.freelancerName ? `Hi ${data.freelancerName},` : 'Hello,'}\n\nThis is an automated notification that your client ${data.clientName} has a payment due today (${data.dueDateFormatted}).\n\nPayment Details:\n- Client: ${data.clientName}\n- Amount Due: ${data.amountDueFormatted}\n- Billing Basis: ${data.paymentBasis || 'Monthly Fixed Amount'}\n- Due Date: ${data.dueDateFormatted}\n- Reference: ${data.invoiceId || 'Scheduled Cycle'}\n\nYou can review this invoice or send a friendly reminder directly from your CrestFlow workspace: ${rawUrl}\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:20px;">
       <tr>
         <td>
           <div style="${EMAIL_STYLES.mutedLabel}">Amount Due</div>
           <div style="font-size:30px;font-weight:700;letter-spacing:-0.03em;color:#111111;font-variant-numeric:tabular-nums;">${amount}</div>
         </td>
         <td align="right" valign="bottom" style="font-size:12px;color:#616161;line-height:1.5;font-variant-numeric:tabular-nums;">
           <div>${inv}</div>
           <div style="color:#E1002D;font-weight:600;">Due ${dueDate}</div>
         </td>
       </tr>
     </table>
     <h1 style="${EMAIL_STYLES.h1}">Payment Due Today</h1>
     <p style="${EMAIL_STYLES.p}">${greeting} Your client <strong style="color:#111111;">${client}</strong> has a payment due today. Review the details or send a reminder from your workspace.</p>
     ${renderEmailDetailCard([
       { label: 'Client', valueHtml: client },
       { label: 'Billing Basis', valueHtml: basis },
       { label: 'Due Date', valueHtml: dueDate },
       { label: 'Reference', valueHtml: inv },
       { label: 'Total Due', valueHtml: amount },
     ])}
     ${renderEmailButton(rawUrl, 'View Invoice in CrestFlow')}`,
    {
      headerRef: data.invoiceId ? `#${data.invoiceId}` : undefined,
      headerBadge: 'Due Today',
      headerBadgeTone: 'critical',
    },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 7. New Client Onboarding Request
 */
export function renderNewClientRequestTemplate(data: {
  freelancerName?: string;
  clientName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  instagram?: string;
  proposedRate?: number;
  projectDetails: string;
  reviewUrl?: string;
}): EmailTemplateRenderResult {
  const greeting = data.freelancerName ? `Hi ${escapeHtml(data.freelancerName)},` : 'Hello,';
  const cName = escapeHtml(data.clientName);
  const contact = escapeHtml(data.contactName);
  const email = escapeHtml(data.contactEmail);
  const phone = escapeHtml(data.contactPhone);
  const ig = data.instagram ? escapeHtml(data.instagram) : 'N/A';
  const rate = data.proposedRate ? `&#8377;${data.proposedRate}` : 'Not specified';
  const details = escapeHtml(data.projectDetails).replace(/\n/g, '<br>');
  const rawReviewUrl = data.reviewUrl || `${DEFAULT_BASE_URL}/clients`;

  const emailSubject = `New Client Request: ${data.clientName}`;
  const text = `${data.freelancerName ? `Hi ${data.freelancerName},` : 'Hello,'}\n\nA prospective client just submitted an onboarding request through your CrestFlow portfolio link.\n\nClient Details:\n- Client: ${data.clientName}\n- Contact: ${data.contactName} (${data.contactPhone}, ${data.contactEmail})\n- Instagram: ${data.instagram || 'N/A'}\n- Proposed Rate: ${data.proposedRate ? `₹${data.proposedRate}` : 'Not specified'}\n\nProject Scope:\n${data.projectDetails}\n\nReview Request: ${rawReviewUrl}\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `<h1 style="${EMAIL_STYLES.h1}">New Client Request Received</h1>
     <p style="${EMAIL_STYLES.p}">${greeting} A prospective client submitted an inquiry through your CrestFlow link.</p>
     ${renderEmailDetailCard([
       { label: 'Client / Brand', valueHtml: cName },
       { label: 'Contact Person', valueHtml: contact },
       { label: 'Phone', valueHtml: phone },
       { label: 'Email', valueHtml: `<a href="mailto:${email}" style="${EMAIL_STYLES.link}">${email}</a>` },
       { label: 'Instagram', valueHtml: ig },
       { label: 'Proposed Rate', valueHtml: rate },
     ])}
     <div style="${EMAIL_STYLES.mutedLabel}">Project Scope &amp; Details</div>
     <div style="${EMAIL_STYLES.noteBox}white-space:pre-wrap;">${details}</div>
     ${renderEmailButton(rawReviewUrl, 'Review in CrestFlow')}`,
    { headerBadge: 'New Inquiry', headerBadgeTone: 'neutral' },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 8. Scheduled Reminder / Administrative Notice
 */
export function renderScheduledReminderTemplate(data: {
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}): EmailTemplateRenderResult {
  const title = escapeHtml(data.title);
  const msg = escapeHtml(data.message).replace(/\n/g, '<br>');

  const emailSubject = data.title;
  const text = `${data.title}\n\n${data.message}\n\n${data.actionUrl ? `Link: ${data.actionUrl}\n\n` : ''}— The CrestFlow Team`;

  const buttonHtml = data.actionUrl
    ? renderEmailButton(data.actionUrl, data.actionLabel || 'View in CrestFlow')
    : '';
  const html = wrapEmailHtml(
    emailSubject,
    `<h1 style="${EMAIL_STYLES.h1}">${title}</h1>
     <p style="${EMAIL_STYLES.p}white-space:pre-wrap;">${msg}</p>
     ${buttonHtml}`,
    { headerBadge: 'Reminder', headerBadgeTone: 'neutral' },
  );

  return { subject: emailSubject, html, text };
}

/**
 * 9. Promotional Campaign & Bulk Announcements
 */
export function renderPromotionalCampaignTemplate(data: {
  name?: string;
  subject: string;
  headline: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
  bannerText?: string;
  footerNote?: string;
}): EmailTemplateRenderResult {
  const name = data.name ? escapeHtml(data.name) : 'Creator';
  const headline = escapeHtml(data.headline);
  const msg = escapeHtml(data.message).replace(/\n/g, '<br>');
  const banner = data.bannerText
    ? `<div style="display:inline-block;padding:4px 10px;background-color:#ECECEF;color:#212121;font-size:11px;font-weight:600;border-radius:9999px;margin-bottom:12px;letter-spacing:0.06em;text-transform:uppercase;">${escapeHtml(data.bannerText)}</div>`
    : '';
  const buttonHtml =
    data.actionUrl && data.actionLabel
      ? renderEmailButton(data.actionUrl, data.actionLabel)
      : '';
  const footerNote = data.footerNote
    ? `<p style="font-size:12px;color:#8E8E93;margin:0 0 18px 0;">${escapeHtml(data.footerNote)}</p>`
    : '';

  const emailSubject = data.subject;
  const text = `${data.bannerText ? `[${data.bannerText}]\n\n` : ''}${data.headline}\n\nHi ${name},\n\n${data.message}\n\n${data.actionUrl ? `${data.actionLabel || 'Visit'}: ${data.actionUrl}\n\n` : ''}— The CrestFlow Team`;

  const html = wrapEmailHtml(
    emailSubject,
    `${banner}
     <h1 style="${EMAIL_STYLES.h1}">${headline}</h1>
     <p style="${EMAIL_STYLES.p}">Hi ${name},</p>
     <div style="font-size:14px;line-height:1.6;color:#212121;margin:0 0 22px 0;">
       ${msg}
     </div>
     ${buttonHtml}
     ${footerNote}`,
    data.bannerText ? { headerBadge: data.bannerText, headerBadgeTone: 'neutral' } : undefined,
  );

  return { subject: emailSubject, html, text };
}

/**
 * 10. 1-Day-Before-Trial-Ends Automated Reminder (No card / no automatic charge)
 */
export function renderTrialEndingSoonTemplate(data: {
  name?: string;
  validUntilFormatted?: string;
  pricingUrl?: string;
}): EmailTemplateRenderResult {
  const safeName = data.name ? escapeHtml(data.name) : '';
  const greetingHtml = safeName ? `Hi ${safeName},` : 'Hello,';
  const greetingText = data.name ? `Hi ${data.name},` : 'Hello,';
  const pricingUrl = data.pricingUrl || `${DEFAULT_BASE_URL}/pricing`;
  const endDateSentence = data.validUntilFormatted
    ? ` (ends ${data.validUntilFormatted})`
    : '';
  const safeEndDateHtml = data.validUntilFormatted
    ? ` (ends <strong style="color:#111111;">${escapeHtml(data.validUntilFormatted)}</strong>)`
    : '';

  const mPrice = SERVER_PLAN_CATALOG.monthly.priceInr;
  const qPrice = SERVER_PLAN_CATALOG.quarterly.priceInr;
  const yPrice = SERVER_PLAN_CATALOG.yearly.priceInr.toLocaleString('en-IN');
  const subject = '1 day left on your CrestFlow trial';
  const text = `${greetingText}\n\nYou have 1 day remaining on your 7-day free trial${endDateSentence}.\n\nReminder: 7-day free trial, no card needed, no automatic charge. Your clients, deliverables, and invoices stay safe when the trial ends.\n\nTo keep creating invoices and managing client portals without interruption, pick Monthly (₹${mPrice} 1st month, ₹109/mo regular), Quarterly (₹${qPrice}), or Yearly (₹${yPrice}) at ${pricingUrl}\n\n— The CrestFlow Team`;
  const html = wrapEmailHtml(
    subject,
    `<h1 style="${EMAIL_STYLES.h1}">1 day left on your CrestFlow trial</h1>
     <p style="${EMAIL_STYLES.p}">${greetingHtml} You have <strong style="color:#111111;">1 day remaining</strong> on your 7-day free trial${safeEndDateHtml}.</p>
     <div style="${EMAIL_STYLES.noteBox}">No card is stored and there is no automatic charge. All of your existing clients, deliverables, and invoices stay safe when the trial ends.</div>
     ${renderEmailDetailCard([
       { label: 'Monthly', valueHtml: `&#8377;${mPrice} 1st mo (&#8377;109/mo regular)` },
       { label: 'Quarterly', valueHtml: `&#8377;${qPrice} / 3 months` },
       { label: 'Yearly', valueHtml: `&#8377;${yPrice} / year` },
     ])}
     ${renderEmailButton(pricingUrl, 'View Pro Plans')}`,
    { headerBadge: '1 Day Left', headerBadgeTone: 'neutral' },
  );

  return { subject, html, text };
}

/**
 * Master dispatcher that renders any supported event type with schema validation.
 */
export function renderEmailTemplate(eventType: SupportedEventType, data: any): EmailTemplateRenderResult {
  switch (eventType) {
    case 'contact_submission':
      return renderContactSubmissionTemplate(data);
    case 'contact_auto_reply':
      return renderContactAutoReplyTemplate(data);
    case 'welcome_freelancer':
      return renderWelcomeFreelancerTemplate(data);
    case 'payment_charged':
      return renderPaymentChargedTemplate(data);
    case 'work_milestone':
      return renderWorkMilestoneTemplate(data);
    case 'payment_due_today':
      return renderPaymentDueTodayTemplate(data);
    case 'new_client_request':
      return renderNewClientRequestTemplate(data);
    case 'scheduled_reminder':
      return renderScheduledReminderTemplate(data);
    case 'promotional_campaign':
      return renderPromotionalCampaignTemplate(data);
    case 'trial_ending_soon':
      return renderTrialEndingSoonTemplate(data);
    default:
      throw new Error(`Unsupported email event type: ${eventType}`);
  }
}
