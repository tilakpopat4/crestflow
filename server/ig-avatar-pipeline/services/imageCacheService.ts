import fs from 'node:fs/promises';
import path from 'node:path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type Redis from 'ioredis';
import type { PipelineConfig } from '../config';
import type { InstagramProfileRecord } from '../types';

export interface StoredImageObject {
  storageKey: string;
  storageUrl: string;
  contentType: string;
  bytes: number;
}

/**
 * Multi-tier cache:
 * L1: Redis metadata cache (with TTL + invalidation)
 * L2: Cloudflare R2 S3-compatible object storage (with local disk fallback)
 * L3: In-flight request deduplication map
 */
export class ImageCacheService {
  private s3: S3Client | null = null;
  private memoryMeta = new Map<string, { value: InstagramProfileRecord; expiresAt: number }>();
  private inFlight = new Map<string, Promise<unknown>>();

  constructor(
    private readonly config: PipelineConfig,
    private readonly redis: Redis | null = null,
  ) {
    if (config.r2Endpoint && config.r2AccessKeyId && config.r2SecretAccessKey) {
      this.s3 = new S3Client({
        region: 'auto',
        endpoint: config.r2Endpoint,
        credentials: {
          accessKeyId: config.r2AccessKeyId,
          secretAccessKey: config.r2SecretAccessKey,
        },
      });
    }
  }

  get storageMode(): 'r2' | 'local-disk' {
    return this.s3 ? 'r2' : 'local-disk';
  }

  buildDeliveryUrl(profileId: string, storageKey: string): string {
    if (this.config.cdnBaseUrl) {
      return `${this.config.cdnBaseUrl}/${storageKey}`;
    }
    return `/api/profiles/${encodeURIComponent(profileId)}/image`;
  }

  async dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;
    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  async getCachedProfileMeta(id: string): Promise<InstagramProfileRecord | null> {
    if (this.redis) {
      try {
        const raw = await this.redis.get(`ig:profile:${id}`);
        if (raw) return JSON.parse(raw) as InstagramProfileRecord;
      } catch {
        // Fallback to memory cache.
      }
    }
    const mem = this.memoryMeta.get(id);
    if (mem && mem.expiresAt > Date.now()) return mem.value;
    this.memoryMeta.delete(id);
    return null;
  }

  async setCachedProfileMeta(profile: InstagramProfileRecord, ttlSeconds = 300): Promise<void> {
    this.memoryMeta.set(profile.id, {
      value: profile,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    if (this.redis) {
      try {
        await this.redis.set(`ig:profile:${profile.id}`, JSON.stringify(profile), 'EX', ttlSeconds);
      } catch {
        // Ignore Redis write failure in degraded mode.
      }
    }
  }

  async invalidateProfileMeta(id: string): Promise<void> {
    this.memoryMeta.delete(id);
    if (this.redis) {
      try {
        await this.redis.del(`ig:profile:${id}`);
      } catch {
        // Ignore Redis delete failure.
      }
    }
  }

  async putObject(
    profileId: string,
    imageHash: string,
    body: Buffer,
    contentType: string,
  ): Promise<StoredImageObject> {
    const ext = contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg';
    const storageKey = `avatars/${profileId}/${imageHash.slice(0, 16)}.${ext}`;

    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.config.r2Bucket,
          Key: storageKey,
          Body: body,
          ContentType: contentType,
          CacheControl: 'public, max-age=86400, stale-while-revalidate=604800',
        }),
      );
    } else {
      const fullPath = path.resolve(process.cwd(), this.config.localCacheDir, storageKey);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, body);
      await fs.writeFile(`${fullPath}.meta.json`, JSON.stringify({ contentType }), 'utf8');
    }

    return {
      storageKey,
      storageUrl: this.buildDeliveryUrl(profileId, storageKey),
      contentType,
      bytes: body.length,
    };
  }

  async getObjectByProfileAndHash(
    profileId: string,
    imageHash: string,
  ): Promise<{ body: Buffer; contentType: string } | null> {
    const prefix = `avatars/${profileId}/${imageHash.slice(0, 16)}`;
    for (const ext of ['jpg', 'webp', 'png']) {
      const hit = await this.getObject(`${prefix}.${ext}`);
      if (hit) return hit;
    }
    return null;
  }

  async getObject(storageKey: string): Promise<{ body: Buffer; contentType: string } | null> {
    if (this.s3) {
      try {
        const res = await this.s3.send(
          new GetObjectCommand({ Bucket: this.config.r2Bucket, Key: storageKey }),
        );
        if (!res.Body) return null;
        const chunks: Uint8Array[] = [];
        for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
          chunks.push(chunk);
        }
        return {
          body: Buffer.concat(chunks),
          contentType: res.ContentType || 'image/jpeg',
        };
      } catch {
        return null;
      }
    }

    const fullPath = path.resolve(process.cwd(), this.config.localCacheDir, storageKey);
    try {
      const body = await fs.readFile(fullPath);
      let contentType = 'image/jpeg';
      try {
        const meta = JSON.parse(await fs.readFile(`${fullPath}.meta.json`, 'utf8')) as { contentType?: string };
        if (meta.contentType) contentType = meta.contentType;
      } catch {
        // Default to image/jpeg if meta file absent.
      }
      return { body, contentType };
    } catch {
      return null;
    }
  }
}
