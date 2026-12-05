import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * RELEASE GUARD:
 * CI release workflows MUST fail if LICENSE_STUB is true or LICENSE_BYPASS is true.
 */
export const LICENSE_STUB = false;
export const LICENSE_BYPASS = false;

export const MAX_OFFLINE_MS = 48 * 60 * 60 * 1000; // 48 hours
export const REFRESH_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

export const DEFAULT_LICENSE_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAiomX7AwoTKGGjy7urzbB3LbFUZoCWOD3ohg3eTrjtJc=
-----END PUBLIC KEY-----`;

export interface LicenseCheckResult {
  valid: boolean;
  status: 'active' | 'trialing' | 'grace' | 'locked' | 'stub';
  reason: string;
  code?: string;
  token?: string;
}

export interface VerifiedLicenseClaims {
  uid: string;
  deviceId: string;
  status: 'active' | 'trialing' | 'grace';
  plan: string;
  iat: number;
  exp: number;
}

export interface StoredLicenseState {
  firebaseToken?: string;
  licenseToken?: string;
  deviceId: string;
  lastVerifiedAt?: number;
  lastSeenTime?: number;
}

export class LicenseRequiredError extends Error {
  constructor(message = 'Valid Crestflow license required.') {
    super(message);
    this.name = 'LicenseRequiredError';
  }
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

/**
 * Verifies an Ed25519-signed license token offline using only the embedded public key.
 */
export function verifyEd25519LicenseToken(
  token: string,
  publicKeyPem: string,
  expectedDeviceId: string,
  nowMs: number,
): VerifiedLicenseClaims {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed license token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const sigOk = crypto.verify(
    null,
    Buffer.from(`${headerB64}.${payloadB64}`, 'utf8'),
    publicKeyPem,
    base64UrlDecode(sigB64),
  );
  if (!sigOk) {
    throw new Error('Invalid license signature.');
  }

  const claims = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as VerifiedLicenseClaims;
  if (!claims || claims.deviceId !== expectedDeviceId) {
    throw new Error('License token is bound to a different device.');
  }
  if (claims.status !== 'active' && claims.status !== 'trialing' && claims.status !== 'grace') {
    throw new Error('Subscription inactive.');
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (nowSec < claims.iat) {
    throw new Error('Clock rollback detected (before token issue time).');
  }
  if (nowSec >= claims.exp) {
    throw new Error('Offline license token expired.');
  }
  return claims;
}

export class LicenseManager {
  private readonly stateFilePath: string;
  private readonly apiBaseUrl: string;
  private readonly publicKeyPem: string;
  private readonly encrypt?: (plain: string) => Buffer;
  private readonly decrypt?: (cipher: Buffer) => string;
  private readonly fetchImpl: typeof fetch;
  private readonly nowMs: () => number;
  private refreshTimer: NodeJS.Timeout | null = null;
  private onLockCallback?: (reason: string) => void;

  constructor(opts: {
    userDataDir: string;
    apiBaseUrl: string;
    publicKeyPem?: string;
    encrypt?: (plain: string) => Buffer;
    decrypt?: (cipher: Buffer) => string;
    fetchImpl?: typeof fetch;
    nowMs?: () => number;
  }) {
    this.stateFilePath = path.join(opts.userDataDir, 'crestflow-license.dat');
    this.apiBaseUrl = opts.apiBaseUrl.replace(/\/+$/, '');
    this.publicKeyPem = opts.publicKeyPem || DEFAULT_LICENSE_PUBLIC_KEY_PEM;
    this.encrypt = opts.encrypt;
    this.decrypt = opts.decrypt;
    this.fetchImpl = opts.fetchImpl || fetch;
    this.nowMs = opts.nowMs || Date.now;
  }

  private readState(): StoredLicenseState {
    try {
      if (fs.existsSync(this.stateFilePath)) {
        const raw = fs.readFileSync(this.stateFilePath);
        const text = this.decrypt ? this.decrypt(raw) : raw.toString('utf8');
        const parsed = JSON.parse(text) as StoredLicenseState;
        if (parsed && typeof parsed.deviceId === 'string' && parsed.deviceId.length >= 8) {
          return parsed;
        }
      }
    } catch {
      // Fall through to fresh device state
    }
    const fresh: StoredLicenseState = { deviceId: crypto.randomBytes(16).toString('hex') };
    this.writeState(fresh);
    return fresh;
  }

  private writeState(state: StoredLicenseState): void {
    fs.mkdirSync(path.dirname(this.stateFilePath), { recursive: true });
    const serialized = JSON.stringify(state);
    const data = this.encrypt ? this.encrypt(serialized) : Buffer.from(serialized, 'utf8');
    fs.writeFileSync(this.stateFilePath, data, { mode: 0o600 });
  }

  public getStoredToken(): string | null {
    return this.readState().firebaseToken || null;
  }

  public getDeviceId(): string {
    return this.readState().deviceId;
  }

  public saveToken(firebaseToken: string): void {
    const clean = firebaseToken.trim();
    if (!clean) throw new Error('License token cannot be empty.');
    const state = this.readState();
    state.firebaseToken = clean;
    delete state.licenseToken;
    delete state.lastVerifiedAt;
    this.writeState(state);
  }

  public clearToken(): void {
    const state = this.readState();
    delete state.firebaseToken;
    delete state.licenseToken;
    delete state.lastVerifiedAt;
    this.writeState(state);
  }

  public async verify(): Promise<LicenseCheckResult> {
    if (LICENSE_BYPASS) {
      return { valid: true, status: 'active', reason: 'License bypass enabled (dev only).' };
    }
    if (LICENSE_STUB) {
      return {
        valid: false,
        status: 'stub',
        reason: 'License verification stub active (LICENSE_STUB=true).',
      };
    }

    const state = this.readState();
    if (!state.firebaseToken) {
      return { valid: false, status: 'locked', code: 'NO_TOKEN', reason: 'No active Crestflow license token found.' };
    }

    const now = this.nowMs();
    if (typeof state.lastSeenTime === 'number' && now < state.lastSeenTime) {
      delete state.licenseToken;
      delete state.lastVerifiedAt;
      this.writeState(state);
      return {
        valid: false,
        status: 'locked',
        code: 'CLOCK_ROLLBACK',
        reason: 'System clock rollback detected. Connect to the internet to re-verify.',
      };
    }

    const endpoint = state.licenseToken ? '/api/license/refresh' : '/api/license/activate';
    try {
      const res = await this.fetchImpl(`${this.apiBaseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${state.firebaseToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ deviceId: state.deviceId }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        licenseToken?: string;
        status?: 'active' | 'trialing' | 'grace';
        serverTime?: number;
        code?: string;
        error?: string;
      };

      if (!res.ok || !body.licenseToken) {
        delete state.licenseToken;
        delete state.lastVerifiedAt;
        state.lastSeenTime = Math.max(state.lastSeenTime || 0, now);
        this.writeState(state);
        return {
          valid: false,
          status: 'locked',
          code: body.code || 'SUBSCRIPTION_INACTIVE',
          reason: body.error || `License rejected (${res.status}).`,
        };
      }

      const serverNowMs = typeof body.serverTime === 'number' ? body.serverTime * 1000 : now;
      verifyEd25519LicenseToken(body.licenseToken, this.publicKeyPem, state.deviceId, serverNowMs);
      state.licenseToken = body.licenseToken;
      state.lastVerifiedAt = now;
      state.lastSeenTime = now;
      this.writeState(state);

      return {
        valid: true,
        status: body.status || 'active',
        reason: 'License verified.',
        token: state.firebaseToken,
      };
    } catch {
      return this.verifyOfflineState(state, now);
    }
  }

  private verifyOfflineState(state: StoredLicenseState, now: number): LicenseCheckResult {
    if (!state.licenseToken || typeof state.lastVerifiedAt !== 'number') {
      return { valid: false, status: 'locked', code: 'OFFLINE_UNVERIFIED', reason: 'Unable to reach license server.' };
    }
    if (now - state.lastVerifiedAt > MAX_OFFLINE_MS) {
      delete state.licenseToken;
      this.writeState(state);
      return {
        valid: false,
        status: 'locked',
        code: 'OFFLINE_LIMIT_EXCEEDED',
        reason: '48-hour offline grace period expired. Connect to the internet to continue.',
      };
    }

    try {
      const claims = verifyEd25519LicenseToken(state.licenseToken, this.publicKeyPem, state.deviceId, now);
      state.lastSeenTime = Math.max(state.lastSeenTime || 0, now);
      this.writeState(state);
      return {
        valid: true,
        status: claims.status,
        reason: 'Verified offline.',
        token: state.firebaseToken,
      };
    } catch (err) {
      delete state.licenseToken;
      this.writeState(state);
      return {
        valid: false,
        status: 'locked',
        code: 'INVALID_OFFLINE_TOKEN',
        reason: err instanceof Error ? err.message : 'Offline license verification failed.',
      };
    }
  }

  /**
   * Enforces a valid license before any protected feature entry point runs.
   */
  public async requireLicense(): Promise<LicenseCheckResult> {
    if (LICENSE_BYPASS) {
      return { valid: true, status: 'active', reason: 'License bypass enabled (dev only).' };
    }
    const state = this.readState();
    const now = this.nowMs();

    if (typeof state.lastSeenTime === 'number' && now < state.lastSeenTime) {
      this.onLockCallback?.('System clock rollback detected.');
      throw new LicenseRequiredError('System clock rollback detected.');
    }

    if (state.licenseToken && typeof state.lastVerifiedAt === 'number' && now - state.lastVerifiedAt <= MAX_OFFLINE_MS) {
      try {
        const claims = verifyEd25519LicenseToken(state.licenseToken, this.publicKeyPem, state.deviceId, now);
        state.lastSeenTime = Math.max(state.lastSeenTime || 0, now);
        this.writeState(state);
        return { valid: true, status: claims.status, reason: 'License active.', token: state.firebaseToken };
      } catch {
        // Fall through to full online verification
      }
    }

    const res = await this.verify();
    if (!res.valid) {
      this.onLockCallback?.(res.reason);
      throw new LicenseRequiredError(res.reason);
    }
    return res;
  }

  public startRefreshTimer(onLock: (reason: string) => void): void {
    this.onLockCallback = onLock;
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    this.refreshTimer = setInterval(() => {
      void this.verify().then((res) => {
        if (!res.valid) this.onLockCallback?.(res.reason);
      });
    }, REFRESH_INTERVAL_MS);
    this.refreshTimer.unref?.();
  }

  public stopRefreshTimer(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }
}
