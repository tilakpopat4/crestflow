import { Env } from './types';
import { parseServiceAccount } from './firestore';
import { sendGmailDirect } from './gmail';
import { getAuthoritativeGmailConfig } from './routes/adminGmailRoutes';

export interface EmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
  replyTo?: string;
}

/**
 * Sends a transactional email using Direct Gmail API (support.crestflow@gmail.com),
 * falling back gracefully to secondary dispatchers if direct Gmail is not yet configured.
 */
export async function sendResendEmail(
  env: Env,
  params: EmailParams
): Promise<{ success: boolean; id?: string; error?: string; statusCode?: number }> {
  let primaryError: string | undefined;

  // 1. Primary Dispatcher: Direct Google Gmail API
  try {
    let gmailConfig: any = {
      clientId: env.GMAIL_CLIENT_ID,
      clientSecret: env.GMAIL_CLIENT_SECRET,
      refreshToken: env.GMAIL_REFRESH_TOKEN,
      senderEmail: env.GMAIL_USER_EMAIL || 'support.crestflow@gmail.com',
    };

    if (env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
        gmailConfig = await getAuthoritativeGmailConfig(creds, env);
      } catch {}
    }

    if (gmailConfig.clientId && gmailConfig.clientSecret && gmailConfig.refreshToken) {
      const gmailResult = await sendGmailDirect(gmailConfig, {
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
        replyTo: params.replyTo || 'support.crestflow@gmail.com',
        senderName: 'CrestFlow',
      });

      if (gmailResult.success) {
        return gmailResult;
      }
      primaryError = gmailResult.error;
      console.warn('[Direct Gmail API] Dispatched with fallback due to:', gmailResult.error);
    }
  } catch (gmailErr: any) {
    primaryError = gmailErr.message;
    console.warn('[Direct Gmail API] Exception:', gmailErr.message);
  }

  // 2. Secondary Dispatcher: EmailJS API (Direct Google OAuth via support.crestflow@gmail.com)
  const emailJsServiceId = env.EMAILJS_SERVICE_ID || 'service_u6nm96l';
  const emailJsTemplateId = env.EMAILJS_TEMPLATE_ID || 'template_g3ojhpa';
  const emailJsPublicKey = env.EMAILJS_PUBLIC_KEY || 'MY75lMNsMx8rYRLa4';
  const emailJsPrivateKey = env.EMAILJS_PRIVATE_KEY || 'Ts55PbuNCO6ND4LDZNEfI';

  if (!emailJsServiceId || !emailJsTemplateId || !emailJsPublicKey) {
    return { success: false, error: 'Email service credentials not configured', statusCode: 500 };
  }

  try {
    const payload = {
      service_id: emailJsServiceId,
      template_id: emailJsTemplateId,
      user_id: emailJsPublicKey,
      accessToken: emailJsPrivateKey,
      template_params: {
        to_email: params.to,
        email: params.to,
        to: params.to,
        recipient: params.to,
        user_email: params.to,
        recipient_email: params.to,
        client_email: params.to,
        to_name: params.to.split('@')[0],
        name: 'CrestFlow',
        from_name: 'CrestFlow Support',
        subject: params.subject,
        title: params.subject,
        time: new Date().toLocaleString('en-IN'),
        message: params.text || params.html.replace(/<[^>]+>/g, ''),
        message_html: params.html,
        message_text: params.text,
        reply_to: params.replyTo || 'support.crestflow@gmail.com',
      },
    };

    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'origin': env.BASE_URL || 'https://crestflow.app',
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      return { success: true, id: `emailjs_${Date.now()}`, statusCode: 200 };
    }

    const errorText = await res.text();
    console.warn(`[EmailJS Error] ${res.status}: ${errorText}`);
    return {
      success: false,
      error: primaryError ? `Gmail: ${primaryError}; Fallback: ${errorText}` : `EmailJS_${res.status}: ${errorText}`,
      statusCode: res.status,
    };
  } catch (err: any) {
    console.warn('[EmailJS Network Error]', err);
    return {
      success: false,
      error: primaryError ? `Gmail: ${primaryError}; Fallback: ${err.message}` : err.message,
      statusCode: 599,
    };
  }
}

/**
 * Common HTML wrapper adhering to CrestFlow's flat, restrained design system.
 */
