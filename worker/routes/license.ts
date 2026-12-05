import { requireEntitlement } from '../entitlements';
import { getFirestoreDoc, setFirestoreDoc } from '../firestore';
import { Env, ServiceAccountCredentials } from '../types';

export const LICENSE_TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24 hours
export const MAX_DEVICES_PER_USER = 2;

export interface LicenseTokenPayload {
  uid: string;
  deviceId: string;
  status: string;
  plan: string;
  iat: number; // unix seconds (server time)
  exp: number; // unix seconds (server time + 24h)
}

export interface DeviceRecord {
  deviceId: string;
  lastSeenAt: string;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

function jsonResponse(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/**
 * Signs a 24-hour Ed25519 license token using the Worker's PKCS#8 private key.
 */
export async function signEd25519LicenseToken(
  payload: LicenseTokenPayload,
  privateKeyPem: string,
): Promise<string> {
  const headerB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: 'EdDSA', typ: 'CFLIC' })));
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'Ed25519' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('Ed25519', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

/**
 * Handles POST /api/license/activate and POST /api/license/refresh.
 * Enforces Firebase auth, active subscription/trial, BOLA isolation, and 2-device limit.
 */
export async function handleLicenseRequest(
  request: Request,
  env: Env,
  deps?: {
    requireEntitlementFn?: typeof requireEntitlement;
    getDocFn?: (creds: ServiceAccountCredentials, path: string) => Promise<any>;
    setDocFn?: (creds: ServiceAccountCredentials, path: string, data: Record<string, any>) => Promise<void>;
    nowMs?: () => number;
  },
): Promise<Response> {
  const gate = await (deps?.requireEntitlementFn ?? requireEntitlement)(request, env);
  if (!gate.ok) {
    if (gate.response.status === 403) {
      return jsonResponse(
        {
          code: 'SUBSCRIPTION_INACTIVE',
          status: gate.effectiveStatus || 'none',
          error: 'An active subscription or 7-day trial is required.',
        },
        403,
      );
    }
    return gate.response;
  }

  const privateKeyPem = (env.LICENSE_ED25519_PRIVATE_KEY || '').trim();
  if (!privateKeyPem) {
    return jsonResponse({ code: 'LICENSE_KEY_UNCONFIGURED', error: 'License signing key is not configured.' }, 503);
  }

  let body: { deviceId?: unknown } = {};
  try {
    body = (await request.json()) as { deviceId?: unknown };
  } catch {
    return jsonResponse({ code: 'INVALID_REQUEST', error: 'Invalid JSON request body.' }, 400);
  }

  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  if (!deviceId || deviceId.length < 8 || deviceId.length > 128) {
    return jsonResponse({ code: 'INVALID_DEVICE_ID', error: 'A valid deviceId (8-128 chars) is required.' }, 400);
  }

  // BOLA protection: always scope devices strictly to the authenticated gate.user.uid
  const uid = gate.user.uid;
  const docPath = `license_devices/${uid}`;
  const getDoc = deps?.getDocFn ?? getFirestoreDoc;
  const setDoc = deps?.setDocFn ?? setFirestoreDoc;

  const existingDoc = await getDoc(gate.creds, docPath);
  const devices: DeviceRecord[] = Array.isArray(existingDoc?.devices)
    ? existingDoc.devices.filter((d: any) => d && typeof d.deviceId === 'string')
    : [];

  const nowMs = (deps?.nowMs ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const existingIdx = devices.findIndex((d) => d.deviceId === deviceId);

  if (existingIdx >= 0) {
    devices[existingIdx] = { deviceId, lastSeenAt: nowIso };
  } else if (devices.length >= MAX_DEVICES_PER_USER) {
    return jsonResponse(
      {
        code: 'DEVICE_LIMIT_REACHED',
        maxDevices: MAX_DEVICES_PER_USER,
        error: `Device limit of ${MAX_DEVICES_PER_USER} reached for this account.`,
      },
      403,
    );
  } else {
    devices.push({ deviceId, lastSeenAt: nowIso });
  }

  await setDoc(gate.creds, docPath, {
    uid,
    devices,
    updatedAt: nowIso,
  });

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + LICENSE_TOKEN_TTL_SECONDS;
  const payload: LicenseTokenPayload = {
    uid,
    deviceId,
    status: gate.effectiveStatus,
    plan: gate.entitlement.plan || 'none',
    iat,
    exp,
  };

  const licenseToken = await signEd25519LicenseToken(payload, privateKeyPem);
  return jsonResponse(
    {
      licenseToken,
      iat,
      exp,
      serverTime: iat,
      status: gate.effectiveStatus,
      plan: payload.plan,
      deviceId,
    },
    200,
  );
}
