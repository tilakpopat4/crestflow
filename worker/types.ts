/**
 * Cloudflare Worker environment bindings, pricing plan keys, and entitlement types.
 */

export type PlanKey = 'trial' | 'monthly' | 'quarterly' | 'yearly';
export type PaidPlanKey = 'monthly' | 'quarterly' | 'yearly';
export type EntitlementStatus = 'none' | 'trialing' | 'active' | 'grace' | 'expired' | 'suspended';

export interface R2UploadedObject {
  key: string;
  size: number;
  etag: string;
  httpEtag?: string;
  httpMetadata?: Record<string, string>;
  customMetadata?: Record<string, string>;
  writeHttpMetadata?: (headers: Headers) => void;
}

export interface R2ObjectBody extends R2UploadedObject {
  body: ReadableStream;
  arrayBuffer: () => Promise<ArrayBuffer>;
  text: () => Promise<string>;
  json: <T>() => Promise<T>;
  blob: () => Promise<Blob>;
}

export interface R2Bucket {
  get: (key: string, options?: any) => Promise<R2ObjectBody | null>;
  put: (
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
    options?: any
  ) => Promise<R2UploadedObject>;
  delete: (keys: string | string[]) => Promise<void>;
  head: (key: string) => Promise<R2UploadedObject | null>;
}

export interface KVNamespace {
  get: (key: string) => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
  delete?: (key: string) => Promise<void>;
}

export interface D1PreparedStatementLike {
  bind: (...values: unknown[]) => D1PreparedStatementLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare: (query: string) => D1PreparedStatementLike;
  exec?: (query: string) => Promise<unknown>;
}

export interface WorkersAiBinding {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
}

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  AI?: WorkersAiBinding;
  DB?: D1DatabaseLike;
  VIDEOS_BUCKET?: R2Bucket;
  RATE_LIMIT_KV?: KVNamespace;
  RELEASES_KV?: KVNamespace;
  UPLOADTHING_TOKEN?: string;
  LICENSE_ED25519_PRIVATE_KEY?: string;
  BASE_URL?: string;
  CRON_SECRET?: string;

  RAZORPAY_KEY_ID: string;
  RAZORPAY_KEY_SECRET: string;
  RAZORPAY_WEBHOOK_SECRET: string;
  RAZORPAY_PLAN_MONTHLY?: string;
  RAZORPAY_PLAN_QUARTERLY?: string;
  RAZORPAY_PLAN_YEARLY?: string;

  FIREBASE_SERVICE_ACCOUNT: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  FIREBASE_WEB_API_KEY?: string;
  VITE_FIREBASE_API_KEY?: string;
  TRIAL_LEDGER_PEPPER?: string;
  AUTH_OTP_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  VITE_TURNSTILE_SITE_KEY?: string;
  CSP_REPORT_ONLY?: string;

  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;

  GMAIL_CLIENT_ID?: string;
  GMAIL_CLIENT_SECRET?: string;
  GMAIL_REFRESH_TOKEN?: string;
  GMAIL_USER_EMAIL?: string;

  GOOGLE_DRIVE_CLIENT_ID?: string;
  GOOGLE_DRIVE_CLIENT_SECRET?: string;
  GEMINI_API_KEY?: string;
  NVIDIA_API_KEY?: string;
  NVIDIA_MODEL?: string;
  CLOUDFLARE_AI_LORA_ID?: string;
  CLOUDFLARE_AI_LORA_BASE_MODEL?: string;
  UNAVATAR_API_KEY?: string;
  CLOUDFLARE_AI_LORA_RAW?: string;
  CLOUDFLARE_AI_LORA_MAX_TOKENS?: string;
}

export interface ServiceAccountCredentials {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id?: string;
  auth_uri?: string;
  token_uri?: string;
}

export interface VerifiedUser {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  admin?: boolean;
}

export interface EntitlementRecord {
  userId: string;
  userEmail?: string;
  userName?: string;
  status: EntitlementStatus;
  plan: string;
  billingCycle?: PaidPlanKey | 'trial' | 'lifetime';
  validUntil: string | null;
  graceUntil?: string | null;
  trialStartedAt?: string | null;
  trialUsed: boolean;
  cancelAtPeriodEnd: boolean;
  duePayment?: boolean;
  razorpayCustomerId?: string | null;
  razorpaySubscriptionId?: string | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  checkoutMode?: 'subscription' | 'order' | null;
  pendingOrderId?: string | null;
  pendingOrderPlanKey?: PaidPlanKey | null;
  pendingOrderAmountPaise?: number | null;
  pendingDiscountId?: string | null;
  pendingDiscountName?: string | null;
  pendingCouponId?: string | null;
  pendingCouponCode?: string | null;
  lastEventTimestamp?: number;
  lockTimestamp?: number;
  notifiedTrialDay5?: boolean;
  notifiedTrialEndingSoon?: boolean;
  notifiedChargeFailed?: boolean;
  notifiedExpired?: boolean;
  lastPaymentAt?: number;
  lastPaymentAmount?: number;
  lastPaymentMethod?: string;
  lastPaymentVpa?: string | null;
  welcomeEmailSent?: boolean;
  updatedAt: string;
}

export interface TrialLedgerEntry {
  hash?: string;
  keyHash?: string;
  type?: 'uid' | 'email' | 'vpa' | string;
  status: 'used' | 'reserved' | string;
  claimedByUid?: string;
  claimedAt?: number;
  reservedAt?: number;
  expiresAt?: number;
  usedAt?: number;
  subscriptionId?: string;
  createdAt?: number;
}

/**
 * Legacy type kept only for migration script typing and backward-compat readers.
 */
export interface SubscriptionRecord {
  userId: string;
  userEmail?: string;
  userName?: string;
  plan: string;
  billingCycle?: string;
  status: string;
  currentPeriodStart?: number;
  currentPeriodEnd?: number;
  accessUntil?: string | Date;
  trialEndsAt?: string | Date | null;
  trialClaimed?: boolean;
  trialClaimedAt?: number;
  trialStartedAt?: number | string;
  graceUntil?: string | null;
  hasHadTrial?: boolean;
  hasHadSubscription?: boolean;
  razorpaySubscriptionId?: string;
  razorpayPlanId?: string;
  cancelAtPeriodEnd?: boolean;
  lastEventTimestamp?: number;
  lastPaymentAt?: number;
  lastPaymentAmount?: number;
  lastPaymentMethod?: string;
  lastPaymentVpa?: string;
  lastPaymentId?: string;
  welcomeEmailSent?: boolean;
  updatedAt?: number;
}
