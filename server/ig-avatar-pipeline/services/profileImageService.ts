import crypto from 'node:crypto';
import type { PipelineConfig } from '../config';
import { logPipeline } from '../logger';
import type { PipelineRepository } from '../repository';
import type { InstagramProfileRecord } from '../types';
import type { ImageCacheService } from './imageCacheService';
import type { ImageFallbackService } from './imageFallbackService';
import { type InstagramProfileService, UpstreamInstagramError } from './instagramProfileService';
import type { ProfileValidationService } from './profileValidationService';
import type { RateLimitService } from './rateLimitService';

export type ImageDownloadFn = (imageUrl: string) => Promise<{ body: Buffer; contentType: string }>;

export interface RefreshExecutionResult {
  profile: InstagramProfileRecord;
  outcome: 'updated' | 'deduplicated_hash' | 'rate_limited' | 'permanent_error' | 'transient_error';
  errorKind?: 'permanent' | 'rate_limited' | 'transient';
}

export class ProfileImageService {
  constructor(
    private readonly config: PipelineConfig,
    private readonly repo: PipelineRepository,
    private readonly validation: ProfileValidationService,
    private readonly instagram: InstagramProfileService,
    private readonly cache: ImageCacheService,
    private readonly rateLimit: RateLimitService,
    private readonly fallback: ImageFallbackService,
    private readonly customDownloader?: ImageDownloadFn,
  ) {}

  async refreshProfile(profileId: string): Promise<RefreshExecutionResult> {
    return this.cache.dedupe(`refresh:${profileId}`, async () => {
      const started = Date.now();
      const profile = await this.repo.getProfileById(profileId);
      if (!profile) {
        throw new Error(`Profile not found: ${profileId}`);
      }

      const quota = await this.rateLimit.consume(
        'instagram:upstream',
        this.config.instagramQuotaPerHour,
        60 * 60 * 1000,
      );
      if (!quota.allowed) {
        const nextRetry = new Date(quota.resetAtMs).toISOString();
        const updated = (await this.repo.updateProfile(profile.id, {
          status: 'rate_limited',
          next_refresh_at: nextRetry,
          last_error: `Upstream hourly quota exceeded; retry after ${quota.retryAfterSeconds}s`,
        }))!;
        await this.repo.addFetchLog({
          profile_id: profile.id,
          status: 'rate_limited',
          error_message: updated.last_error,
          response_time: Date.now() - started,
        });
        await this.cache.invalidateProfileMeta(profile.id);
        return { profile: updated, outcome: 'rate_limited', errorKind: 'rate_limited' };
      }

      await this.repo.updateProfile(profile.id, { status: 'fetching' });

      try {
        const meta = await this.instagram.fetchAuthorizedProfile(profile.username);
        const { body, contentType } = await this.downloadValidatedImage(meta.imageUrl);
        const imageHash = crypto.createHash('sha256').update(body).digest('hex');

        const existingHistory = await this.repo.getImageHistory(profile.id, 1);
        const latestHash = existingHistory[0]?.image_hash;

        let storageUrl = profile.storage_url;
        let outcome: RefreshExecutionResult['outcome'] = 'deduplicated_hash';

        if (!storageUrl || latestHash !== imageHash) {
          const stored = await this.cache.putObject(profile.id, imageHash, body, contentType);
          storageUrl = stored.storageUrl;
          await this.repo.addImageHistory({
            profile_id: profile.id,
            image_url: meta.imageUrl,
            storage_url: storageUrl,
            image_hash: imageHash,
          });
          outcome = 'updated';
        }

        const nowIso = new Date().toISOString();
        const nextRefreshIso = new Date(Date.now() + this.config.refreshIntervalMs).toISOString();
        const updated = (await this.repo.updateProfile(profile.id, {
          image_url: meta.imageUrl,
          storage_url: storageUrl,
          status: 'active',
          last_fetched_at: nowIso,
          next_refresh_at: nextRefreshIso,
          last_error: null,
        }))!;

        await this.repo.addFetchLog({
          profile_id: profile.id,
          status: 'success',
          error_message: null,
          response_time: Date.now() - started,
        });
        await this.cache.setCachedProfileMeta(updated);

        logPipeline('info', 'profile_refreshed', {
          profileId: profile.id,
          username: profile.username,
          outcome,
          responseTimeMs: Date.now() - started,
        });

        return { profile: updated, outcome };
      } catch (err) {
        const responseTime = Date.now() - started;
        const upstreamErr =
          err instanceof UpstreamInstagramError
            ? err
            : new UpstreamInstagramError(err instanceof Error ? err.message : String(err), 'transient');

        const nextStatus =
          upstreamErr.kind === 'rate_limited'
            ? 'rate_limited'
            : profile.storage_url
              ? 'expired'
              : 'failed';

        const updated = (await this.repo.updateProfile(profile.id, {
          status: nextStatus,
          last_error: upstreamErr.message,
        }))!;

        await this.repo.addFetchLog({
          profile_id: profile.id,
          status:
            upstreamErr.kind === 'rate_limited'
              ? 'rate_limited'
              : upstreamErr.kind === 'permanent'
                ? 'permanent_error'
                : 'failed',
          error_message: upstreamErr.message,
          response_time: responseTime,
        });
        await this.cache.invalidateProfileMeta(profile.id);

        logPipeline('warn', 'profile_refresh_failed', {
          profileId: profile.id,
          username: profile.username,
          kind: upstreamErr.kind,
          error: upstreamErr.message,
        });

        return {
          profile: updated,
          outcome:
            upstreamErr.kind === 'rate_limited'
              ? 'rate_limited'
              : upstreamErr.kind === 'permanent'
                ? 'permanent_error'
                : 'transient_error',
          errorKind: upstreamErr.kind,
        };
      }
    });
  }

