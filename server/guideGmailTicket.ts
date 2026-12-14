/**
 * Local Express Gmail OAuth support ticket sender for CrestFlow Guide tool calls.
 * Exchanges GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REFRESH_TOKEN on the server
 * and dispatches an RFC-2822 base64url email to DEVELOPER_EMAIL with Reply-To: client_email.
 */

function sanitizeHeader(val: string): string {
  return val.replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
}

/**
 * Sends a support ticket via the Gmail REST API using server-side OAuth credentials.
 */
export async function sendLocalGmailTicket(args: {
  client_email: string;
  active_tab: string;
  issue_summary: string;
}): Promise<{ ok: boolean; detail: string }> {
  const clientId = (process.env.GMAIL_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GMAIL_CLIENT_SECRET || '').trim();
  const refreshToken = (process.env.GMAIL_REFRESH_TOKEN || '').trim();
  const developerEmail = sanitizeHeader(process.env.DEVELOPER_EMAIL || 'support.crestflow@gmail.com');
  const clientEmail = sanitizeHeader(args.client_email || '');

  if (!clientId || !clientSecret || !refreshToken) {
    return {
      ok: false,
      detail: 'Gmail OAuth credentials are not configured yet on the server.',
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

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return { ok: false, detail: 'Google OAuth did not return an access token.' };
  }

  const activeTab = sanitizeHeader(args.active_tab || 'Dashboard');
  const subject = `[CrestFlow Support Ticket] ${activeTab}${clientEmail ? ` - ${clientEmail}` : ''}`;
  const mime = [
    `To: ${developerEmail}`,
    `Subject: ${subject}`,
    ...(clientEmail && clientEmail.includes('@') ? [`Reply-To: ${clientEmail}`] : []),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'New CrestFlow Guide Support Ticket',
    `Screen: ${activeTab}`,
    `Freelancer Email: ${clientEmail || 'Not provided'}`,
    '',
    'Issue Summary:',
    (args.issue_summary || '').trim().slice(0, 2000),
  ].join('\r\n');

  const raw = Buffer.from(mime, 'utf-8').toString('base64url');
  const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (!sendRes.ok) {
    return { ok: false, detail: `Gmail send failed (${sendRes.status}).` };
  }
  return { ok: true, detail: `Ticket emailed to ${developerEmail}.` };
}
