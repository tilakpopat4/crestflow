import { Env } from './types';
import { ServiceAccountCredentials, getSubscriptionFromFirestore } from './firestore';

export interface GmailConfig {
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  senderEmail?: string;
}

export interface DirectEmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  senderName?: string;
}

class GmailOAuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

let cachedGmailToken: { key: string; token: string; expiresAt: number } | null = null;

/**
 * Encodes a string as RFC 4648 Base64URL without padding using standard TextEncoder.
 */
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Encodes an email subject header cleanly as UTF-8 Base64.
 */
function encodeMimeSubject(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?utf-8?B?${btoa(binary)}?=`;
}

/**
 * Retrieves a fresh Google OAuth2 access token using the stored refresh token.
 */
export async function getGmailAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const cacheKey = `${clientId}:${refreshToken.slice(-8)}`;
  if (cachedGmailToken && cachedGmailToken.key === cacheKey && cachedGmailToken.expiresAt > now + 60) {
    return cachedGmailToken.token;
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    cachedGmailToken = null;
    const errText = await res.text();
    throw new GmailOAuthError(`Failed to refresh Google OAuth token (${res.status}): ${errText}`, res.status);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedGmailToken = {
    key: cacheKey,
    token: data.access_token,
    expiresAt: now + (data.expires_in || 3600),
  };

  return data.access_token;
}

/**
 * Dispatches an email directly via the official Gmail REST API.
 * The email is delivered by Google's servers and appears in the user's Sent folder.
 */
export async function sendGmailDirect(
  config: GmailConfig,
  params: DirectEmailParams
): Promise<{ success: boolean; id?: string; error?: string; statusCode?: number }> {
  const clientId = config.clientId;
  const clientSecret = config.clientSecret;
  const refreshToken = config.refreshToken;
  const senderEmail = config.senderEmail || 'support.crestflow@gmail.com';
  const senderName = params.senderName || 'CrestFlow';

  if (!clientId || !clientSecret || !refreshToken) {
    return {
      success: false,
      error: 'Direct Gmail is not configured. Missing Client ID, Client Secret, or Refresh Token.',
      statusCode: 400,
    };
  }

  try {
    const accessToken = await getGmailAccessToken(clientId, clientSecret, refreshToken);

    const subjectEncoded = encodeMimeSubject(params.subject);
    const dateHeader = new Date().toUTCString();
    const messageId = `<${Date.now()}.${Math.random().toString(36).substring(2, 10)}@gmail.com>`;
    const boundary = `bnd_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const textBody = params.text || (params.html ? params.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '');
    const htmlBody = params.html || `<p>${params.text || ''}</p>`;

    const mimeLines = [
      `From: "${senderName}" <${senderEmail}>`,
      `To: ${params.to}`,
      `Subject: ${subjectEncoded}`,
      `Date: ${dateHeader}`,
      `Message-ID: ${messageId}`,
      `Reply-To: ${params.replyTo || senderEmail}`,
      `List-Unsubscribe: <mailto:${params.replyTo || senderEmail}?subject=Unsubscribe>`,
      `List-Unsubscribe-Post: List-Unsubscribe=One-Click`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      textBody,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      htmlBody,
      '',
      `--${boundary}--`,
    ];

    const rawMime = mimeLines.join('\r\n');
    const rawBase64 = toBase64Url(rawMime);

    const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawBase64 }),
    });

    if (!gmailRes.ok) {
      if (gmailRes.status === 401) {
        cachedGmailToken = null;
      }
      const errText = await gmailRes.text();
      return {
        success: false,
        error: `Gmail API ${gmailRes.status}: ${errText}`,
        statusCode: gmailRes.status,
      };
    }

    const sendData = (await gmailRes.json()) as { id: string; threadId?: string };
    return {
      success: true,
      id: sendData.id || `gmail_${Date.now()}`,
      statusCode: 200,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Direct Gmail dispatch error',
      statusCode: err instanceof GmailOAuthError ? err.statusCode : 500,
    };
  }
}

