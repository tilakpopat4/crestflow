import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type { PipelineConfig } from './config';
import { logPipeline } from './logger';
import type { PipelineRepository } from './repository';
import type { BackgroundRefreshService } from './services/backgroundRefreshService';
import type { ImageCacheService } from './services/imageCacheService';
import type { LegacyMigrationService } from './services/legacyMigrationService';
import type { ProfileImageService } from './services/profileImageService';
import type { ProfileValidationService } from './services/profileValidationService';
import type { RateLimitService } from './services/rateLimitService';
import type { ProfileStatus } from './types';

export interface PipelineRouterDeps {
  config: PipelineConfig;
  repo: PipelineRepository;
  validation: ProfileValidationService;
  imageService: ProfileImageService;
  cache: ImageCacheService;
  refresh: BackgroundRefreshService;
  rateLimit: RateLimitService;
  migration: LegacyMigrationService;
  redisPing: () => Promise<boolean>;
}

const VALID_STATUS_FILTER = new Set<string>([
  'all',
  'pending',
  'fetching',
  'active',
  'expired',
  'failed',
  'rate_limited',
]);

export function createPipelineRouter(deps: PipelineRouterDeps): Router {
  const router = express.Router();
  router.use('/api', express.json({ limit: '2mb' }));

  const applyRateLimit = async (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rl = await deps.rateLimit.consume(`api:${ip}`, deps.config.apiRateLimitPerMinute, 60_000);
    res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSeconds));
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return;
    }
    next();
  };

  const requireAdminAuth = (req: Request, res: Response, next: NextFunction) => {
    const configuredKey = deps.config.adminApiKey;
    if (!configuredKey) {
      next();
      return;
    }
    const headerKey = String(req.headers['x-admin-key'] || '').trim();
    const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (headerKey !== configuredKey && bearer !== configuredKey) {
      res.status(401).json({ error: 'Unauthorized: invalid or missing pipeline admin credentials.' });
      return;
    }
    next();
  };

  router.use('/api', applyRateLimit);

  // Public health check
  router.get('/api/health', async (_req: Request, res: Response) => {
    const [pgOk, redisOk, queue] = await Promise.all([
      deps.repo.ping(),
      deps.redisPing(),
      deps.refresh.getMetrics(),
    ]);
    res.status(pgOk ? 200 : 503).json({
      ok: pgOk,
      database: { backend: deps.repo.backend, connected: pgOk },
      redis: { configured: Boolean(deps.config.redisUrl), connected: redisOk },
      storage: { mode: deps.cache.storageMode },
      queue,
      timestamp: new Date().toISOString(),
    });
  });

  // Public CDN/backend image delivery endpoint (never contacts Instagram from frontend)
  router.get('/api/profiles/:id/image', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const delivered = await deps.imageService.resolveImageForDelivery(id);
      if (!delivered) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      res.setHeader('Content-Type', delivered.contentType);
      res.setHeader('Cache-Control', delivered.cacheControl);
      res.setHeader('X-Avatar-Source', delivered.source);
      res.status(200).send(delivered.body);
    } catch (err) {
      logPipeline('error', 'image_delivery_error', { error: err instanceof Error ? err.message : String(err) });
      res.status(500).json({ error: 'Failed to serve profile image.' });
    }
  });

  // Protected management & bulk endpoints
  router.post('/api/profiles/import', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const parsed = deps.validation.parseBulkImport(req.body || {});
      const createdIds: string[] = [];
      const existingIds: string[] = [];

      for (const item of parsed.valid) {
        const { profile, created } = await deps.repo.upsertProfile(item.username, item.profileUrl);
        if (created) {
          createdIds.push(profile.id);
          await deps.refresh.enqueueRefresh(profile.id, 5);
        } else {
          existingIds.push(profile.id);
        }
      }

      res.status(202).json({
        success: true,
        imported: createdIds.length,
        existing: existingIds.length,
        duplicatesRemoved: parsed.duplicatesRemoved,
        invalidCount: parsed.invalid.length,
        invalid: parsed.invalid.slice(0, 25),
        queuedJobIds: createdIds,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Bulk import failed.' });
    }
  });

  router.post('/api/profiles', requireAdminAuth, async (req: Request, res: Response) => {
    const raw = String(req.body?.profileUrl || req.body?.profile_url || req.body?.username || req.body?.url || '').trim();
    const check = deps.validation.validateAndExtract(raw);
    if (!check.ok) {
      res.status(400).json({ error: check.reason });
      return;
    }
    const { profile, created } = await deps.repo.upsertProfile(check.data.username, check.data.profileUrl);
    let jobId: string | null = null;
    if (created || req.body?.refreshImmediately === true) {
      jobId = await deps.refresh.enqueueRefresh(profile.id, 1);
    }
    res.status(created ? 201 : 200).json({ success: true, created, profile, jobId });
  });

  router.get('/api/profiles', requireAdminAuth, async (req: Request, res: Response) => {
    const statusRaw = String(req.query.status || 'all').toLowerCase();
    const status = (VALID_STATUS_FILTER.has(statusRaw) ? statusRaw : 'all') as ProfileStatus | 'all';
    const clientId = String(req.query.clientId || '').trim() || undefined;
    const migrationStatusRaw = String(req.query.migrationStatus || 'all').toLowerCase();
    const search = String(req.query.search || '').trim();
    const page = Number(req.query.page || 1) || 1;
    const limit = Number(req.query.limit || 20) || 20;

    const [result, summary] = await Promise.all([
      deps.repo.listProfiles({
        status,
        clientId,
        migrationStatus: (['migrated', 'unassigned', 'conflict', 'missing_data', 'duplicate'].includes(migrationStatusRaw)
          ? migrationStatusRaw
          : 'all') as any,
        search,
        page,
        limit,
      }),
      deps.repo.getStatsSummary(),
    ]);
    res.status(200).json({ ...result, summary });
  });

  router.get('/api/clients', requireAdminAuth, async (_req: Request, res: Response) => {
    const clients = await deps.repo.listClients();
    res.status(200).json({ items: clients });
  });

  router.post('/api/clients', requireAdminAuth, async (req: Request, res: Response) => {
    const id = String(req.body?.id || '').trim();
    const name = String(req.body?.name || '').trim();
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : null;
    if (!id || !name) {
      res.status(400).json({ error: 'Both id and name are required for a Client Container.' });
      return;
    }
    const client = await deps.repo.upsertClient({ id, name, email });
    res.status(201).json({ success: true, client });
  });

  router.get('/api/profiles/unassigned', requireAdminAuth, async (_req: Request, res: Response) => {
    const [unassignedRes, conflictRes, clients, auditLogs] = await Promise.all([
      deps.repo.listProfiles({ migrationStatus: 'unassigned', page: 1, limit: 100 }),
      deps.repo.listProfiles({ migrationStatus: 'conflict', page: 1, limit: 100 }),
      deps.repo.listClients(),
      deps.repo.listMigrationAuditLogs(40),
    ]);
    res.status(200).json({
      items: [...conflictRes.items, ...unassignedRes.items],
      clients,
      report: deps.migration.getLastReport(),
      auditLogs,
    });
  });

  router.post('/api/profiles/:id/assign-client', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const clientId = String(req.body?.clientId || '').trim();
      const confirmed = req.body?.confirmed === true;
      const updated = await deps.migration.assignProfileToClient(id, clientId, confirmed);
      res.status(200).json({ success: true, profile: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Assignment failed.' });
    }
  });

  router.post('/api/migration/run', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const report = await deps.migration.runMigration(req.body || {});
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Migration failed.' });
    }
  });

  router.get('/api/migration/report', requireAdminAuth, async (_req: Request, res: Response) => {
    const auditLogs = await deps.repo.listMigrationAuditLogs(50);
    res.status(200).json({ report: deps.migration.getLastReport(), auditLogs });
  });

  router.get('/api/profiles/:id', requireAdminAuth, async (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const profile = await deps.repo.getProfileById(id);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const [history, logs] = await Promise.all([
      deps.repo.getImageHistory(id, 10),
      deps.repo.listFetchLogs({ profileId: id, limit: 20 }),
    ]);
    res.status(200).json({ profile, history, logs });
  });

  router.post('/api/profiles/:id/refresh', requireAdminAuth, async (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const profile = await deps.repo.getProfileById(id);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const jobId = await deps.refresh.enqueueRefresh(id, 1);
    res.status(202).json({ success: true, profileId: id, jobId });
  });

  router.post('/api/profiles/bulk-refresh', requireAdminAuth, async (req: Request, res: Response) => {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((v: unknown) => String(v || '').trim()).filter(Boolean)
      : [];
    const targetIds =
      ids.length > 0
        ? ids
        : (await deps.repo.listDueProfiles(100)).map((p) => p.id);

    const jobIds: string[] = [];
    for (const id of targetIds) {
      const profile = await deps.repo.getProfileById(id);
      if (profile) {
        jobIds.push(await deps.refresh.enqueueRefresh(id, 3));
      }
    }
    res.status(202).json({ success: true, queued: jobIds.length, jobIds });
  });

  router.get('/api/jobs/status', requireAdminAuth, async (_req: Request, res: Response) => {
    const [summary, queue, recentErrors] = await Promise.all([
      deps.repo.getStatsSummary(),
      deps.refresh.getMetrics(),
      deps.repo.listFetchLogs({ limit: 25 }),
    ]);
    res.status(200).json({
      summary,
      queue,
      recentErrors: recentErrors.filter((l) => l.status !== 'success'),
    });
  });

  return router;
}
