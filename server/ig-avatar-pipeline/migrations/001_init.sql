-- Instagram Profile Picture Fetching & Delivery System
-- Migration 001: Core tables, indexes, and constraints

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS instagram_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(64) NOT NULL,
  profile_url TEXT NOT NULL,
  image_url TEXT,
  storage_url TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'fetching', 'active', 'expired', 'failed', 'rate_limited')),
  last_fetched_at TIMESTAMPTZ,
  next_refresh_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_instagram_profiles_username UNIQUE (username)
);

CREATE INDEX IF NOT EXISTS idx_instagram_profiles_status ON instagram_profiles (status);
CREATE INDEX IF NOT EXISTS idx_instagram_profiles_next_refresh ON instagram_profiles (next_refresh_at)
  WHERE next_refresh_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_instagram_profiles_updated_at ON instagram_profiles (updated_at DESC);

CREATE TABLE IF NOT EXISTS profile_image_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES instagram_profiles(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_url TEXT NOT NULL,
  image_hash VARCHAR(64) NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profile_image_history_profile_fetched
  ON profile_image_history (profile_id, fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_image_history_hash
  ON profile_image_history (image_hash);

CREATE TABLE IF NOT EXISTS fetch_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES instagram_profiles(id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL CHECK (status IN ('success', 'failed', 'rate_limited', 'permanent_error', 'stale_fallback')),
  error_message TEXT,
  response_time INTEGER NOT NULL DEFAULT 0 CHECK (response_time >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fetch_logs_profile_created ON fetch_logs (profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fetch_logs_status_created ON fetch_logs (status, created_at DESC);

CREATE TABLE IF NOT EXISTS refresh_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES instagram_profiles(id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'active', 'completed', 'failed', 'dead_letter', 'skipped')),
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_refresh_jobs_profile_scheduled ON refresh_jobs (profile_id, scheduled_at DESC);
CREATE INDEX IF NOT EXISTS idx_refresh_jobs_status_scheduled ON refresh_jobs (status, scheduled_at DESC);
