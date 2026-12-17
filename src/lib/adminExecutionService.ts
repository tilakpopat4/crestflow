import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { handleFirestoreError, OperationType } from './firestoreError';

export type AdminAuditAction =
  | 'whitelist_add'
  | 'whitelist_bulk_add'
  | 'whitelist_remove'
  | 'user_block'
  | 'user_unblock'
  | 'admin_add'
  | 'admin_remove'
  | 'task_create'
  | 'task_update'
  | 'task_delete'
  | 'ai_toggle'
  | 'subscription_grant'
  | 'subscription_revoke';

export type AdminTaskCategory = 'access' | 'billing' | 'moderation' | 'content' | 'ops';
export type AdminTaskPriority = 'low' | 'normal' | 'urgent';
export type AdminTaskStatus = 'pending' | 'in_progress' | 'completed';

export interface AdminAuditLogEntry {
  id: string;
  action: AdminAuditAction;
  target: string;
  details: string;
  actorUid: string;
  actorEmail: string;
  status: 'success' | 'partial' | 'failed';
  affectedCount: number;
  createdAt: Timestamp | null;
}

export interface AdminTaskItem {
  id: string;
  title: string;
  notes: string;
  category: AdminTaskCategory;
  priority: AdminTaskPriority;
  status: AdminTaskStatus;
  targetEmail: string;
  createdByUid: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MAX_BULK_WHITELIST_BATCH = 25;
export const ADMIN_FIELD_LIMITS = {
  targetMax: 200,
  detailsMax: 1000,
  emailMax: 200,
  taskTitleMax: 200,
  taskNotesMax: 1000,
  reasonMax: 300,
} as const;

function createSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const candidate = `${prefix}_${Date.now()}_${rand}`;
  return VALID_ID_REGEX.test(candidate) ? candidate.slice(0, 128) : `${prefix}_${Date.now()}`;
}

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function requireSignedInAdmin(): { uid: string; email: string } {
  const user = auth.currentUser;
  if (!user || !user.uid || !user.email) {
    throw new Error('You must be signed in with a verified admin account.');
  }
  return { uid: user.uid, email: user.email.trim().toLowerCase().slice(0, ADMIN_FIELD_LIMITS.emailMax) };
}

/**
 * Parses and validates a newline/comma/semicolon-separated list of emails.
 */
