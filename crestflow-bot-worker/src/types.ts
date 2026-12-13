/**
 * Type definitions for the Cloudflare Free Plan CrestFlow Guide Worker bindings and payloads.
 */

export interface VectorizeMatch {
  id: string;
  score: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface VectorizeIndexBinding {
  upsert: (
    vectors: Array<{
      id: string;
      values: number[];
      metadata?: Record<string, string | number | boolean>;
    }>
  ) => Promise<unknown>;
  query: (
    vector: number[],
    options?: {
      topK?: number;
      returnMetadata?: 'none' | 'indexed' | 'all';
      filter?: Record<string, unknown>;
    }
  ) => Promise<{ matches: VectorizeMatch[] }>;
}

export interface D1PreparedStatement {
  bind: (...values: unknown[]) => D1PreparedStatement;
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<{ success: boolean }>;
}

export interface D1DatabaseBinding {
  prepare: (query: string) => D1PreparedStatement;
  batch: (statements: D1PreparedStatement[]) => Promise<unknown[]>;
}

export interface WorkersAiBinding {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
}

export interface DurableObjectStubLike {
  fetch: (input: Request | string | URL, init?: RequestInit) => Promise<Response>;
}

export interface DurableObjectNamespaceLike {
  idFromName: (name: string) => unknown;
  get: (id: unknown) => DurableObjectStubLike;
}

export interface BotWorkerEnv {
  AI: WorkersAiBinding;
  VECTORIZE: VectorizeIndexBinding;
  DB: D1DatabaseBinding;
  LIVE_CHAT: DurableObjectNamespaceLike;

  NVIDIA_API_KEY?: string;
  NVIDIA_MODEL?: string;
  DEVELOPER_EMAIL?: string;

  GMAIL_CLIENT_ID?: string;
  GMAIL_CLIENT_SECRET?: string;
  GMAIL_REFRESH_TOKEN?: string;

  ADMIN_SEED_SECRET?: string;
  ALLOWED_ORIGINS?: string;
}

export interface ChatRequestBody {
  messages?: unknown;
  activeTab?: unknown;
  imageBase64?: unknown;
  userEmail?: unknown;
  sessionId?: unknown;
}
