export interface PipelineConfig {
  postgresUrl: string;
  redisUrl: string;
  r2Endpoint: string;
  r2Bucket: string;
  r2AccessKeyId: string;
  r2SecretAccessKey: string;
  cdnBaseUrl: string;
  instagramAccessToken: string;
  instagramGraphBaseUrl: string;
  refreshIntervalMs: number;
  queueConcurrency: number;
  maxRetries: number;
  apiRateLimitPerMinute: number;
  instagramQuotaPerHour: number;
  adminApiKey: string;
  localCacheDir: string;
}

export function loadPipelineConfig(): PipelineConfig {
  const num = (key: string, fallback: number): number => {
    const raw = Number(process.env[key]);
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  };

  return {
    postgresUrl: (process.env.DATABASE_URL || '').trim(),
    redisUrl: (process.env.REDIS_URL || '').trim(),
    r2Endpoint: (process.env.R2_ENDPOINT || '').trim(),
    r2Bucket: (process.env.R2_BUCKET || 'crestflow-ig-avatars').trim(),
    r2AccessKeyId: (process.env.R2_ACCESS_KEY_ID || '').trim(),
    r2SecretAccessKey: (process.env.R2_SECRET_ACCESS_KEY || '').trim(),
    cdnBaseUrl: (process.env.IG_AVATAR_CDN_URL || '').trim().replace(/\/+$/, ''),
    instagramAccessToken: (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim(),
    instagramGraphBaseUrl: (process.env.INSTAGRAM_GRAPH_BASE_URL || 'https://graph.instagram.com').trim().replace(/\/+$/, ''),
    refreshIntervalMs: num('IG_REFRESH_INTERVAL_MS', 24 * 60 * 60 * 1000),
    queueConcurrency: num('IG_QUEUE_CONCURRENCY', 4),
    maxRetries: num('IG_QUEUE_MAX_RETRIES', 3),
    apiRateLimitPerMinute: num('IG_API_RATE_LIMIT_PER_MIN', 120),
    instagramQuotaPerHour: num('IG_UPSTREAM_QUOTA_PER_HOUR', 200),
    adminApiKey: (process.env.IG_PIPELINE_ADMIN_KEY || '').trim(),
    localCacheDir: (process.env.IG_LOCAL_CACHE_DIR || 'data/ig-avatar-cache').trim(),
  };
}
