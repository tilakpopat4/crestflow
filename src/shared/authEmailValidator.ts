/**
 * Strict OWASP email validation, approved consumer/academic allowlist,
 * disposable/temp-mail blocking, and live Cloudflare DNS-over-HTTPS MX lookup.
 */

import { isDisposableEmailDomain } from './disposableEmailDomains';

export const EMAIL_POLICY_ERROR =
  'Please use a valid Gmail, Yahoo, Proton, academic (.edu/.ac.in), or custom business domain email.';

export const APPROVED_PERSONAL_DOMAINS: ReadonlySet<string> = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'ymail.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'outlook.com',
  'icloud.com',
]);

export const ACADEMIC_DOMAIN_SUFFIXES: readonly string[] = [
  '.edu',
  '.edu.in',
  '.ac.in',
  '.ac.uk',
  '.edu.au',
];

const RESERVED_INVALID_DOMAINS: ReadonlySet<string> = new Set([
  'example.com',
  'example.net',
  'example.org',
  'localhost',
  'localhost.localdomain',
  'invalid',
  'test',
  'test.com',
]);

const RFC_LOCAL_PART_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}$/;
const RFC_DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const MX_CACHE_TTL_MS = 5 * 60 * 1000;
const mxCache = new Map<string, { valid: boolean; expiresAt: number }>();

export type EmailCategory = 'personal' | 'academic' | 'custom';

export interface EmailPolicyResult {
  valid: boolean;
  email: string;
  domain: string;
  category?: EmailCategory;
  reason?: string;
  error?: string;
}

/**
 * Normalizes an email address by trimming whitespace and lowercasing.
 */
export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

/**
 * Checks whether a domain belongs to an allowed academic suffix (.edu, .edu.in, .ac.in, .ac.uk, .edu.au).
 */
export function isAcademicDomain(domain: string): boolean {
  return ACADEMIC_DOMAIN_SUFFIXES.some(
    (suffix) => domain.endsWith(suffix) && domain.length > suffix.length + 1,
  );
}

/**
 * Synchronous RFC syntax, length (<= 254), disposable blocklist, and category classification check.
 */
export function validateEmailSyntaxAndPolicy(raw: unknown): EmailPolicyResult {
  const email = normalizeEmail(raw);
  if (!email || email.length > 254 || /[\r\n\s]/.test(email)) {
    return { valid: false, email, domain: '', reason: 'invalid_syntax', error: EMAIL_POLICY_ERROR };
  }

  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) {
    return { valid: false, email, domain: '', reason: 'invalid_syntax', error: EMAIL_POLICY_ERROR };
  }

  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);

  if (
    !RFC_LOCAL_PART_RE.test(localPart) ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..')
  ) {
    return { valid: false, email, domain, reason: 'invalid_local', error: EMAIL_POLICY_ERROR };
  }

  const labels = domain.split('.');
  if (
    domain.length > 253 ||
    labels.length < 2 ||
    labels.some((label) => !RFC_DOMAIN_LABEL_RE.test(label)) ||
    !/^[a-z]{2,24}$/.test(labels[labels.length - 1])
  ) {
    return { valid: false, email, domain, reason: 'invalid_domain', error: EMAIL_POLICY_ERROR };
  }

  if (RESERVED_INVALID_DOMAINS.has(domain) || isDisposableEmailDomain(domain)) {
    return { valid: false, email, domain, reason: 'disposable_domain', error: EMAIL_POLICY_ERROR };
  }

  if (APPROVED_PERSONAL_DOMAINS.has(domain)) {
    return { valid: true, email, domain, category: 'personal' };
  }

  if (isAcademicDomain(domain)) {
    return { valid: true, email, domain, category: 'academic' };
  }

  return { valid: true, email, domain, category: 'custom' };
}

interface DohAnswer {
  type?: number;
  data?: string;
}

interface DohResponse {
  Status?: number;
  Answer?: DohAnswer[];
}

/**
 * Verifies live DNS MX records for custom business / Google Workspace domains via Cloudflare DoH.
 */
export async function verifyDomainMxRecords(
  domain: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const cleanDomain = domain.trim().toLowerCase();
  const now = Date.now();
  const cached = mxCache.get(cleanDomain);
  if (cached && cached.expiresAt > now) {
    return cached.valid;
  }

  const endpoints = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(cleanDomain)}&type=MX`,
    `https://1.1.1.1/dns-query?name=${encodeURIComponent(cleanDomain)}&type=MX`,
  ];

  for (const endpoint of endpoints) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 4500) : null;
    try {
      const res = await fetchImpl(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/dns-json' },
        signal: controller?.signal,
      });
      if (timeout) clearTimeout(timeout);
      if (!res.ok) continue;

      const data = (await res.json()) as DohResponse;
      const answers = Array.isArray(data.Answer) ? data.Answer : [];
      const hasValidMx =
        data.Status === 0 &&
        answers.some((ans) => {
          if (ans.type !== 15 || typeof ans.data !== 'string') return false;
          const trimmed = ans.data.trim();
          // RFC 7505 Null MX record ("0 .") explicitly declares the domain accepts no mail.
          return trimmed.length > 0 && trimmed !== '0 .' && !trimmed.endsWith(' .');
        });

      mxCache.set(cleanDomain, { valid: hasValidMx, expiresAt: now + MX_CACHE_TTL_MS });
      return hasValidMx;
    } catch {
      if (timeout) clearTimeout(timeout);
    }
  }

  return false;
}

/**
 * Clears the in-memory MX cache (primarily for deterministic unit testing).
 */
export function clearMxRecordCache(): void {
  mxCache.clear();
}

/**
 * Full server-side email validation: syntax, disposable blocklist, allowlist, and live MX check for custom domains.
 */
export async function validateEmailServerSide(
  raw: unknown,
  fetchImpl: typeof fetch = fetch,
): Promise<EmailPolicyResult> {
  const policy = validateEmailSyntaxAndPolicy(raw);
  if (!policy.valid) return policy;

  if (policy.category === 'custom') {
    const hasMx = await verifyDomainMxRecords(policy.domain, fetchImpl);
    if (!hasMx) {
      return {
        valid: false,
        email: policy.email,
        domain: policy.domain,
        reason: 'missing_mx',
        error: EMAIL_POLICY_ERROR,
      };
    }
  }

  return policy;
}
