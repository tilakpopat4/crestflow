/**
 * Persistent auth_security store supporting Cloudflare D1 (parameterized queries),
 * Cloudflare KV (RATE_LIMIT_KV), and an in-memory fallback for local preview & tests.
 */

import type { D1DatabaseLike, KVNamespace } from '../types';

export interface OtpSecurityRecord {
  codeHash: string;
  attempts: number;
  expiresAt: number;
  lockedUntil: number;
  resendLockedUntil: number;
  destroyed?: boolean;
}

export interface LoginFailureRecord {
  count: number;
  windowStartedAt: number;
  lockedUntil: number;
}

export interface AuthSecurityStore {
  getJson: <T>(key: string, now?: number) => Promise<T | null>;
  putJson: <T>(key: string, value: T, ttlMs: number, now?: number) => Promise<void>;
  deleteKey: (key: string) => Promise<void>;
}

const D1_SCHEMA_SQL =
  'CREATE TABLE IF NOT EXISTS auth_security (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires_at INTEGER NOT NULL)';

/**
 * Computes a short SHA-256 hex digest so raw emails and IPs are not stored as plaintext keys.
 */
export async function hashSecurityKeyPart(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const view = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 16; i += 1) {
    hex += view[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Creates a Cloudflare D1-backed auth_security store using parameterized statements only.
 */
export function createD1AuthSecurityStore(db: D1DatabaseLike): AuthSecurityStore {
  let tableReady = false;

  const ensureTable = async () => {
    if (tableReady) return;
    try {
      if (typeof db.exec === 'function') {
        await db.exec(D1_SCHEMA_SQL);
      } else {
        await db.prepare(D1_SCHEMA_SQL).run();
      }
      tableReady = true;
    } catch {
      // Table may already exist via wrangler d1 execute; continue.
      tableReady = true;
    }
  };

  return {
    async getJson<T>(key: string, now = Date.now()): Promise<T | null> {
      await ensureTable();
      const row = await db
        .prepare('SELECT value, expires_at FROM auth_security WHERE key = ?')
        .bind(key)
        .first<{ value?: string; expires_at?: number }>();
      if (!row || typeof row.value !== 'string') return null;
      if (typeof row.expires_at === 'number' && row.expires_at <= now) {
        await db.prepare('DELETE FROM auth_security WHERE key = ?').bind(key).run();
        return null;
      }
      try {
        return JSON.parse(row.value) as T;
      } catch {
        return null;
      }
    },

    async putJson<T>(key: string, value: T, ttlMs: number, now = Date.now()): Promise<void> {
      await ensureTable();
      const expiresAt = now + Math.max(1000, ttlMs);
      await db
        .prepare(
          'INSERT INTO auth_security (key, value, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at',
        )
        .bind(key, JSON.stringify(value), expiresAt)
        .run();
    },

    async deleteKey(key: string): Promise<void> {
      await ensureTable();
      await db.prepare('DELETE FROM auth_security WHERE key = ?').bind(key).run();
    },
  };
}

/**
 * Creates a Cloudflare KV-backed auth_security store (with minimum 60s KV TTL + inner expiresAt check).
 */
export function createKvAuthSecurityStore(kv: KVNamespace): AuthSecurityStore {
  return {
    async getJson<T>(key: string, now = Date.now()): Promise<T | null> {
      const raw = await kv.get(key);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw) as { data?: T; expiresAt?: number };
        if (typeof parsed.expiresAt === 'number' && parsed.expiresAt <= now) {
          return null;
        }
        return (parsed.data ?? null) as T | null;
      } catch {
        return null;
      }
    },

    async putJson<T>(key: string, value: T, ttlMs: number, now = Date.now()): Promise<void> {
      const expiresAt = now + Math.max(1000, ttlMs);
      const ttlSeconds = Math.max(60, Math.ceil(ttlMs / 1000) + 60);
      await kv.put(key, JSON.stringify({ data: value, expiresAt }), { expirationTtl: ttlSeconds });
    },

    async deleteKey(key: string): Promise<void> {
      if (typeof kv.delete === 'function') {
        await kv.delete(key);
      } else {
        await kv.put(key, JSON.stringify({ data: null, expiresAt: 0 }), { expirationTtl: 60 });
      }
    },
  };
}

/**
 * Creates an in-memory auth_security store for local preview server and unit testing.
 */
export function createMemoryAuthSecurityStore(): AuthSecurityStore {
  const map = new Map<string, { value: string; expiresAt: number }>();

  return {
    async getJson<T>(key: string, now = Date.now()): Promise<T | null> {
      const entry = map.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= now) {
        map.delete(key);
        return null;
      }
      try {
        return JSON.parse(entry.value) as T;
      } catch {
        return null;
      }
    },

    async putJson<T>(key: string, value: T, ttlMs: number, now = Date.now()): Promise<void> {
      map.set(key, { value: JSON.stringify(value), expiresAt: now + Math.max(1000, ttlMs) });
    },

    async deleteKey(key: string): Promise<void> {
      map.delete(key);
    },
  };
}

const fallbackMemoryStore = createMemoryAuthSecurityStore();

/**
 * Resolves the best available auth_security backend: D1 -> RATE_LIMIT_KV -> in-memory.
 */
export function resolveAuthSecurityStore(bindings: {
  DB?: D1DatabaseLike;
  RATE_LIMIT_KV?: KVNamespace;
}): AuthSecurityStore {
  if (bindings.DB) return createD1AuthSecurityStore(bindings.DB);
  if (bindings.RATE_LIMIT_KV) return createKvAuthSecurityStore(bindings.RATE_LIMIT_KV);
  return fallbackMemoryStore;
}
