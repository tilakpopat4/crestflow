/**
 * Gmail OAuth2 support ticket sender for the standalone Cloudflare Free Plan Worker.
 */

import type { BotWorkerEnv } from './types';

/**
 * Encodes a UTF-8 string into RFC 4648 base64url without padding.
 */
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Strips CR/LF characters to prevent email header injection in RFC-2822 headers.
 */
function sanitizeHeader(val: string): string {
  return val.replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
}

/**
 * Sends a support ticket email via Google OAuth2 refresh token and Gmail REST API.
 */
export async function sendGmailSupportTicket(
  env: BotWorkerEnv,
  args: { client_email: string; active_tab: string; issue_summary: string }
): Promise<{ ok: boolean; detail: string }> {
  const clientId = (env.GMAIL_CLIENT_ID || '').trim();
  const clientSecret = (env.GMAIL_CLIENT_SECRET || '').trim();
  const refreshToken = (env.GMAIL_REFRESH_TOKEN || '').trim();
  const developerEmail = sanitizeHeader(env.DEVELOPER_EMAIL || 'support.crestflow@gmail.com');
  const clientEmail = sanitizeHeader(args.client_email || '');

  if (!clientId || !clientSecret || !refreshToken) {
    return {
      ok: false,
      detail: 'Gmail OAuth credentials are not configured yet on the Worker.',
    };
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!tokenRes.ok) {
    return { ok: false, detail: `OAuth token refresh failed (${tokenRes.status}).` };
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return { ok: false, detail: 'No access_token returned by Google OAuth.' };
  }

  const activeTab = sanitizeHeader(args.active_tab || 'Dashboard');
  const subject = `[CrestFlow Support Ticket] ${activeTab}${clientEmail ? ` - ${clientEmail}` : ''}`;
  const bodyLines = [
    'New CrestFlow Guide Support Ticket',
    `Screen: ${activeTab}`,
    `Freelancer Email: ${clientEmail || 'Not provided'}`,
    '',
    'Issue Summary:',
    (args.issue_summary || '').trim().slice(0, 2000),
  ];

  const mimeLines = [
    `To: ${developerEmail}`,
    `Subject: ${subject}`,
    ...(clientEmail && clientEmail.includes('@') ? [`Reply-To: ${clientEmail}`] : []),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    bodyLines.join('\r\n'),
  ];

  const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: toBase64Url(mimeLines.join('\r\n')) }),
  });

  if (!sendRes.ok) {
    return { ok: false, detail: `Gmail send failed (${sendRes.status}).` };
  }
  return { ok: true, detail: `Ticket emailed to ${developerEmail}.` };
}
