import { Env } from '../types';
import { jsonResponse } from './subscription';
import { verifyAdminCaller } from './adminSubscriptions';
import { getGoogleAccessToken, toFirestoreValue, fromFirestoreValue } from '../firestore';
import { sendGmailDirect, GmailConfig } from '../gmail';

/**
 * Fetches Gmail configuration stored in Firestore system_settings/gmail_config or environment variables.
 */
export async function getAuthoritativeGmailConfig(creds: any, env: Env): Promise<GmailConfig> {
  const config: GmailConfig = {
    clientId: env.GMAIL_CLIENT_ID?.trim(),
    clientSecret: env.GMAIL_CLIENT_SECRET?.trim(),
    refreshToken: env.GMAIL_REFRESH_TOKEN?.trim(),
    senderEmail: env.GMAIL_USER_EMAIL?.trim() || 'support.crestflow@gmail.com',
  };

  // Only query Firestore if any required credentials are not in environment secrets
  if (!config.clientId || !config.clientSecret || !config.refreshToken) {
    try {
      const token = await getGoogleAccessToken(creds);
      const docUrl = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/system_settings/gmail_config`;
      const res = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = (await res.json()) as { fields?: Record<string, any> };
        const raw = data.fields || {};
        if (!config.clientId && raw.clientId?.stringValue) config.clientId = raw.clientId.stringValue.trim();
        if (!config.clientSecret && raw.clientSecret?.stringValue) config.clientSecret = raw.clientSecret.stringValue.trim();
        if (!config.refreshToken && raw.refreshToken?.stringValue) config.refreshToken = raw.refreshToken.stringValue.trim();
        if (raw.senderEmail?.stringValue && !env.GMAIL_USER_EMAIL) config.senderEmail = raw.senderEmail.stringValue.trim();
      }
    } catch (err) {
      console.warn('[GmailConfig] Firestore read fallback to env:', err);
    }
  }

  return config;
}

/**
 * Persists Direct Gmail OAuth credentials in Firestore system_settings/gmail_config.
 */
async function persistGmailConfig(
  creds: any,
  updated: { clientId: string; clientSecret: string; refreshToken: string; senderEmail: string }
): Promise<{ ok: boolean; errorText?: string }> {
  const token = await getGoogleAccessToken(creds);
  const docUrl = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/system_settings/gmail_config`;
  const payload = { ...updated, updatedAt: Date.now() };
  const firestoreFields: Record<string, any> = {};
  for (const [key, value] of Object.entries(payload)) {
    firestoreFields[key] = toFirestoreValue(value);
  }

  const patchRes = await fetch(
    `${docUrl}?updateMask.fieldPaths=clientId&updateMask.fieldPaths=clientSecret&updateMask.fieldPaths=refreshToken&updateMask.fieldPaths=senderEmail&updateMask.fieldPaths=updatedAt`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields: firestoreFields }),
    }
  );

  if (!patchRes.ok) {
    return { ok: false, errorText: await patchRes.text() };
  }
  return { ok: true };
}

/**
 * Handles GET /api/admin/gmail/config
 */
export async function handleGetGmailConfig(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const config = await getAuthoritativeGmailConfig(creds, env);

    const isConnected = Boolean(config.clientId && config.clientSecret && config.refreshToken);

    return jsonResponse({
      success: true,
      isConnected,
      senderEmail: config.senderEmail || 'support.crestflow@gmail.com',
      clientId: config.clientId || '',
      hasClientSecret: Boolean(config.clientSecret),
      hasRefreshToken: Boolean(config.refreshToken),
    });
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Unauthorized' }, 401);
  }
}

/**
 * Handles POST /api/admin/gmail/config
 * Saves Client ID, Client Secret, and Refresh Token in Firestore system_settings/gmail_config.
 */
export async function handleSaveGmailConfig(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const body = (await request.json().catch(() => ({}))) as GmailConfig;
    const existing = await getAuthoritativeGmailConfig(creds, env);

    const updated = {
      clientId: body.clientId?.trim() || existing.clientId || '',
      clientSecret: body.clientSecret?.trim() || existing.clientSecret || '',
      refreshToken: body.refreshToken?.trim() || existing.refreshToken || '',
      senderEmail: body.senderEmail?.trim() || existing.senderEmail || 'support.crestflow@gmail.com',
    };

    const persisted = await persistGmailConfig(creds, updated);
    if (!persisted.ok) {
      return jsonResponse({ error: `Firestore update failed: ${persisted.errorText}` }, 500);
    }

    return jsonResponse({
      success: true,
      message: 'Direct Gmail API settings saved successfully.',
      isConnected: Boolean(updated.clientId && updated.clientSecret && updated.refreshToken),
      hasClientSecret: Boolean(updated.clientSecret),
      hasRefreshToken: Boolean(updated.refreshToken),
      senderEmail: updated.senderEmail,
    });
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Unauthorized' }, 401);
  }
}