  async resolveImageForDelivery(profileId: string): Promise<{
    body: Buffer;
    contentType: string;
    cacheControl: string;
    source: 'cdn_cache' | 'stale_fallback' | 'default_avatar';
  } | null> {
    const profile = (await this.cache.getCachedProfileMeta(profileId)) || (await this.repo.getProfileById(profileId));
    if (!profile) return null;

    const history = await this.repo.getImageHistory(profile.id, 1);
    const latest = history[0];
    if (latest) {
      const stored = await this.cache.getObjectByProfileAndHash(profile.id, latest.image_hash);
      if (stored) {
        const isStale = profile.status !== 'active';
        if (isStale) {
          await this.repo.addFetchLog({
            profile_id: profile.id,
            status: 'stale_fallback',
            error_message: profile.last_error,
            response_time: 0,
          });
        }
        return {
          body: stored.body,
          contentType: stored.contentType,
          cacheControl: isStale
            ? 'public, max-age=300, stale-while-revalidate=86400'
            : 'public, max-age=86400, stale-while-revalidate=604800',
          source: isStale ? 'stale_fallback' : 'cdn_cache',
        };
      }
    }

    return {
      body: this.fallback.generateDefaultSvgAvatar(profile.username),
      contentType: 'image/svg+xml',
      cacheControl: 'public, max-age=300',
      source: 'default_avatar',
    };
  }

  private async downloadValidatedImage(imageUrl: string): Promise<{ body: Buffer; contentType: string }> {
    if (this.customDownloader) {
      return this.customDownloader(imageUrl);
    }
    if (!this.validation.isSafeExternalImageUrl(imageUrl)) {
      throw new UpstreamInstagramError('Blocked unsafe external image URL (SSRF check).', 'permanent', 400);
    }
    const res = await fetch(imageUrl, { redirect: 'follow' });
    if (!res.ok) {
      throw new UpstreamInstagramError(
        `Image download failed with HTTP ${res.status}.`,
        res.status === 404 || res.status === 410 ? 'permanent' : 'transient',
        res.status,
      );
    }
    const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      throw new UpstreamInstagramError(`Invalid image MIME type: ${contentType || 'unknown'}`, 'permanent', 415);
    }
    const body = Buffer.from(await res.arrayBuffer());
    if (body.length === 0 || body.length > 5 * 1024 * 1024) {
      throw new UpstreamInstagramError('Image payload empty or exceeds 5MB limit.', 'permanent', 413);
    }
    return { body, contentType };
  }
}
