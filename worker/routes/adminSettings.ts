import { Env } from '../types';
import { jsonResponse, getBearerToken } from './subscription';
import { parseServiceAccount, getFirestoreDoc, setFirestoreDoc } from '../firestore';
import { verifyAdminCaller } from './adminSubscriptions';

const ALLOWED_SETTINGS = new Set(['subscriptions', 'footer_config', 'ai_config', 'pricing_config', 'hero_config']);

/**
 * Public read endpoint for hero section and landing page configuration.
 * Reads `system_settings/hero_config` via service account since direct client reads are blocked.
 */
export async function handleGetHeroConfig(env: Env): Promise<Response> {
  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const data = await getFirestoreDoc(creds, 'system_settings/hero_config');
    return new Response(JSON.stringify({ config: data || null }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return jsonResponse({ config: null, error: err?.message || 'Failed to read hero config' }, 200);
  }
}

/**
 * Public read endpoint for subscription wall & pricing plans configuration.
 * Reads `system_settings/pricing_config` via service account since direct client reads are blocked.
 */
export async function handleGetPricingConfig(env: Env): Promise<Response> {
  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const data = await getFirestoreDoc(creds, 'system_settings/pricing_config');
    return new Response(JSON.stringify({ config: data || null }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return jsonResponse({ config: null, error: err?.message || 'Failed to read pricing config' }, 200);
  }
}

/**
 * Public read endpoint for footer navigation and branding configuration.
 * Reads `system_settings/footer_config` via service account since direct client reads are blocked.
 */
export async function handleGetFooterConfig(env: Env): Promise<Response> {
  try {
    const creds = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const data = await getFirestoreDoc(creds, 'system_settings/footer_config');
    return new Response(JSON.stringify({ config: data || null }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return jsonResponse({ config: null, error: err?.message || 'Failed to read footer config' }, 200);
  }
}

/**
 * Trusted server path for writing system and global settings.
 * Verifies Firebase Auth ID token and requires admin custom claim, admin_users entry, or Super Admin identity.
 * Denies direct browser/client Firestore writes to system_settings.
 */
export async function handleAdminSettings(request: Request, env: Env): Promise<Response> {
  const token = getBearerToken(request);
  if (!token) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401, request, env);
  }

  let user;
  let creds;
  try {
    const adminCtx = await verifyAdminCaller(request, env);
    user = adminCtx.verifiedUser;
    creds = adminCtx.creds;
  } catch (err: any) {
    const msg = err?.message || 'Forbidden: Admin access required';
    const status = msg.includes('Missing') || msg.includes('JWT') || msg.includes('token') ? 401 : 403;
    return jsonResponse({ error: msg }, status, request, env);
  }

  let body: { settingId?: string; data?: any };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400, request, env);
  }

  const { settingId, data } = body;
  if (!settingId || !ALLOWED_SETTINGS.has(settingId)) {
    return jsonResponse({ error: `Invalid settingId. Allowed: ${Array.from(ALLOWED_SETTINGS).join(', ')}` }, 400, request, env);
  }

  if (!data || typeof data !== 'object') {
    return jsonResponse({ error: 'Invalid or missing data payload' }, 400, request, env);
  }

  try {
    await setFirestoreDoc(creds, `system_settings/${settingId}`, {
      ...data,
      updatedAt: Date.now(),
      updatedBy: user.email || user.uid,
    });
    return jsonResponse({ success: true, settingId }, 200, request, env);
  } catch (err: any) {
    return jsonResponse({ error: `Failed to update ${settingId}: ${err.message}` }, 500, request, env);
  }
}
