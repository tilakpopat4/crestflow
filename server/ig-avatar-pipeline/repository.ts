import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type {
  ClientContainerRecord,
  FetchLogRecord,
  FetchLogStatus,
  InstagramProfileRecord,
  MigrationAuditLogRecord,
  MigrationStatus,
  PipelineStatsSummary,
  ProfileImageHistoryRecord,
  ProfileStatus,
  RefreshJobRecord,
  RefreshJobStatus,
} from './types';

export interface ListProfilesParams {
  search?: string;
  status?: ProfileStatus | 'all';
  clientId?: string;
  migrationStatus?: MigrationStatus | 'all';
  page?: number;
  limit?: number;
}

export interface ListProfilesResult {
  items: InstagramProfileRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface PipelineRepository {
  readonly backend: 'postgres' | 'memory';
  init(): Promise<void>;
  ping(): Promise<boolean>;
  close(): Promise<void>;
  upsertClient(client: { id: string; name: string; email?: string | null }): Promise<ClientContainerRecord>;
  getClientById(id: string): Promise<ClientContainerRecord | null>;
  listClients(): Promise<ClientContainerRecord[]>;
  saveMigrationBackup(runId: string, snapshot: unknown): Promise<void>;
  addMigrationAuditLog(entry: Omit<MigrationAuditLogRecord, 'id' | 'created_at'>): Promise<MigrationAuditLogRecord>;
  listMigrationAuditLogs(limit?: number): Promise<MigrationAuditLogRecord[]>;
  upsertProfile(username: string, profileUrl: string, nextRefreshAt?: string | null): Promise<{ profile: InstagramProfileRecord; created: boolean }>;
  getProfileById(id: string): Promise<InstagramProfileRecord | null>;
  getProfileByUsername(username: string): Promise<InstagramProfileRecord | null>;
  listProfiles(params: ListProfilesParams): Promise<ListProfilesResult>;
  listDueProfiles(limit?: number): Promise<InstagramProfileRecord[]>;
  updateProfile(id: string, patch: Partial<InstagramProfileRecord>): Promise<InstagramProfileRecord | null>;
  addImageHistory(entry: Omit<ProfileImageHistoryRecord, 'id' | 'fetched_at'>): Promise<ProfileImageHistoryRecord>;
  getImageHistory(profileId: string, limit?: number): Promise<ProfileImageHistoryRecord[]>;
  addFetchLog(entry: Omit<FetchLogRecord, 'id' | 'created_at'>): Promise<FetchLogRecord>;
  listFetchLogs(params?: { profileId?: string; status?: FetchLogStatus; limit?: number }): Promise<FetchLogRecord[]>;
  createRefreshJob(profileId: string, status?: RefreshJobStatus, retryCount?: number): Promise<RefreshJobRecord>;
  updateRefreshJob(id: string, patch: Partial<RefreshJobRecord>): Promise<RefreshJobRecord | null>;
  getStatsSummary(): Promise<PipelineStatsSummary>;
}

export class PostgresPipelineRepository implements PipelineRepository {
  readonly backend = 'postgres' as const;
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }

