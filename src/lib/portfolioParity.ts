import { firebaseDatabaseId, firebaseProjectId } from '../firebase';

export interface FirebaseProjectMismatch {
  clientProjectId: string;
  serverProjectId: string;
  clientDatabaseId: string;
  serverDatabaseId: string;
}

export interface WorkerErrorBody {
  code?: string;
  error?: string;
  expectedProjectId?: string;
  firebaseProjectId?: string;
  firebaseDatabaseId?: string;
}

export class PortfolioProjectMismatchError extends Error {
  readonly mismatch: FirebaseProjectMismatch;

  constructor(mismatch: FirebaseProjectMismatch, customMessage?: string) {
    super(
      customMessage ||
        `Firebase project mismatch: this browser is using "${mismatch.clientProjectId}" (${mismatch.clientDatabaseId}), while the live API server is using "${mismatch.serverProjectId}" (${mismatch.serverDatabaseId}). Update the Worker FIREBASE_SERVICE_ACCOUNT secret to match so edits do not split across projects.`,
    );
    this.name = 'PortfolioProjectMismatchError';
    this.mismatch = mismatch;
  }
}

/**
 * Checks whether a Worker API response targets a different Firebase project or database than the browser client.
 */
export function detectFirebaseProjectMismatch(
  serverProjectId?: string,
  serverDatabaseId?: string,
  clientProj = firebaseProjectId,
  clientDb = firebaseDatabaseId,
): FirebaseProjectMismatch | null {
  const srvProj = typeof serverProjectId === 'string' ? serverProjectId.trim() : '';
  const srvDb =
    typeof serverDatabaseId === 'string' && serverDatabaseId.trim()
      ? serverDatabaseId.trim()
      : '(default)';
  if (!srvProj) return null;
  if (srvProj !== clientProj || srvDb !== clientDb) {
    return {
      clientProjectId: clientProj,
      serverProjectId: srvProj,
      clientDatabaseId: clientDb,
      serverDatabaseId: srvDb,
    };
  }
  return null;
}

/**
 * Returns true when running on the live production crestflow.space / crestflow.app origins.
 */
export function isProductionSiteOrigin(origin?: string): boolean {
  const resolved = origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return /^https:\/\/(www\.)?crestflow\.(space|app)$/i.test(resolved);
}

/**
 * Direct Firestore fallback is strictly prohibited on 401/403 (auth or cross-project mismatch)
 * and on production crestflow.space where the Worker API is canonical.
 */
export function isDirectFirestoreFallbackAllowed(status: number, origin?: string): boolean {
  if (status === 401 || status === 403) return false;
  if (isProductionSiteOrigin(origin)) return false;
  return status === 404;
}

/**
 * Converts a non-fallback Worker API failure into an explicit, actionable Error (never swallowing 401/403).
 */
export function throwWorkerApiError(
  status: number,
  json: WorkerErrorBody | null,
  fallbackMsg: string,
): never {
  if (json?.code === 'FIREBASE_PROJECT_MISMATCH' && json.expectedProjectId) {
    throw new PortfolioProjectMismatchError(
      {
        clientProjectId: firebaseProjectId,
        serverProjectId: json.expectedProjectId,
        clientDatabaseId: firebaseDatabaseId,
        serverDatabaseId: json.firebaseDatabaseId || '(default)',
      },
      json.error,
    );
  }
  if (status === 401) {
    throw new Error(
      json?.error ||
        'Your sign-in token was rejected by the API server. Verify your session and Firebase project configuration.',
    );
  }
  throw new Error(json?.error || fallbackMsg);
}

/**
 * Re-throws caught portfolio API errors when direct Firestore fallback is forbidden
 * (project mismatch, production origin, or non-network error).
 */
export function rethrowIfFallbackForbidden(err: unknown): void {
  if (err instanceof PortfolioProjectMismatchError) throw err;
  if (isProductionSiteOrigin() || (err instanceof Error && !err.message.toLowerCase().includes('fetch'))) {
    throw err;
  }
}
