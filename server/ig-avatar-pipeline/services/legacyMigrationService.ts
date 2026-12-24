import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { logPipeline } from '../logger';
import type { PipelineRepository } from '../repository';
import type { ClientContainerRecord, InstagramProfileRecord, MigrationReport } from '../types';
import type { ProfileValidationService } from './profileValidationService';

export interface LegacyClientInput {
  id: string;
  name: string;
  email?: string;
  instagram?: string;
  logoUrl?: string;
  createdAt?: number;
  subClients?: Array<{
    id: string;
    name: string;
    instagram?: string;
    logoUrl?: string;
  }>;
}

export interface LegacyFeaturedClientInput {
  id: string;
  clientId?: string;
  name: string;
  email?: string;
  socialUrl?: string;
  avatarUrl?: string;
}

export interface LegacyServiceRequestInput {
  id: string;
  clientId?: string;
  clientName?: string;
  contactEmail?: string;
  instagram?: string;
  clientPhotoUrl?: string;
  status?: string;
  createdAt?: number;
}

export interface LegacyDiscoveryPayload {
  clients?: LegacyClientInput[];
  featuredClients?: LegacyFeaturedClientInput[];
  serviceRequests?: LegacyServiceRequestInput[];
}

interface DiscoveredLegacyItem {
  legacyRecordId: string;
  legacySource: 'clients' | 'sub_clients' | 'featured_clients' | 'service_requests';
  rawInstagram?: string;
  existingImageUrl?: string | null;
  localImageRef?: string | null;
  verifiedClientId: string | null;
  suggestedClientId: string | null;
  suggestedReason: string | null;
  createdAtIso?: string;
}

/**
 * Zero-data-loss legacy Instagram migration service.
 * - Strictly makes ZERO external Instagram API calls.
 * - Never matches clients by name alone.
 * - Creates a full JSON + repository backup before mutating anything.
 * - Idempotent across repeated runs.
 */
export class LegacyMigrationService {
  private lastReport: MigrationReport | null = null;

  constructor(
    private readonly repo: PipelineRepository,
    private readonly validation: ProfileValidationService,
    private readonly backupDir = 'data/ig-avatar-backups',
  ) {}

  getLastReport(): MigrationReport | null {
    return this.lastReport;
  }

