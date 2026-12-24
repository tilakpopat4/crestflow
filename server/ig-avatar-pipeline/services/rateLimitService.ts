import type Redis from 'ioredis';

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

/**
 * Sliding-window rate limiter & upstream quota tracker backed by Redis with automatic
 * in-memory fallback when Redis is unavailable.
 */
export class RateLimitService {
  private memoryBuckets = new Map<string, { count: number; resetAtMs: number }>();

  constructor(private readonly redis: Redis | null = null) {}

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitCheckResult> {
    const now = Date.now();
    if (this.redis) {
      try {
        const redisKey = `ig:rl:${key}`;
        const count = await this.redis.incr(redisKey);
        if (count === 1) {
          await this.redis.pexpire(redisKey, windowMs);
        }
        const ttl = await this.redis.pttl(redisKey);
        const resetAtMs = now + (ttl > 0 ? ttl : windowMs);
        const allowed = count <= limit;
        return {
          allowed,
          remaining: Math.max(0, limit - count),
          resetAtMs,
          retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAtMs - now) / 1000)),
        };
      } catch {
        // Fall through to in-memory limiter if Redis momentarily disconnects.
      }
    }

    const bucket = this.memoryBuckets.get(key);
    if (!bucket || bucket.resetAtMs <= now) {
      const resetAtMs = now + windowMs;
      this.memoryBuckets.set(key, { count: 1, resetAtMs });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        resetAtMs,
        retryAfterSeconds: 0,
      };
    }

    bucket.count += 1;
    const allowed = bucket.count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - bucket.count),
      resetAtMs: bucket.resetAtMs,
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((bucket.resetAtMs - now) / 1000)),
    };
  }
}