  async init(): Promise<void> {
    for (const file of ['001_init.sql', '002_client_container_and_migration.sql']) {
      const migrationPath = path.resolve(process.cwd(), 'server/ig-avatar-pipeline/migrations', file);
      const sql = fs.readFileSync(migrationPath, 'utf8');
      await this.pool.query(sql);
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async upsertClient(client: { id: string; name: string; email?: string | null }): Promise<ClientContainerRecord> {
    const res = await this.pool.query<ClientContainerRecord>(
      `INSERT INTO clients (id, name, email)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         email = COALESCE(EXCLUDED.email, clients.email),
         updated_at = NOW()
       RETURNING *`,
      [client.id, client.name, client.email ?? null],
    );
    return res.rows[0];
  }

  async getClientById(id: string): Promise<ClientContainerRecord | null> {
    const res = await this.pool.query<ClientContainerRecord>('SELECT * FROM clients WHERE id = $1 LIMIT 1', [id]);
    return res.rows[0] || null;
  }

  async listClients(): Promise<ClientContainerRecord[]> {
    const res = await this.pool.query<ClientContainerRecord>('SELECT * FROM clients ORDER BY created_at DESC');
    return res.rows;
  }

  async saveMigrationBackup(runId: string, snapshot: unknown): Promise<void> {
    await this.pool.query(
      'INSERT INTO migration_backups (migration_run_id, snapshot_json) VALUES ($1, $2::jsonb)',
      [runId, JSON.stringify(snapshot)],
    );
  }

  async addMigrationAuditLog(entry: Omit<MigrationAuditLogRecord, 'id' | 'created_at'>): Promise<MigrationAuditLogRecord> {
    const res = await this.pool.query<MigrationAuditLogRecord>(
      `INSERT INTO migration_audit_logs (migration_run_id, legacy_record_id, legacy_source, profile_id, client_id, action, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        entry.migration_run_id,
        entry.legacy_record_id,
        entry.legacy_source,
        entry.profile_id ?? null,
        entry.client_id ?? null,
        entry.action,
        entry.details ?? null,
      ],
    );
    return res.rows[0];
  }

  async listMigrationAuditLogs(limit = 50): Promise<MigrationAuditLogRecord[]> {
    const res = await this.pool.query<MigrationAuditLogRecord>(
      'SELECT * FROM migration_audit_logs ORDER BY created_at DESC LIMIT $1',
      [Math.min(200, Math.max(1, limit))],
    );
    return res.rows;
  }

  async upsertProfile(
    username: string,
    profileUrl: string,
    nextRefreshAt: string | null = null,
  ): Promise<{ profile: InstagramProfileRecord; created: boolean }> {
    const existing = await this.getProfileByUsername(username);
    if (existing) {
      return { profile: existing, created: false };
    }
    const res = await this.pool.query<InstagramProfileRecord>(
      `INSERT INTO instagram_profiles (username, profile_url, status, next_refresh_at)
       VALUES ($1, $2, 'pending', $3)
       ON CONFLICT (username) DO UPDATE SET updated_at = NOW()
       RETURNING *`,
      [username, profileUrl, nextRefreshAt],
    );
    return { profile: res.rows[0], created: true };
  }

  async getProfileById(id: string): Promise<InstagramProfileRecord | null> {
    const res = await this.pool.query<InstagramProfileRecord>(
      'SELECT * FROM instagram_profiles WHERE id = $1 LIMIT 1',
      [id],
    );
    return res.rows[0] || null;
  }

  async getProfileByUsername(username: string): Promise<InstagramProfileRecord | null> {
    const res = await this.pool.query<InstagramProfileRecord>(
      'SELECT * FROM instagram_profiles WHERE username = $1 LIMIT 1',
      [username],
    );
    return res.rows[0] || null;
  }

  async listProfiles(params: ListProfilesParams): Promise<ListProfilesResult> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;
    const filters: string[] = [];
    const values: unknown[] = [];

    if (params.status && params.status !== 'all') {
      values.push(params.status);
      filters.push(`status = $${values.length}`);
    }
    if (params.clientId?.trim()) {
      values.push(params.clientId.trim());
      filters.push(`client_id = $${values.length}`);
    }
    if (params.migrationStatus && params.migrationStatus !== 'all') {
      values.push(params.migrationStatus);
      filters.push(`migration_status = $${values.length}`);
    }
    if (params.search?.trim()) {
      values.push(`%${params.search.trim().toLowerCase()}%`);
      filters.push(`LOWER(username) LIKE $${values.length}`);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const countRes = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM instagram_profiles ${where}`,
      values,
    );
    const listValues = [...values, limit, offset];
    const listRes = await this.pool.query<InstagramProfileRecord>(
      `SELECT * FROM instagram_profiles ${where} ORDER BY updated_at DESC LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
      listValues,
    );
    return {
      items: listRes.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      limit,
    };
  }

  async listDueProfiles(limit = 50): Promise<InstagramProfileRecord[]> {
    const res = await this.pool.query<InstagramProfileRecord>(
      `SELECT * FROM instagram_profiles
       WHERE status IN ('pending', 'expired')
          OR (status = 'active' AND next_refresh_at IS NOT NULL AND next_refresh_at <= NOW())
       ORDER BY next_refresh_at ASC NULLS FIRST
       LIMIT $1`,
      [limit],
    );
    return res.rows;
  }

  async updateProfile(id: string, patch: Partial<InstagramProfileRecord>): Promise<InstagramProfileRecord | null> {
    const allowed: Array<keyof InstagramProfileRecord> = [
      'client_id',
      'instagram_platform_id',
      'image_url',
      'local_image_ref',
      'storage_url',
      'status',
      'migration_status',
      'legacy_record_id',
      'legacy_source',
      'suggested_client_id',
      'suggested_reason',
      'last_fetched_at',
      'next_refresh_at',
      'last_error',
    ];
    const sets: string[] = ['updated_at = NOW()'];
    const values: unknown[] = [];
    for (const key of allowed) {
      if (key in patch) {
        values.push(patch[key] ?? null);
        sets.push(`${key} = $${values.length}`);
      }
    }
    values.push(id);
    const res = await this.pool.query<InstagramProfileRecord>(
      `UPDATE instagram_profiles SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    return res.rows[0] || null;
  }

  async addImageHistory(entry: Omit<ProfileImageHistoryRecord, 'id' | 'fetched_at'>): Promise<ProfileImageHistoryRecord> {
    const res = await this.pool.query<ProfileImageHistoryRecord>(
      `INSERT INTO profile_image_history (profile_id, image_url, storage_url, image_hash)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [entry.profile_id, entry.image_url, entry.storage_url, entry.image_hash],
    );
    return res.rows[0];
  }

  async getImageHistory(profileId: string, limit = 10): Promise<ProfileImageHistoryRecord[]> {
    const res = await this.pool.query<ProfileImageHistoryRecord>(
      'SELECT * FROM profile_image_history WHERE profile_id = $1 ORDER BY fetched_at DESC LIMIT $2',
      [profileId, limit],
    );
    return res.rows;
  }

  async addFetchLog(entry: Omit<FetchLogRecord, 'id' | 'created_at'>): Promise<FetchLogRecord> {
    const res = await this.pool.query<FetchLogRecord>(
      `INSERT INTO fetch_logs (profile_id, status, error_message, response_time)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [entry.profile_id, entry.status, entry.error_message ?? null, entry.response_time],
    );
    return res.rows[0];
  }

  async listFetchLogs(params?: { profileId?: string; status?: FetchLogStatus; limit?: number }): Promise<FetchLogRecord[]> {
    const filters: string[] = [];
    const values: unknown[] = [];
    if (params?.profileId) {
      values.push(params.profileId);
      filters.push(`profile_id = $${values.length}`);
    }
    if (params?.status) {
      values.push(params.status);
      filters.push(`status = $${values.length}`);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    values.push(Math.min(200, Math.max(1, params?.limit || 30)));
    const res = await this.pool.query<FetchLogRecord>(
      `SELECT * FROM fetch_logs ${where} ORDER BY created_at DESC LIMIT $${values.length}`,
      values,
    );
    return res.rows;
  }

  async createRefreshJob(profileId: string, status: RefreshJobStatus = 'queued', retryCount = 0): Promise<RefreshJobRecord> {
    const res = await this.pool.query<RefreshJobRecord>(
      `INSERT INTO refresh_jobs (profile_id, status, retry_count) VALUES ($1, $2, $3) RETURNING *`,
      [profileId, status, retryCount],
    );
    return res.rows[0];
  }

  async updateRefreshJob(id: string, patch: Partial<RefreshJobRecord>): Promise<RefreshJobRecord | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const key of ['status', 'retry_count', 'completed_at'] as const) {
      if (key in patch) {
        values.push(patch[key] ?? null);
        sets.push(`${key} = $${values.length}`);
      }
    }
    if (sets.length === 0) return null;
    values.push(id);
    const res = await this.pool.query<RefreshJobRecord>(
      `UPDATE refresh_jobs SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    return res.rows[0] || null;
  }

  async getStatsSummary(): Promise<PipelineStatsSummary> {
    const [profilesRes, jobsRes] = await Promise.all([
      this.pool.query<{
        total: string;
        active: string;
        failed: string;
        expired: string;
        rate_limited: string;
        last_refresh: string | null;
      }>(
        `SELECT
           COUNT(*)::text AS total,
           COUNT(*) FILTER (WHERE status = 'active')::text AS active,
           COUNT(*) FILTER (WHERE status = 'failed')::text AS failed,
           COUNT(*) FILTER (WHERE status = 'expired')::text AS expired,
           COUNT(*) FILTER (WHERE status = 'rate_limited')::text AS rate_limited,
           MAX(last_fetched_at)::text AS last_refresh
         FROM instagram_profiles`,
      ),
      this.pool.query<{ pending: string }>(
        `SELECT COUNT(*)::text AS pending FROM refresh_jobs WHERE status IN ('queued', 'active')`,
      ),
    ]);
    const p = profilesRes.rows[0];
    return {
      totalProfiles: Number(p?.total || 0),
      activeImages: Number(p?.active || 0),
      failedProfiles: Number(p?.failed || 0),
      pendingJobs: Number(jobsRes.rows[0]?.pending || 0),
      expiredOrUnavailable: Number(p?.expired || 0),
      rateLimitedProfiles: Number(p?.rate_limited || 0),
      lastSuccessfulRefresh: p?.last_refresh || null,
    };
  }
}

export class MemoryPipelineRepository implements PipelineRepository {
  readonly backend = 'memory' as const;
  private clients = new Map<string, ClientContainerRecord>();
  private profiles = new Map<string, InstagramProfileRecord>();
  private history: ProfileImageHistoryRecord[] = [];
  private logs: FetchLogRecord[] = [];
  private jobs = new Map<string, RefreshJobRecord>();
  private backups: Array<{ runId: string; snapshot: unknown; createdAt: string }> = [];
  private auditLogs: MigrationAuditLogRecord[] = [];

  async init(): Promise<void> {}
  async ping(): Promise<boolean> { return true; }
  async close(): Promise<void> {}

  async upsertClient(client: { id: string; name: string; email?: string | null }): Promise<ClientContainerRecord> {
    const existing = this.clients.get(client.id);
    const now = new Date().toISOString();
    const rec: ClientContainerRecord = {
      id: client.id,
      name: client.name,
      email: client.email ?? existing?.email ?? null,
      created_at: existing?.created_at || now,
      updated_at: now,
    };
    this.clients.set(rec.id, rec);
    return rec;
  }

  async getClientById(id: string): Promise<ClientContainerRecord | null> {
    return this.clients.get(id) || null;
  }

  async listClients(): Promise<ClientContainerRecord[]> {
    return Array.from(this.clients.values()).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async saveMigrationBackup(runId: string, snapshot: unknown): Promise<void> {
    this.backups.push({ runId, snapshot, createdAt: new Date().toISOString() });
  }

  async addMigrationAuditLog(entry: Omit<MigrationAuditLogRecord, 'id' | 'created_at'>): Promise<MigrationAuditLogRecord> {
    const rec: MigrationAuditLogRecord = {
      ...entry,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.auditLogs.unshift(rec);
    return rec;
  }

  async listMigrationAuditLogs(limit = 50): Promise<MigrationAuditLogRecord[]> {
    return this.auditLogs.slice(0, Math.min(200, Math.max(1, limit)));
  }

  async upsertProfile(
    username: string,
    profileUrl: string,
    nextRefreshAt: string | null = null,
  ): Promise<{ profile: InstagramProfileRecord; created: boolean }> {
    const existing = await this.getProfileByUsername(username);
    if (existing) return { profile: existing, created: false };
    const now = new Date().toISOString();
    const record: InstagramProfileRecord = {
      id: crypto.randomUUID(),
      client_id: null,
      username,
      profile_url: profileUrl,
      instagram_platform_id: null,
      image_url: null,
      local_image_ref: null,
      storage_url: null,
      status: 'pending',
      migration_status: 'migrated',
      legacy_record_id: null,
      legacy_source: null,
      suggested_client_id: null,
      suggested_reason: null,
      last_fetched_at: null,
      next_refresh_at: nextRefreshAt,
      last_error: null,
      created_at: now,
      updated_at: now,
    };
    this.profiles.set(record.id, record);
    return { profile: record, created: true };
  }

  async getProfileById(id: string): Promise<InstagramProfileRecord | null> {
    return this.profiles.get(id) || null;
  }

  async getProfileByUsername(username: string): Promise<InstagramProfileRecord | null> {
    for (const p of this.profiles.values()) {
      if (p.username === username) return p;
    }
    return null;
  }

  async listProfiles(params: ListProfilesParams): Promise<ListProfilesResult> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const q = params.search?.trim().toLowerCase() || '';
    const filtered = Array.from(this.profiles.values())
      .filter((p) => (!params.status || params.status === 'all' || p.status === params.status))
      .filter((p) => (!params.clientId?.trim() || p.client_id === params.clientId.trim()))
      .filter((p) => (!params.migrationStatus || params.migrationStatus === 'all' || p.migration_status === params.migrationStatus))
      .filter((p) => (!q || p.username.toLowerCase().includes(q)))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const start = (page - 1) * limit;
    return {
      items: filtered.slice(start, start + limit),
      total: filtered.length,
      page,
      limit,
    };
  }

  async listDueProfiles(limit = 50): Promise<InstagramProfileRecord[]> {
    const now = Date.now();
    return Array.from(this.profiles.values())
      .filter(
        (p) =>
          p.status === 'pending' ||
          p.status === 'expired' ||
          (p.status === 'active' && p.next_refresh_at && Date.parse(p.next_refresh_at) <= now),
      )
      .slice(0, limit);
  }

  async updateProfile(id: string, patch: Partial<InstagramProfileRecord>): Promise<InstagramProfileRecord | null> {
    const curr = this.profiles.get(id);
    if (!curr) return null;
    const next: InstagramProfileRecord = {
      ...curr,
      ...patch,
      id: curr.id,
      updated_at: new Date().toISOString(),
    };
    this.profiles.set(id, next);
    return next;
  }

  async addImageHistory(entry: Omit<ProfileImageHistoryRecord, 'id' | 'fetched_at'>): Promise<ProfileImageHistoryRecord> {
    const rec: ProfileImageHistoryRecord = {
      ...entry,
      id: crypto.randomUUID(),
      fetched_at: new Date().toISOString(),
    };
    this.history.unshift(rec);
    return rec;
  }

  async getImageHistory(profileId: string, limit = 10): Promise<ProfileImageHistoryRecord[]> {
    return this.history.filter((h) => h.profile_id === profileId).slice(0, limit);
  }

  async addFetchLog(entry: Omit<FetchLogRecord, 'id' | 'created_at'>): Promise<FetchLogRecord> {
    const rec: FetchLogRecord = {
      ...entry,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    this.logs.unshift(rec);
    return rec;
  }

  async listFetchLogs(params?: { profileId?: string; status?: FetchLogStatus; limit?: number }): Promise<FetchLogRecord[]> {
    return this.logs
      .filter((l) => (!params?.profileId || l.profile_id === params.profileId))
      .filter((l) => (!params?.status || l.status === params.status))
      .slice(0, Math.min(200, Math.max(1, params?.limit || 30)));
  }

  async createRefreshJob(profileId: string, status: RefreshJobStatus = 'queued', retryCount = 0): Promise<RefreshJobRecord> {
    const rec: RefreshJobRecord = {
      id: crypto.randomUUID(),
      profile_id: profileId,
      status,
      retry_count: retryCount,
      scheduled_at: new Date().toISOString(),
      completed_at: null,
    };
    this.jobs.set(rec.id, rec);
    return rec;
  }

  async updateRefreshJob(id: string, patch: Partial<RefreshJobRecord>): Promise<RefreshJobRecord | null> {
    const curr = this.jobs.get(id);
    if (!curr) return null;
    const next = { ...curr, ...patch, id: curr.id };
    this.jobs.set(id, next);
    return next;
  }

  async getStatsSummary(): Promise<PipelineStatsSummary> {
    const all = Array.from(this.profiles.values());
    const lastRefresh = all
      .map((p) => p.last_fetched_at)
      .filter((v): v is string => Boolean(v))
      .sort()
      .pop() || null;
    return {
      totalProfiles: all.length,
      activeImages: all.filter((p) => p.status === 'active').length,
      failedProfiles: all.filter((p) => p.status === 'failed').length,
      pendingJobs: Array.from(this.jobs.values()).filter((j) => j.status === 'queued' || j.status === 'active').length,
      expiredOrUnavailable: all.filter((p) => p.status === 'expired').length,
      rateLimitedProfiles: all.filter((p) => p.status === 'rate_limited').length,
      lastSuccessfulRefresh: lastRefresh,
    };
  }
}