  async runMigration(payload: LegacyDiscoveryPayload): Promise<MigrationReport> {
    const runId = crypto.randomUUID();
    const startedAt = new Date().toISOString();

    // 1. Pre-migration full backup (existing repo state + incoming legacy payload)
    const existingProfiles = await this.repo.listProfiles({ page: 1, limit: 10000 });
    const existingClients = await this.repo.listClients();
    const backupSnapshot = {
      runId,
      createdAt: startedAt,
      existingClients,
      existingProfiles: existingProfiles.items,
      legacyPayload: payload,
    };

    const backupDirAbs = path.resolve(process.cwd(), this.backupDir);
    await fs.mkdir(backupDirAbs, { recursive: true });
    const backupPath = path.join(backupDirAbs, `ig-migration-backup-${runId}.json`);
    await fs.writeFile(backupPath, JSON.stringify(backupSnapshot, null, 2), 'utf8');
    await this.repo.saveMigrationBackup(runId, backupSnapshot);

    // 2. Register authoritative Client Containers from payload.clients
    const clientsById = new Map<string, ClientContainerRecord>();
    const clientsByEmail = new Map<string, ClientContainerRecord[]>();

    for (const c of existingClients) {
      clientsById.set(c.id, c);
      if (c.email) {
        const key = c.email.trim().toLowerCase();
        clientsByEmail.set(key, [...(clientsByEmail.get(key) || []), c]);
      }
    }

    for (const c of payload.clients || []) {
      if (!c.id?.trim()) continue;
      const saved = await this.repo.upsertClient({
        id: c.id.trim(),
        name: (c.name || 'Unnamed Client').trim(),
        email: c.email?.trim().toLowerCase() || null,
      });
      clientsById.set(saved.id, saved);
      if (saved.email) {
        const key = saved.email.trim().toLowerCase();
        const list = (clientsByEmail.get(key) || []).filter((x) => x.id !== saved.id);
        clientsByEmail.set(key, [...list, saved]);
      }
    }

    // 3. Discover legacy Instagram records across all sources (never guessing by name)
    const discovered: DiscoveredLegacyItem[] = [];

    for (const c of payload.clients || []) {
      if (c.instagram !== undefined && c.instagram !== '') {
        discovered.push({
          legacyRecordId: c.id,
          legacySource: 'clients',
          rawInstagram: c.instagram,
          existingImageUrl: c.logoUrl || null,
          localImageRef: c.logoUrl?.startsWith('data:image/') ? c.logoUrl : null,
          verifiedClientId: c.id,
          suggestedClientId: null,
          suggestedReason: null,
          createdAtIso: c.createdAt ? new Date(c.createdAt).toISOString() : undefined,
        });
      }
      for (const sc of c.subClients || []) {
        if (sc.instagram !== undefined && sc.instagram !== '') {
          discovered.push({
            legacyRecordId: sc.id,
            legacySource: 'sub_clients',
            rawInstagram: sc.instagram,
            existingImageUrl: sc.logoUrl || null,
            localImageRef: sc.logoUrl?.startsWith('data:image/') ? sc.logoUrl : null,
            verifiedClientId: c.id,
            suggestedClientId: null,
            suggestedReason: null,
          });
        }
      }
    }

    for (const fc of payload.featuredClients || []) {
      if (!fc.socialUrl && !fc.avatarUrl) continue;
      let verifiedClientId: string | null = null;
      let suggestedClientId: string | null = null;
      let suggestedReason: string | null = null;

      if (fc.clientId && clientsById.has(fc.clientId)) {
        verifiedClientId = fc.clientId;
      } else if (fc.id && clientsById.has(fc.id)) {
        verifiedClientId = fc.id;
      } else if (fc.email) {
        const emailMatches = clientsByEmail.get(fc.email.trim().toLowerCase()) || [];
        if (emailMatches.length === 1) {
          verifiedClientId = emailMatches[0].id;
        } else if (emailMatches.length > 1) {
          suggestedClientId = emailMatches[0].id;
          suggestedReason = 'Multiple clients share this email; manual confirmation required';
        }
      }

      discovered.push({
        legacyRecordId: fc.id,
        legacySource: 'featured_clients',
        rawInstagram: fc.socialUrl,
        existingImageUrl: fc.avatarUrl || null,
        localImageRef: fc.avatarUrl?.startsWith('data:image/') ? fc.avatarUrl : null,
        verifiedClientId,
        suggestedClientId,
        suggestedReason,
      });
    }

    for (const sr of payload.serviceRequests || []) {
      if (!sr.instagram) continue;
      let verifiedClientId: string | null = null;
      let suggestedClientId: string | null = null;
      let suggestedReason: string | null = null;

      if (sr.clientId && clientsById.has(sr.clientId)) {
        verifiedClientId = sr.clientId;
      } else if (sr.contactEmail) {
        const emailMatches = clientsByEmail.get(sr.contactEmail.trim().toLowerCase()) || [];
        if (emailMatches.length === 1) {
          verifiedClientId = emailMatches[0].id;
        } else if (emailMatches.length > 1) {
          suggestedClientId = emailMatches[0].id;
          suggestedReason = 'Multiple clients share contactEmail; manual confirmation required';
        }
      }

      discovered.push({
        legacyRecordId: sr.id,
        legacySource: 'service_requests',
        rawInstagram: sr.instagram,
        existingImageUrl: sr.clientPhotoUrl || null,
        localImageRef: sr.clientPhotoUrl?.startsWith('data:image/') ? sr.clientPhotoUrl : null,
        verifiedClientId,
        suggestedClientId,
        suggestedReason,
        createdAtIso: sr.createdAt ? new Date(sr.createdAt).toISOString() : undefined,
      });
    }

    // 4. Transactional / idempotent migration
    let successfullyMigrated = 0;
    let duplicates = 0;
    let unassigned = 0;
    let missingData = 0;
    let conflicts = 0;
    let failures = 0;

    for (const item of discovered) {
      try {
        if (!item.rawInstagram?.trim()) {
          missingData += 1;
          await this.repo.addMigrationAuditLog({
            migration_run_id: runId,
            legacy_record_id: item.legacyRecordId,
            legacy_source: item.legacySource,
            profile_id: null,
            client_id: item.verifiedClientId,
            action: 'missing_data',
            details: 'Empty Instagram handle/URL',
          });
          continue;
        }

        const validated = this.validation.validateAndExtract(item.rawInstagram);
        if (!validated.ok) {
          missingData += 1;
          await this.repo.addMigrationAuditLog({
            migration_run_id: runId,
            legacy_record_id: item.legacyRecordId,
            legacy_source: item.legacySource,
            profile_id: null,
            client_id: item.verifiedClientId,
            action: 'invalid_instagram',
            details: validated.reason,
          });
          continue;
        }

        const { username, profileUrl } = validated.data;
        const existing = await this.repo.getProfileByUsername(username);

        if (existing) {
          // Conflict check: existing profile already owned by a DIFFERENT verified client
          if (
            existing.client_id &&
            item.verifiedClientId &&
            existing.client_id !== item.verifiedClientId
          ) {
            conflicts += 1;
            await this.repo.updateProfile(existing.id, {
              migration_status: 'conflict',
              suggested_client_id: item.verifiedClientId,
              suggested_reason: `Conflicting ownership: existing ${existing.client_id} vs ${item.legacySource}:${item.verifiedClientId}`,
            });
            await this.repo.addMigrationAuditLog({
              migration_run_id: runId,
              legacy_record_id: item.legacyRecordId,
              legacy_source: item.legacySource,
              profile_id: existing.id,
              client_id: item.verifiedClientId,
              action: 'conflict',
              details: `Owned by ${existing.client_id}, also claimed by ${item.verifiedClientId}`,
            });
            continue;
          }

          // Upgrade unassigned -> migrated if we now have a verified client
          if (!existing.client_id && item.verifiedClientId) {
            await this.repo.updateProfile(existing.id, {
              client_id: item.verifiedClientId,
              migration_status: 'migrated',
              image_url: existing.image_url || item.existingImageUrl || null,
              local_image_ref: existing.local_image_ref || item.localImageRef || null,
            });
            successfullyMigrated += 1;
            await this.repo.addMigrationAuditLog({
              migration_run_id: runId,
              legacy_record_id: item.legacyRecordId,
              legacy_source: item.legacySource,
              profile_id: existing.id,
              client_id: item.verifiedClientId,
              action: 'linked_existing',
              details: `Linked existing @${username} to client ${item.verifiedClientId}`,
            });
            continue;
          }

          duplicates += 1;
          await this.repo.addMigrationAuditLog({
            migration_run_id: runId,
            legacy_record_id: item.legacyRecordId,
            legacy_source: item.legacySource,
            profile_id: existing.id,
            client_id: existing.client_id,
            action: 'duplicate_skipped',
            details: `Idempotent skip for @${username}`,
          });
          continue;
        }

        const { profile } = await this.repo.upsertProfile(username, profileUrl, null);
        const migrationStatus = item.verifiedClientId ? 'migrated' : 'unassigned';
        await this.repo.updateProfile(profile.id, {
          client_id: item.verifiedClientId,
          image_url: item.existingImageUrl || null,
          local_image_ref: item.localImageRef || null,
          storage_url: item.localImageRef || item.existingImageUrl || null,
          status: item.localImageRef || item.existingImageUrl ? 'active' : 'pending',
          migration_status: migrationStatus,
          legacy_record_id: item.legacyRecordId,
          legacy_source: item.legacySource,
          suggested_client_id: item.suggestedClientId,
          suggested_reason: item.suggestedReason,
        });

        if (item.verifiedClientId) {
          successfullyMigrated += 1;
        } else {
          unassigned += 1;
        }

        await this.repo.addMigrationAuditLog({
          migration_run_id: runId,
          legacy_record_id: item.legacyRecordId,
          legacy_source: item.legacySource,
          profile_id: profile.id,
          client_id: item.verifiedClientId,
          action: migrationStatus,
          details: `Created @${username} (${migrationStatus})`,
        });
      } catch (err) {
        failures += 1;
        logPipeline('error', 'legacy_migration_item_failed', {
          legacyRecordId: item.legacyRecordId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const report: MigrationReport = {
      runId,
      startedAt,
      completedAt: new Date().toISOString(),
      backupPath,
      totalDiscovered: discovered.length,
      successfullyMigrated,
      duplicates,
      unassigned,
      missingData,
      conflicts,
      failures,
    };
    this.lastReport = report;
    logPipeline('info', 'legacy_migration_completed', { ...report });
    return report;
  }

  async assignProfileToClient(
    profileId: string,
    clientId: string,
    confirmed: boolean,
  ): Promise<InstagramProfileRecord> {
    if (!confirmed) {
      throw new Error('Explicit confirmation is required before changing profile client ownership.');
    }
    const client = await this.repo.getClientById(clientId);
    if (!client) {
      throw new Error(`Target Client Container not found: ${clientId}`);
    }
    const profile = await this.repo.getProfileById(profileId);
    if (!profile) {
      throw new Error(`Instagram profile not found: ${profileId}`);
    }

    const updated = (await this.repo.updateProfile(profileId, {
      client_id: client.id,
      migration_status: 'migrated',
      suggested_client_id: null,
      suggested_reason: null,
    }))!;

    await this.repo.addMigrationAuditLog({
      migration_run_id: crypto.randomUUID(),
      legacy_record_id: profile.legacy_record_id || profile.id,
      legacy_source: profile.legacy_source || 'manual_assignment',
      profile_id: profile.id,
      client_id: client.id,
      action: 'manual_assign',
      details: `Administrator assigned @${profile.username} to client ${client.id} (${client.name})`,
    });

    return updated;
  }
}
