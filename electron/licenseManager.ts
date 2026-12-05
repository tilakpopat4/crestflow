import fs from 'node:fs';
import path from 'node:path';

/**
 * RELEASE GUARD:
 * CI release workflows MUST fail if LICENSE_STUB is true or LICENSE_BYPASS is true.
 * Flip LICENSE_STUB to false and wire the real backend verification before cutting a release tag.
 */
export const LICENSE_STUB = true;
export const LICENSE_BYPASS = false;

export interface LicenseCheckResult {
  valid: boolean;
  status: 'active' | 'trialing' | 'locked' | 'stub';
  reason: string;
  token?: string;
}

export class LicenseManager {
  private readonly tokenFilePath: string;
  private readonly apiBaseUrl: string;
  private readonly encrypt?: (plain: string) => Buffer;
  private readonly decrypt?: (cipher: Buffer) => string;

  constructor(opts: {
    userDataDir: string;
    apiBaseUrl: string;
    encrypt?: (plain: string) => Buffer;
    decrypt?: (cipher: Buffer) => string;
  }) {
    this.tokenFilePath = path.join(opts.userDataDir, 'crestflow-license.dat');
    this.apiBaseUrl = opts.apiBaseUrl.replace(/\/+$/, '');
    this.encrypt = opts.encrypt;
    this.decrypt = opts.decrypt;
  }

  public getStoredToken(): string | null {
    try {
      if (!fs.existsSync(this.tokenFilePath)) return null;
      const raw = fs.readFileSync(this.tokenFilePath);
      if (this.decrypt) {
        return this.decrypt(raw).trim() || null;
      }
      return raw.toString('utf8').trim() || null;
    } catch {
      return null;
    }
  }

  public saveToken(token: string): void {
    const clean = token.trim();
    if (!clean) throw new Error('License token cannot be empty.');
    fs.mkdirSync(path.dirname(this.tokenFilePath), { recursive: true });
    const data = this.encrypt ? this.encrypt(clean) : Buffer.from(clean, 'utf8');
    fs.writeFileSync(this.tokenFilePath, data, { mode: 0o600 });
  }

  public clearToken(): void {
    try {
      if (fs.existsSync(this.tokenFilePath)) fs.unlinkSync(this.tokenFilePath);
    } catch {
      // Ignore cleanup errors
    }
  }

  /**
   * Verifies the desktop subscription/license in the main process before any app window loads.
   */
  public async verify(): Promise<LicenseCheckResult> {
    if (LICENSE_BYPASS) {
      return { valid: true, status: 'active', reason: 'License bypass enabled (dev only).' };
    }

    const token = this.getStoredToken();

    // STUB: Clearly marked server call stub for local development before production release.
    if (LICENSE_STUB) {
      return {
        valid: false,
        status: 'stub',
        reason: 'License verification stub active (LICENSE_STUB=true). Enter a valid token or wire backend verification.',
      };
    }

    if (!token) {
      return { valid: false, status: 'locked', reason: 'No active Crestflow license token found.' };
    }

    try {
      const res = await fetch(`${this.apiBaseUrl}/api/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      if (!res.ok) {
        return { valid: false, status: 'locked', reason: `License check rejected (${res.status}).` };
      }
      const data = (await res.json()) as { entitlement?: { status?: string } };
      const st = data?.entitlement?.status;
      if (st === 'active' || st === 'trialing') {
        return { valid: true, status: st, reason: 'Subscription active.', token };
      }
      return { valid: false, status: 'locked', reason: 'Subscription inactive or expired.' };
    } catch (err) {
      return {
        valid: false,
        status: 'locked',
        reason: err instanceof Error ? err.message : 'Unable to reach license server.',
      };
    }
  }
}
