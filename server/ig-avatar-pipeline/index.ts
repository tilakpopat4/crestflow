import type { Router } from 'express';
import Redis from 'ioredis';
import { loadPipelineConfig, type PipelineConfig } from './config';
import { logPipeline } from './logger';
import { MemoryPipelineRepository, type PipelineRepository, PostgresPipelineRepository } from './repository';
import { createPipelineRouter } from './routes';
import { BackgroundRefreshService } from './services/backgroundRefreshService';
import { ImageCacheService } from './services/imageCacheService';
import { ImageFallbackService } from './services/imageFallbackService';
import { InstagramProfileService, type UpstreamFetcher } from './services/instagramProfileService';
import { LegacyMigrationService } from './services/legacyMigrationService';
import { type ImageDownloadFn, ProfileImageService } from './services/profileImageService';
import { ProfileValidationService } from './services/profileValidationService';
import { RateLimitService } from './services/rateLimitService';

export interface IgAvatarPipelineInstance {
  config: PipelineConfig;
  repo: PipelineRepository;
  validation: ProfileValidationService;
  imageService: ProfileImageService;
  cache: ImageCacheService;
  refresh: BackgroundRefreshService;
  rateLimit: RateLimitService;
  migration: LegacyMigrationService;
  router: Router;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface CreatePipelineOptions {
  config?: Partial<PipelineConfig>;
  repo?: PipelineRepository;
  customFetcher?: UpstreamFetcher;
  customDownloader?: ImageDownloadFn;
  disableRedis?: boolean;
}

export function createIgAvatarPipeline(options: CreatePipelineOptions = {}): IgAvatarPipelineInstance {
  const config: PipelineConfig = { ...loadPipelineConfig(), ...(options.config || {}) };

  let redis: Redis | null = null;
  if (!options.disableRedis && config.redisUrl) {
    redis = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 250, 5000),
      lazyConnect: true,
    });
    redis.on('error', (err) => {
      logPipeline('warn', 'redis_connection_error', { error: err.message });
    });
  }

  const repo: PipelineRepository =
    options.repo ||
    (config.postgresUrl
      ? new PostgresPipelineRepository(config.postgresUrl)
      : new MemoryPipelineRepository());

  const validation = new ProfileValidationService();
  const rateLimit = new RateLimitService(redis);
  const fallback = new ImageFallbackService();
  const cache = new ImageCacheService(config, redis);
  const instagram = new InstagramProfileService(config, options.customFetcher);
  const imageService = new ProfileImageService(
    config,
    repo,
    validation,
    instagram,
    cache,
    rateLimit,
    fallback,
    options.customDownloader,
  );
  const refresh = new BackgroundRefreshService(config, repo, imageService, redis);
  const migration = new LegacyMigrationService(repo, validation);

  const redisPing = async (): Promise<boolean> => {
    if (!redis) return false;
    try {
      return (await redis.ping()) === 'PONG';
    } catch {
      return false;
    }
  };

  const router = createPipelineRouter({
    config,
    repo,
    validation,
    imageService,
    cache,
    refresh,
    rateLimit,
    migration,
    redisPing,
  });

  return {
    config,
    repo,
    validation,
    imageService,
    cache,
    refresh,
    rateLimit,
    migration,
    router,
    async start() {
      await repo.init();
      if (redis) {
        await redis.connect().catch((err) => {
          logPipeline('warn', 'redis_initial_connect_failed', { error: String(err) });
        });
      }
      await refresh.start();
      logPipeline('info', 'pipeline_started', {
        database: repo.backend,
        storage: cache.storageMode,
        redisConfigured: Boolean(redis),
      });
    },
    async stop() {
      await refresh.stop();
      await repo.close();
      if (redis) await redis.quit().catch(() => {});
    },
  };
}
