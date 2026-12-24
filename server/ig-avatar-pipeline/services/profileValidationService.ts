import Papa from 'papaparse';

const IG_USERNAME_RE = /^[a-z0-9._]{1,30}$/;
const RESERVED_IG_PATHS = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'direct', 'tv', 'about', 'legal']);
const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0|\[::1\]|fc00:|fd00:)/i;

export interface ValidatedProfileInput {
  username: string;
  profileUrl: string;
}

export interface BulkImportParseResult {
  valid: ValidatedProfileInput[];
  invalid: Array<{ input: string; reason: string }>;
  duplicatesRemoved: number;
}

/**
 * Validates Instagram profile URLs/handles, enforces SSRF protections on remote image URLs,
 * and parses/deduplicates CSV & JSON bulk imports.
 */
export class ProfileValidationService {
  validateAndExtract(rawInput: string): { ok: true; data: ValidatedProfileInput } | { ok: false; reason: string } {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) return { ok: false, reason: 'Empty profile input' };
    if (trimmed.length > 500) return { ok: false, reason: 'Input exceeds maximum length' };

    let handle = '';
    if (/^https?:\/\//i.test(trimmed) || /instagram\.com\//i.test(trimmed)) {
      const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      let parsed: URL;
      try {
        parsed = new URL(candidate);
      } catch {
        return { ok: false, reason: 'Malformed Instagram URL' };
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, reason: 'Unsupported URL scheme' };
      }
      if (!/(^|\.)instagram\.com$/i.test(parsed.hostname)) {
        return { ok: false, reason: 'URL host must be instagram.com' };
      }
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length === 0) {
        return { ok: false, reason: 'Missing username in Instagram URL' };
      }
      const first = segments[0].replace(/^@+/, '').toLowerCase();
      if (RESERVED_IG_PATHS.has(first)) {
        return { ok: false, reason: `Path "/${first}" is not a user profile` };
      }
      handle = first;
    } else {
      handle = trimmed.replace(/^@+/, '').split(/[/?#\s]/)[0].toLowerCase();
    }

    if (!IG_USERNAME_RE.test(handle)) {
      return { ok: false, reason: 'Invalid Instagram username format' };
    }

    return {
      ok: true,
      data: {
        username: handle,
        profileUrl: `https://www.instagram.com/${handle}/`,
      },
    };
  }

  /**
   * SSRF guard for upstream image downloads: requires HTTPS and rejects private/loopback/metadata hosts.
   */
  isSafeExternalImageUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (!host || PRIVATE_HOST_RE.test(host) || host.endsWith('.local') || host.endsWith('.internal')) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  parseBulkImport(payload: { urls?: unknown; csv?: unknown }): BulkImportParseResult {
    const rawItems: string[] = [];

    if (Array.isArray(payload.urls)) {
      for (const item of payload.urls) {
        if (typeof item === 'string') rawItems.push(item);
        else if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const val = obj.profile_url ?? obj.profileUrl ?? obj.url ?? obj.username;
          if (typeof val === 'string') rawItems.push(val);
        }
      }
    }

    if (typeof payload.csv === 'string' && payload.csv.trim()) {
      const parsed = Papa.parse<Record<string, string> | string[]>(payload.csv.trim(), {
        skipEmptyLines: true,
      });
      const rows = parsed.data || [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const cell = Array.isArray(row)
          ? String(row[0] || '').trim()
          : String(row.profile_url || row.profileUrl || row.url || row.username || '').trim();
        if (!cell) continue;
        if (i === 0 && /^(profile_url|profileurl|url|username)$/i.test(cell)) continue;
        rawItems.push(cell);
      }
    }

    const seen = new Set<string>();
    const valid: ValidatedProfileInput[] = [];
    const invalid: Array<{ input: string; reason: string }> = [];
    let duplicatesRemoved = 0;

    for (const raw of rawItems) {
      const res = this.validateAndExtract(raw);
      if (!res.ok) {
        invalid.push({ input: raw, reason: res.reason });
        continue;
      }
      if (seen.has(res.data.username)) {
        duplicatesRemoved += 1;
        continue;
      }
      seen.add(res.data.username);
      valid.push(res.data);
    }

    return { valid, invalid, duplicatesRemoved };
  }
}