function wrapEmailHtml(title: string, contentHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; color: #0F172A; margin: 0; padding: 24px; line-height: 1.5; }
    .card { max-width: 560px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; padding: 32px; }
    .brand { font-size: 18px; font-weight: 700; color: #0F172A; margin-bottom: 24px; letter-spacing: -0.02em; }
    h1 { font-size: 20px; font-weight: 600; color: #0F172A; margin-top: 0; margin-bottom: 16px; }
    p { font-size: 14px; color: #475569; margin: 0 0 16px 0; }
    .btn { display: inline-block; background-color: #4F46E5; color: #FFFFFF !important; font-size: 14px; font-weight: 500; text-decoration: none; padding: 10px 18px; border-radius: 6px; margin: 8px 0 20px 0; }
    .footer { font-size: 12px; color: #94A3B8; margin-top: 32px; border-top: 1px solid #F1F5F9; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">CrestFlow</div>
    ${contentHtml}
    <div class="footer">
      This is an automated operational notification from CrestFlow. Need help? Contact our team at <a href="mailto:support.crestflow@gmail.com" style="color: #64748B;">support.crestflow@gmail.com</a>.
    </div>
  </div>
</body>
</html>`;
}

/**
 * 1. 1-Day-Before-Trial-Ends Notification (No card / no automatic charge)
 */
export async function sendTrialEndingSoonEmail(
  env: Env,
  toEmail: string,
  name?: string,
  validUntilFormatted?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.space';
  const safeName = (name || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c] || c));
  const greetingText = name ? `Hi ${name},` : 'Hello,';
  const greetingHtml = safeName ? `Hi ${safeName},` : 'Hello,';
  const endText = validUntilFormatted ? ` (ends ${validUntilFormatted})` : '';
  const subject = '1 day left on your CrestFlow trial';
  const text = `${greetingText}\n\nYou have 1 day remaining on your 7-day free trial${endText}.\n\nReminder: 7-day free trial, no card needed, no automatic charge. Your clients, deliverables, and invoices stay safe when the trial ends.\n\nTo keep creating invoices and managing client portals after day 7, pick Monthly (₹79 1st month, ₹109/mo regular), Quarterly (₹299), or Yearly (₹1,109) at ${baseUrl}/pricing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1>1 day left on your CrestFlow trial</h1>
     <p>${greetingHtml}</p>
     <p>You have <strong>1 day remaining</strong> on your 7-day free trial${endText}.</p>
     <p>7-day free trial, no card needed, no automatic charge. All of your existing clients, deliverables, and invoices stay safe when the trial ends.</p>
     <p>Choose Monthly (&#8377;79 1st month, &#8377;109/mo regular), Quarterly (&#8377;299), or Yearly (&#8377;1,109) anytime to continue without interruption:</p>
     <p><a href="${baseUrl}/pricing" class="btn">View Pro Plans</a></p>`
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}

/**
 * 2. Paid Plan Upcoming Renewal Notification (Auto-renewing subscribers only)
 */
export async function sendCharge24hEmail(
  env: Env,
  toEmail: string,
  name?: string,
  planName = 'Pro'
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.space';
  const greeting = name ? `Hi ${name},` : 'Hello,';
  const subject = 'Reminder: Your CrestFlow renewal is scheduled tomorrow';
  const text = `${greeting}\n\nYour ${planName} subscription is scheduled to renew in 24 hours so your workspace access continues uninterrupted.\n\nReview or cancel auto-renewal anytime at: ${baseUrl}/billing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1>Your renewal is scheduled tomorrow</h1>
     <p>${greeting}</p>
     <p>Your <strong>${planName}</strong> plan is scheduled to renew in 24 hours so your invoicing and client portals remain active.</p>
     <p>You can review or cancel auto-renewal anytime in Billing:</p>
     <p><a href="${baseUrl}/billing" class="btn">Manage Billing</a></p>`
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}

/**
 * 3. Charge Failed Notification (Grace Period Active)
 */
export async function sendChargeFailedEmail(
  env: Env,
  toEmail: string,
  name?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.app';
  const greeting = name ? `Hi ${name},` : 'Hello,';
  const subject = 'Payment failed for your CrestFlow subscription';
  const text = `${greeting}\n\nWe were unable to process the recurring payment for your CrestFlow subscription.\n\nA 3-day grace period has been applied to your account. Your write access (creating invoices, updating client delivery dates) remains active for the next 3 days while payment is retried.\n\nPlease update your payment details promptly to avoid your account switching to read-only mode.\n\nUpdate Payment Method: ${baseUrl}/billing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1>Payment attempt failed</h1>
     <p>${greeting}</p>
     <p>We were unable to process the recurring payment for your CrestFlow subscription.</p>
     <p>A <strong>3-day grace period</strong> has been applied to your account. Your workspace remains fully active while payment is retried.</p>
     <p>Please review and update your payment method to avoid your account switching to read-only mode:</p>
     <p><a href="${baseUrl}/billing" class="btn">Update Payment Method</a></p>`
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}

/**
 * 4. Subscription Expired Notification (Read-Only Mode)
 */
export async function sendExpiredEmail(
  env: Env,
  toEmail: string,
  name?: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const baseUrl = env.BASE_URL || 'https://crestflow.app';
  const greeting = name ? `Hi ${name},` : 'Hello,';
  const subject = 'Your CrestFlow subscription has expired';
  const text = `${greeting}\n\nYour CrestFlow subscription access period has expired, and your account has transitioned into read-only mode.\n\nYou can still log in, review past work, and download or export all existing client and invoice records anytime.\n\nTo restore write access and resume creating new invoices or managing active projects, you can renew your subscription at: ${baseUrl}/billing\n\n— The CrestFlow Team`;

  const html = wrapEmailHtml(
    subject,
    `<h1>Your subscription has expired</h1>
     <p>${greeting}</p>
     <p>Your CrestFlow subscription access period has expired. Your workspace has been placed in <strong>read-only mode</strong>.</p>
     <p>You can still log in, review your dashboard, and download or export all existing client records and invoices at any time.</p>
     <p>To restore write access and resume creating invoices, reactivate your subscription below:</p>
     <p><a href="${baseUrl}/billing" class="btn">Reactivate Subscription</a></p>`
  );

  return sendResendEmail(env, { to: toEmail, subject, text, html });
}
