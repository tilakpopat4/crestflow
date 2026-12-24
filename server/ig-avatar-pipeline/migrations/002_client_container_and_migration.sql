-- Migration 002: Client Container ownership & Legacy Instagram ID migration (zero data loss)

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_email ON clients (LOWER(email)) WHERE email IS NOT NULL;

ALTER TABLE instagram_profiles
  ADD COLUMN IF NOT EXISTS client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS instagram_platform_id VARCHAR(128),
  ADD COLUMN IF NOT EXISTS local_image_ref TEXT,
  ADD COLUMN IF NOT EXISTS migration_status VARCHAR(32) NOT NULL DEFAULT 'migrated'
    CHECK (migration_status IN ('migrated', 'unassigned', 'conflict', 'missing_data', 'duplicate')),
  ADD COLUMN IF NOT EXISTS legacy_record_id TEXT,
  ADD COLUMN IF NOT EXISTS legacy_source TEXT,
  ADD COLUMN IF NOT EXISTS suggested_client_id TEXT,
  ADD COLUMN IF NOT EXISTS suggested_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_instagram_profiles_client_id ON instagram_profiles (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_instagram_profiles_migration_status ON instagram_profiles (migration_status);
CREATE INDEX IF NOT EXISTS idx_instagram_profiles_legacy_record ON instagram_profiles (legacy_record_id) WHERE legacy_record_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS migration_backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  migration_run_id UUID NOT NULL,
  snapshot_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS migration_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  migration_run_id UUID NOT NULL,
  legacy_record_id TEXT NOT NULL,
  legacy_source TEXT NOT NULL,
  profile_id UUID REFERENCES instagram_profiles(id) ON DELETE SET NULL,
  client_id TEXT,
  action VARCHAR(48) NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_migration_audit_run ON migration_audit_logs (migration_run_id, created_at DESC);
