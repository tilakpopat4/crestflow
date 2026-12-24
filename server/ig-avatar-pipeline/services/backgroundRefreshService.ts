import { Queue, Worker, type Job } from 'bullmq';
import type Redis from 'ioredis';
import type { PipelineConfig } from '../config';
import { logPipeline } from '../logger';
import type { PipelineRepository } from '../repository';
import type { QueueMetrics } from '../types';
import type { ProfileImageService } from './profileImageService';

export interface RefreshJobPayload {
  profileId: string;
  jobRecordId: string;
  priority?: number;
}

const QUEUE_NAME = 'ig-profile-refresh';
const DLQ_NAME = 'ig-profile-refresh-dlq';

/**
 * BullMQ + Redis background job processor with exponential backoff + jitter,
 * permanent-error non-retry rules, dead-letter queue, and in-memory dev fallback.
 */
export class BackgroundRefreshService {
  private queue: Queue<RefreshJobPayload> | null = null;
  private dlq: Queue<RefreshJobPayload & { reason: string }> | null = null;
  private worker: Worker<RefreshJobPayload> | null = null;
  private schedulerTimer: NodeJS.Timeout | null = null;

  private memoryQueue: Array<RefreshJobPayload & { attempts: number; runAt: number }> = [];
  private memoryActive = 0;
  private memoryCompleted = 0;
  private memoryFailed = 0;
  private memoryDeadLetter = 0;
  private memoryTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly config: PipelineConfig,
    private readonly repo: PipelineRepository,
    private readonly imageService: ProfileImageService,
    private readonly redis: Redis | null = null,
  ) {}

  async start(): Promise<void> {
    if (this.redis) {
      const connection = this.redis.duplicate({ maxRetriesPerRequest: null });
      this.queue = new Queue<RefreshJobPayload>(QUEUE_NAME, { connection });
      this.dlq = new Queue<RefreshJobPayload & { reason: string }>(DLQ_NAME, { connection });

      this.worker = new Worker<RefreshJobPayload>(
        QUEUE_NAME,
        async (job: Job<RefreshJobPayload>) => {
          await this.processJob(job.data, job.attemptsMade);
        },
        {
          connection,
          concurrency: this.config.queueConcurrency,
        },
      );

      this.worker.on('failed', async (job, err) => {
        if (!job) return;
        const exhausted = job.attemptsMade >= this.config.maxRetries;
        if (exhausted && this.dlq) {
          await this.dlq.add('dead-letter', { ...job.data, reason: err.message });
          await this.repo.updateRefreshJob(job.data.jobRecordId, {
            status: 'dead_letter',
            retry_count: job.attemptsMade,
            completed_at: new Date().toISOString(),
          });
        }
      });
    } else {
      this.memoryTimer = setInterval(() => {
        void this.drainMemoryQueue();
      }, 150);
    }

    this.schedulerTimer = setInterval(() => {
      void this.enqueueDueProfiles();
    }, Math.min(this.config.refreshIntervalMs, 15 * 60 * 1000));
  }

  async stop(): Promise<void> {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    if (this.memoryTimer) clearInterval(this.memoryTimer);
    await this.worker?.close();
    await this.queue?.close();
    await this.dlq?.close();
  }

  async enqueueRefresh(profileId: string, priority = 5): Promise<string> {
    const jobRecord = await this.repo.createRefreshJob(profileId, 'queued', 0);

    if (this.queue) {
      await this.queue.add(
        'refresh',
        { profileId, jobRecordId: jobRecord.id, priority },
        {
          priority,
          attempts: this.config.maxRetries,
          backoff: {
            type: 'exponential',
            delay: 2000 + Math.floor(Math.random() * 500),
          },
          removeOnComplete: 500,
          removeOnFail: 500,
        },
      );
      return jobRecord.id;
    }

    this.memoryQueue.push({
      profileId,
      jobRecordId: jobRecord.id,
      priority,
      attempts: 0,
      runAt: Date.now(),
    });
    this.memoryQueue.sort((a, b) => (a.priority || 5) - (b.priority || 5));
    void this.drainMemoryQueue();
    return jobRecord.id;
  }

  async enqueueDueProfiles(): Promise<number> {
    const due = await this.repo.listDueProfiles(50);
    for (const p of due) {
      await this.enqueueRefresh(p.id, 10);
    }
    return due.length;
  }

  async getMetrics(): Promise<QueueMetrics> {
    if (this.queue && this.dlq) {
      const [counts, dlqCounts] = await Promise.all([
        this.queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
        this.dlq.getJobCounts('waiting', 'delayed'),
      ]);
      return {
        mode: 'bullmq-redis',
        waiting: counts.waiting || 0,
        active: counts.active || 0,
        completed: counts.completed || 0,
        failed: counts.failed || 0,
        delayed: counts.delayed || 0,
        deadLetter: (dlqCounts.waiting || 0) + (dlqCounts.delayed || 0),
      };
    }

    return {
      mode: 'in-memory',
      waiting: this.memoryQueue.length,
      active: this.memoryActive,
      completed: this.memoryCompleted,
      failed: this.memoryFailed,
      delayed: 0,
      deadLetter: this.memoryDeadLetter,
    };
  }

  private async processJob(payload: RefreshJobPayload, attemptsMade: number): Promise<void> {
    await this.repo.updateRefreshJob(payload.jobRecordId, {
      status: 'active',
      retry_count: attemptsMade,
    });

    const result = await this.imageService.refreshProfile(payload.profileId);

    if (result.outcome === 'updated' || result.outcome === 'deduplicated_hash') {
      await this.repo.updateRefreshJob(payload.jobRecordId, {
        status: 'completed',
        completed_at: new Date().toISOString(),
      });
      return;
    }

    // Never retry permanent errors (401/403/404) or rate-limit denials.
    if (result.errorKind === 'permanent' || result.errorKind === 'rate_limited') {
      await this.repo.updateRefreshJob(payload.jobRecordId, {
        status: 'skipped',
        completed_at: new Date().toISOString(),
      });
      return;
    }

    throw new Error(result.profile.last_error || 'Transient refresh failure');
  }

  private async drainMemoryQueue(): Promise<void> {
    if (this.memoryActive >= this.config.queueConcurrency) return;
    const now = Date.now();
    const idx = this.memoryQueue.findIndex((item) => item.runAt <= now);
    if (idx === -1) return;

    const item = this.memoryQueue.splice(idx, 1)[0];
    this.memoryActive += 1;

    try {
      await this.processJob(item, item.attempts);
      this.memoryCompleted += 1;
    } catch (err) {
      item.attempts += 1;
      if (item.attempts < this.config.maxRetries) {
        const baseDelay = 250 * 2 ** (item.attempts - 1);
        const jitter = Math.floor(Math.random() * 150);
        item.runAt = Date.now() + baseDelay + jitter;
        this.memoryQueue.push(item);
        await this.repo.updateRefreshJob(item.jobRecordId, {
          status: 'queued',
          retry_count: item.attempts,
        });
      } else {
        this.memoryFailed += 1;
        this.memoryDeadLetter += 1;
        await this.repo.updateRefreshJob(item.jobRecordId, {
          status: 'dead_letter',
          retry_count: item.attempts,
          completed_at: new Date().toISOString(),
        });
        logPipeline('error', 'job_dead_letter', {
          profileId: item.profileId,
          jobRecordId: item.jobRecordId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    } finally {
      this.memoryActive -= 1;
    }
  }
}
