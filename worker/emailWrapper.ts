/**
 * CrestFlow Email HTML Wrapper and Core Template Types
 * Table-based, 100% inline-styled monochrome studio layout (Gmail / Apple Mail / Outlook safe).
 * Conforms strictly to zero emojis, restrained monochrome palette, and inline CSS.
 */

export interface EmailTemplateRenderResult {
  subject: string;
  html: string;
  text: string;
}

export interface EmailWrapOptions {
  /** Optional short reference shown muted in the dark header bar (e.g. invoice ID). */
  headerRef?: string;
  /** Optional status pill shown on the right of the dark header bar. */
  headerBadge?: string;
  /** Visual tone for headerBadge: neutral monochrome by default, critical strictly for overdue/failed payment. */
  headerBadgeTone?: 'neutral' | 'critical';
  /** Optional custom footer copy (defaults to standard CrestFlow Workspace footer). */
  footerHtml?: string;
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

/** Shared inline style snippets for email bodies (keeps Gmail/Outlook rendering consistent). */
export const EMAIL_STYLES = {
  h1: 'margin:0 0 8px 0;font-size:20px;font-weight:600;line-height:1.3;letter-spacing:-0.025em;color:#111111;',
  p: 'margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#616161;',
  mutedLabel: 'font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#8E8E93;margin-bottom:4px;',
  boxOpen:
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F5F5F7;border-radius:20px;margin:0 0 22px 0;"><tr><td style="padding:8px 20px;">',
  boxClose: '</td></tr></table>',
  tableOpen:
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;font-variant-numeric:tabular-nums;">',
  tableClose: '</table>',
  tdLabel: 'padding:11px 0;border-bottom:1px solid #ECECEF;color:#616161;vertical-align:top;width:38%;',
  tdValue: 'padding:11px 0;border-bottom:1px solid #ECECEF;color:#111111;font-weight:600;vertical-align:top;text-align:right;',
  tdLabelLast: 'padding:11px 0;color:#616161;vertical-align:top;width:38%;',
  tdValueLast: 'padding:11px 0;color:#111111;font-weight:600;vertical-align:top;text-align:right;',
  noteBox:
    'background-color:#F5F5F7;border-radius:16px;padding:16px 18px;margin:0 0 20px 0;font-size:13px;line-height:1.6;color:#212121;',
  link: 'color:#111111;text-decoration:underline;font-weight:500;',
} as const;

/**
 * Escapes HTML characters to prevent XSS and template injection.
 */
export function escapeHtml(str: unknown): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Renders a full-width inline-styled monochrome primary CTA button for email clients.
 */
export function renderEmailButton(href: string, label: string): string {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px 0;">
  <tr>
    <td align="center" style="border-radius:14px;background-color:#111111;">
      <a href="${safeHref}" style="display:block;width:100%;box-sizing:border-box;background-color:#111111;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 20px;border-radius:14px;text-align:center;">${safeLabel}</a>
    </td>
  </tr>
</table>`;
}

/**
 * Renders a rounded `#F5F5F7` key/value summary card with crisp hairline dividers.
 */
export function renderEmailDetailCard(rows: Array<{ label: string; valueHtml: string }>): string {
  const body = rows
    .map((row, idx) => {
      const isLast = idx === rows.length - 1;
      const lStyle = isLast ? EMAIL_STYLES.tdLabelLast : EMAIL_STYLES.tdLabel;
      const vStyle = isLast ? EMAIL_STYLES.tdValueLast : EMAIL_STYLES.tdValue;
      return `<tr><td style="${lStyle}">${escapeHtml(row.label)}</td><td align="right" style="${vStyle}">${row.valueHtml}</td></tr>`;
    })
    .join('');
  return `${EMAIL_STYLES.boxOpen}${EMAIL_STYLES.tableOpen}${body}${EMAIL_STYLES.tableClose}${EMAIL_STYLES.boxClose}`;
}

/**
 * Common HTML wrapper using CrestFlow's monochrome studio card design:
 * `#F1F1F1` canvas, `#0F0F0F` dark header bar, `#FFFFFF` 32px card, 100% inline CSS.
 */
export function wrapEmailHtml(
  title: string,
  contentHtml: string,
  options: EmailWrapOptions = {},
): string {
  const safeTitle = escapeHtml(title);
  const safeRef = options.headerRef ? escapeHtml(options.headerRef) : '';
  const safeBadge = options.headerBadge ? escapeHtml(options.headerBadge) : '';
  const isCritical = options.headerBadgeTone === 'critical';
  const badgeStyle = isCritical
    ? 'display:inline-block;padding:5px 12px;border-radius:9999px;background-color:#3A151D;color:#FF4D6D;font-size:12px;font-weight:600;'
    : 'display:inline-block;padding:5px 12px;border-radius:9999px;background-color:#24242C;color:#F7F7F8;font-size:12px;font-weight:600;';

  const rightHeader =
    safeRef || safeBadge
      ? `<td align="right" style="white-space:nowrap;">${
          safeRef
            ? `<span style="font-size:12px;color:#A1A1AA;margin-right:${safeBadge ? '10px' : '0'};font-variant-numeric:tabular-nums;">${safeRef}</span>`
            : ''
        }${safeBadge ? `<span style="${badgeStyle}">${safeBadge}</span>` : ''}</td>`
      : '';

  const footer =
    options.footerHtml ||
    `CrestFlow Workspace &middot; Client Management &amp; Invoicing<br>
You received this operational email because of your CrestFlow account.<br>
<a href="mailto:support.crestflow@gmail.com?subject=Unsubscribe" style="color:#616161;text-decoration:underline;">Unsubscribe</a> &middot;
<a href="mailto:support.crestflow@gmail.com" style="color:#616161;text-decoration:underline;">Contact Support</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F1F1F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111111;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F1F1F1;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#FFFFFF;border:1px solid #E3E3E3;border-radius:32px;overflow:hidden;">
          <tr>
            <td style="background-color:#0F0F0F;padding:22px 32px;border-radius:32px 32px 0 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:16px;font-weight:700;letter-spacing:-0.025em;color:#F7F7F8;">CrestFlow</td>
                  ${rightHeader}
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${contentHtml}
              <div style="padding-top:18px;border-top:1px solid #ECECEF;font-size:12px;line-height:1.65;color:#8E8E93;">
                ${footer}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