/**
 * Handles POST /api/admin/gmail/exchange
 * Exchanges a Google Identity Services popup authorization code for an offline refresh token
 * and persists the connected Gmail configuration.
 */
export async function handleExchangeGmailCode(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const body = (await request.json().catch(() => ({}))) as GmailConfig & { code?: string };
    const code = body.code?.trim();
    if (!code) {
      return jsonResponse({ error: 'Missing Google authorization code' }, 400);
    }

    const existing = await getAuthoritativeGmailConfig(creds, env);
    const clientId = body.clientId?.trim() || existing.clientId || '';
    const clientSecret = body.clientSecret?.trim() || existing.clientSecret || '';
    const senderEmail = body.senderEmail?.trim() || existing.senderEmail || 'support.crestflow@gmail.com';

    if (!clientId || !clientSecret) {
      return jsonResponse({ error: 'Client ID and Client Secret are required before connecting Google OAuth' }, 400);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: 'postmessage',
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = (await tokenRes.json().catch(() => ({}))) as {
      refresh_token?: string;
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok) {
      return jsonResponse(
        { error: `Google OAuth exchange failed: ${tokenData.error_description || tokenData.error || tokenRes.status}` },
        400
      );
    }

    const refreshToken = tokenData.refresh_token?.trim() || existing.refreshToken || '';
    if (!refreshToken) {
      return jsonResponse(
        { error: 'Google did not return a refresh token. Remove CrestFlow access in myaccount.google.com/permissions and connect again.' },
        400
      );
    }

    const persisted = await persistGmailConfig(creds, { clientId, clientSecret, refreshToken, senderEmail });
    if (!persisted.ok) {
      return jsonResponse({ error: `Firestore update failed: ${persisted.errorText}` }, 500);
    }

    return jsonResponse({
      success: true,
      message: 'Direct Gmail OAuth connected successfully.',
      isConnected: true,
      hasClientSecret: true,
      hasRefreshToken: true,
      senderEmail,
    });
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Unauthorized' }, 401);
  }
}

/**
 * Handles POST /api/admin/clear-email-history
 * Completely wipes out previous dummy and test dispatch records from Firestore emailJobs.
 */
export async function handleClearAdminEmailHistory(request: Request, env: Env): Promise<Response> {
  try {
    const { creds } = await verifyAdminCaller(request, env);
    const token = await getGoogleAccessToken(creds);

    const listUrl = `https://firestore.googleapis.com/v1/projects/${creds.project_id}/databases/(default)/documents/emailJobs?pageSize=300`;
    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!listRes.ok) {
      return jsonResponse({ error: 'Failed to retrieve email jobs for cleanup' }, 500);
    }

    const data = (await listRes.json()) as { documents?: Array<{ name: string }> };
    const docs = data.documents || [];

    // Delete in parallel batches
    let deletedCount = 0;
    await Promise.all(
      docs.map(async (d) => {
        const delRes = await fetch(`https://firestore.googleapis.com/v1/${d.name}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (delRes.ok) deletedCount++;
      })
    );

    return jsonResponse({
      success: true,
      cleared: deletedCount,
      message: `Successfully cleared ${deletedCount} previous email records. History is now clean.`,
    });
  } catch (err: any) {
    return jsonResponse({ error: err.message || 'Unauthorized' }, 401);
  }
}

/**
 * Dispatcher for /api/admin/gmail/* routes.
 */
export async function handleAdminGmailRoutes(
  request: Request,
  url: URL,
  env: Env
): Promise<Response | null> {
  if (url.pathname === '/api/admin/gmail/config' && request.method === 'GET') {
    return await handleGetGmailConfig(request, env);
  }
  if (url.pathname === '/api/admin/gmail/config' && request.method === 'POST') {
    return await handleSaveGmailConfig(request, env);
  }
  if (url.pathname === '/api/admin/gmail/exchange' && request.method === 'POST') {
    return await handleExchangeGmailCode(request, env);
  }
  return null;
}