export function parseBulkEmails(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw
    .split(/[\n,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const unique = Array.from(new Set(tokens));
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const email of unique) {
    if (email.length <= ADMIN_FIELD_LIMITS.emailMax && EMAIL_REGEX.test(email)) {
      valid.push(email);
    } else {
      invalid.push(email);
    }
  }
  return { valid, invalid };
}

/**
 * Persists a structured execution record into `admin_audit_logs`.
 */
export async function logAdminAudit(params: {
  action: AdminAuditAction;
  target: string;
  details: string;
  status?: 'success' | 'partial' | 'failed';
  affectedCount?: number;
}): Promise<void> {
  const actor = requireSignedInAdmin();
  const id = createSafeDocId('audit');
  const path = `admin_audit_logs/${id}`;
  try {
    await setDoc(doc(db, 'admin_audit_logs', id), {
      id,
      action: params.action,
      target: clampString(params.target || 'platform', ADMIN_FIELD_LIMITS.targetMax),
      details: clampString(params.details || 'Executed admin operation', ADMIN_FIELD_LIMITS.detailsMax),
      actorUid: actor.uid,
      actorEmail: actor.email,
      status: params.status || 'success',
      affectedCount: Math.max(0, Math.min(1000, Math.floor(params.affectedCount ?? 1))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Atomically whitelists up to 25 freelancer emails in a single Firestore batch
 * and appends a matching record to `admin_audit_logs`.
 */
export async function executeBulkWhitelist(
  emails: string[],
  reason: string,
): Promise<{ processed: number }> {
  const actor = requireSignedInAdmin();
  const cleanEmails = Array.from(
    new Set(
      emails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.length <= ADMIN_FIELD_LIMITS.emailMax && EMAIL_REGEX.test(e)),
    ),
  ).slice(0, MAX_BULK_WHITELIST_BATCH);

  if (cleanEmails.length === 0) {
    throw new Error('Provide at least one valid email address.');
  }

  const safeReason = clampString(reason || 'Batch VIP approval', ADMIN_FIELD_LIMITS.reasonMax);
  const now = Date.now();
  const auditId = createSafeDocId('audit');

  try {
    const batch = writeBatch(db);
    for (const email of cleanEmails) {
      batch.set(doc(db, 'subscription_whitelist', email), {
        email,
        reason: safeReason,
        createdAt: now,
      });
    }
    batch.set(doc(db, 'admin_audit_logs', auditId), {
      id: auditId,
      action: cleanEmails.length === 1 ? 'whitelist_add' : 'whitelist_bulk_add',
      target: cleanEmails.length === 1 ? cleanEmails[0] : `${cleanEmails.length} emails`,
      details: clampString(`${safeReason}: ${cleanEmails.join(', ')}`, ADMIN_FIELD_LIMITS.detailsMax),
      actorUid: actor.uid,
      actorEmail: actor.email,
      status: 'success',
      affectedCount: cleanEmails.length,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { processed: cleanEmails.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'subscription_whitelist');
  }
}

/**
 * Grants or revokes VIP whitelist access for a single email and records the audit entry.
 */
export async function executeToggleWhitelist(
  email: string,
  shouldWhitelist: boolean,
  reason = 'Quick Execute VIP grant',
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > ADMIN_FIELD_LIMITS.emailMax || !EMAIL_REGEX.test(cleanEmail)) {
    throw new Error('A valid email address is required.');
  }
  const path = `subscription_whitelist/${cleanEmail}`;
  try {
    if (shouldWhitelist) {
      await setDoc(doc(db, 'subscription_whitelist', cleanEmail), {
        email: cleanEmail,
        reason: clampString(reason, ADMIN_FIELD_LIMITS.reasonMax),
        createdAt: Date.now(),
      });
      await logAdminAudit({
        action: 'whitelist_add',
        target: cleanEmail,
        details: clampString(reason, ADMIN_FIELD_LIMITS.detailsMax),
        affectedCount: 1,
      });
    } else {
      await deleteDoc(doc(db, 'subscription_whitelist', cleanEmail));
      await logAdminAudit({
        action: 'whitelist_remove',
        target: cleanEmail,
        details: 'Revoked VIP whitelist access via Quick Execute',
        affectedCount: 1,
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      shouldWhitelist ? OperationType.WRITE : OperationType.DELETE,
      path,
    );
  }
}

/**
 * Blocks or unblocks a user UID in `blocked_users` and logs the execution.
 */
export async function executeToggleBlockUser(
  userId: string,
  email: string,
  shouldBlock: boolean,
): Promise<void> {
  const cleanUid = userId.trim();
  if (!cleanUid || !VALID_ID_REGEX.test(cleanUid) || cleanUid.length > 128) {
    throw new Error('Invalid user UID format.');
  }
  const path = `blocked_users/${cleanUid}`;
  try {
    if (shouldBlock) {
      await setDoc(doc(db, 'blocked_users', cleanUid), {
        blockedAt: Date.now(),
      });
    } else {
      await deleteDoc(doc(db, 'blocked_users', cleanUid));
    }
    await logAdminAudit({
      action: shouldBlock ? 'user_block' : 'user_unblock',
      target: clampString(email || cleanUid, ADMIN_FIELD_LIMITS.targetMax),
      details: shouldBlock ? `Blocked UID ${cleanUid}` : `Restored access for UID ${cleanUid}`,
      affectedCount: 1,
    });
  } catch (error) {
    handleFirestoreError(error, shouldBlock ? OperationType.WRITE : OperationType.DELETE, path);
  }
}

/**
 * Creates a tracked operational task in `admin_tasks`.
 */
export async function createAdminTask(input: {
  title: string;
  notes?: string;
  category: AdminTaskCategory;
  priority: AdminTaskPriority;
  targetEmail?: string;
}): Promise<string> {
  const actor = requireSignedInAdmin();
  const title = clampString(input.title, ADMIN_FIELD_LIMITS.taskTitleMax);
  if (!title) throw new Error('Task title is required.');

  const id = createSafeDocId('task');
  const path = `admin_tasks/${id}`;
  try {
    await setDoc(doc(db, 'admin_tasks', id), {
      id,
      title,
      notes: clampString(input.notes || '', ADMIN_FIELD_LIMITS.taskNotesMax),
      category: input.category,
      priority: input.priority,
      status: 'pending' as AdminTaskStatus,
      targetEmail: clampString((input.targetEmail || '').toLowerCase(), ADMIN_FIELD_LIMITS.emailMax),
      createdByUid: actor.uid,
      createdByEmail: actor.email,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAudit({
      action: 'task_create',
      target: title,
      details: `Queued ${input.priority} priority ${input.category} task`,
      affectedCount: 1,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Advances or updates an admin task's status.
 */
export async function updateAdminTaskStatus(
  taskId: string,
  title: string,
  status: AdminTaskStatus,
): Promise<void> {
  if (!VALID_ID_REGEX.test(taskId)) throw new Error('Invalid task ID.');
  const path = `admin_tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'admin_tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAdminAudit({
      action: 'task_update',
      target: clampString(title, ADMIN_FIELD_LIMITS.targetMax),
      details: `Updated operational task status to ${status}`,
      affectedCount: 1,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Deletes an admin task from `admin_tasks`.
 */
export async function deleteAdminTask(taskId: string, title: string): Promise<void> {
  if (!VALID_ID_REGEX.test(taskId)) throw new Error('Invalid task ID.');
  const path = `admin_tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'admin_tasks', taskId));
    await logAdminAudit({
      action: 'task_delete',
      target: clampString(title, ADMIN_FIELD_LIMITS.targetMax),
      details: 'Removed operational task from queue',
      affectedCount: 1,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Grants 30-day or Lifetime Pro entitlement directly in Firestore and appends an audit log.
 */
export async function executeAdminEntitlementGrant(
  userId: string,
  targetLabel: string,
  grantLifetime: boolean,
  grantMode?: 'monthly' | 'lifetime' | 'trial',
): Promise<void> {
  const actor = requireSignedInAdmin();
  const cleanUid = userId.trim();
  if (!cleanUid || !VALID_ID_REGEX.test(cleanUid) || cleanUid.length > 128) {
    throw new Error('Invalid user UID format.');
  }
  const mode = grantMode || (grantLifetime ? 'lifetime' : 'monthly');
  const validUntilMs =
    mode === 'lifetime'
      ? Date.parse('2099-12-31T23:59:59.000Z')
      : mode === 'trial'
        ? Date.now() + 7 * 24 * 60 * 60 * 1000
        : Date.now() + 30 * 24 * 60 * 60 * 1000;
  const auditId = createSafeDocId('audit');
  const path = `entitlements/${cleanUid}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'entitlements', cleanUid), {
      userId: cleanUid,
      status: mode === 'trial' ? 'trialing' : 'active',
      plan: mode === 'lifetime' ? 'lifetime' : mode === 'trial' ? 'pro_trial' : 'pro_monthly',
      billingCycle: mode === 'lifetime' ? 'lifetime' : mode === 'trial' ? 'trial' : 'monthly',
      validUntil: Timestamp.fromMillis(validUntilMs),
      ...(mode === 'trial' ? { trialStartedAt: serverTimestamp() } : {}),
      trialUsed: true,
      duePayment: false,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_audit_logs', auditId), {
      id: auditId,
      action: 'subscription_grant',
      target: clampString(targetLabel || cleanUid, ADMIN_FIELD_LIMITS.targetMax),
      details:
        mode === 'lifetime'
          ? `Granted Lifetime Pro entitlement to ${cleanUid}`
          : mode === 'trial'
            ? `Granted 7-day trial entitlement to ${cleanUid}`
            : `Granted 30-day Pro entitlement to ${cleanUid}`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      status: 'success',
      affectedCount: 1,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Revokes an entitlement directly in Firestore (sets status to expired) and appends an audit log.
 */
export async function executeAdminEntitlementRevoke(
  userId: string,
  targetLabel: string,
): Promise<void> {
  const actor = requireSignedInAdmin();
  const cleanUid = userId.trim();
  if (!cleanUid || !VALID_ID_REGEX.test(cleanUid) || cleanUid.length > 128) {
    throw new Error('Invalid user UID format.');
  }
  const auditId = createSafeDocId('audit');
  const path = `entitlements/${cleanUid}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'entitlements', cleanUid), {
      userId: cleanUid,
      status: 'expired',
      plan: 'none',
      billingCycle: 'none',
      validUntil: Timestamp.fromMillis(Date.now() - 1000),
      trialUsed: true,
      duePayment: false,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'admin_audit_logs', auditId), {
      id: auditId,
      action: 'subscription_revoke',
      target: clampString(targetLabel || cleanUid, ADMIN_FIELD_LIMITS.targetMax),
      details: `Revoked active entitlement for ${cleanUid}`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      status: 'success',
      affectedCount: 1,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Generates a CSV string from admin audit logs for offline record-keeping.
 */
export function buildAuditLogsCsv(logs: AdminAuditLogEntry[]): string {
  const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const header = ['Timestamp', 'Action', 'Target', 'Status', 'Affected', 'Actor Email', 'Details'];
  const rows = logs.map((entry) => [
    entry.createdAt?.toDate ? entry.createdAt.toDate().toISOString() : '',
    entry.action,
    entry.target,
    entry.status,
    entry.affectedCount,
    entry.actorEmail,
    entry.details,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
}
