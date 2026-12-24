export type ProfileStatus =
  | 'pending'
  | 'fetching'
  | 'active'
  | 'expired'
  | 'failed'
  | 'rate_limited';

export type FetchLogStatus =
  | 'success'
  | 'failed'
  | 'rate_limited'
  | 'permanent_error'
  | 'stale_fallback';

export type RefreshJobStatus =
  | 'queued'
  | 'active'
  | 'completed'
  | 'failed'
  | 'dead_letter'
  | 'skipped';

export type MigrationStatus =
  | 'migrated'
  | 'unassigned'
  | 'conflict'
  | 'missing_data'
  | 'duplicate';

export interface ClientContainerRecord {
  id: string;
  name: string;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface InstagramProfileRecord {
  id: string;
  client_id: string | null;
  username: string;
  profile_url: string;
  instagram_platform_id: string | null;
  image_url: string | null;
  local_image_ref: string | null;
  storage_url: string | null;
  status: ProfileStatus;
  migration_status: MigrationStatus;
  legacy_record_id: string | null;
  legacy_source: string | null;
  suggested_client_id: string | null;
  suggested_reason: string | null;
  last_fetched_at: string | null;
  next_refresh_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface MigrationAuditLogRecord {
  id: string;
  migration_run_id: string;
  legacy_record_id: string;
  legacy_source: string;
  profile_id: string | null;
  client_id: string | null;
  action: string;
  details: string | null;
  created_at: string;
}

export interface MigrationReport {
  runId: string;
  startedAt: string;
  completedAt: string;
  backupPath: string;
  totalDiscovered: number;
  successfullyMigrated: number;
  duplicates: number;
  unassigned: number;
  missingData: number;
  conflicts: number;
  failures: number;
}

export interface ProfileImageHistoryRecord {
  id: string;
  profile_id: string;
  image_url: string;
  storage_url: string;
  image_hash: string;
  fetched_at: string;
}

export interface FetchLogRecord {
  id: string;
  profile_id: string;
  status: FetchLogStatus;
  error_message: string | null;
  response_time: number;
  created_at: string;
}

export interface RefreshJobRecord {
  id: string;
  profile_id: string;
  status: RefreshJobStatus;
  retry_count: number;
  scheduled_at: string;
  completed_at: string | null;
}

export interface PipelineStatsSummary {
  totalProfiles: number;
  activeImages: number;
  failedProfiles: number;
  pendingJobs: number;
  expiredOrUnavailable: number;
  rateLimitedProfiles: number;
  lastSuccessfulRefresh: string | null;
}

export interface QueueMetrics {
  mode: 'bullmq-redis' | 'in-memory';
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  deadLetter: number;
}
