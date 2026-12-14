/**
 * OWASP ASVS v4.0 password validation, PBKDF2-SHA256 hashing, CSPRNG 6-digit OTP generation,
 * HMAC-SHA256 OTP hashing, and constant-time comparison using standard Web Crypto.
 */

const COMMON_WEAK_PASSWORDS: ReadonlySet<string> = new Set([
  'password', 'password1', 'password123', 'password1234', 'passw0rd', 'p@ssword1',
  '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop', 'qwerty12',
  'abc12345', 'abcdef12', 'welcome1', 'welcome123', 'letmein1', 'admin123',
  'admin1234', 'iloveyou1', 'monkey123', 'dragon123', 'football1', 'baseball1',
  'sunshine1', 'princess1', 'trustno1', 'shadow123', 'master123', 'superman1',
  'crestflow1', 'crestflow123', 'freelancer1', 'india123', 'india1234',
  'test1234', 'demo1234', 'user1234', 'changeme1', 'default1', 'login123',
]);

export interface PasswordValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Enforces OWASP ASVS password rules on Sign Up: 8-64 chars, >=1 letter, >=1 number, not common.
 */
export function validateSignUpPassword(password: unknown): PasswordValidationResult {
  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, error: 'Please enter your password.' };
  }
  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 64) {
    return { valid: false, error: 'Password must be 64 characters or fewer.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, error: 'Password must include at least 1 letter and 1 number.' };
  }
  if (COMMON_WEAK_PASSWORDS.has(password.trim().toLowerCase())) {
    return { valid: false, error: 'Please choose a stronger, less common password.' };
  }
  return { valid: true };
}

/**
 * Legacy-compatible Sign In password length validation (6-64 chars so legacy users are not locked out).
 */
export function validateSignInPassword(password: unknown): PasswordValidationResult {
  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, error: 'Please enter your password.' };
  }
  if (password.length < 6 || password.length > 64) {
    return { valid: false, error: 'Invalid email or password.' };
  }
  return { valid: true };
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Generates an unbiased CSPRNG 6-digit numeric OTP string using crypto.getRandomValues().
 */
export function generateSecureOtpCode(): string {
  const buf = new Uint32Array(1);
  // 4294000000 is the largest multiple of 1,000,000 below 2^32 (4294967296).
  const maxUnbiased = 4_294_000_000;
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= maxUnbiased);
  return String(value % 1_000_000).padStart(6, '0');
}

/**
 * Computes HMAC-SHA256(secret, normalizedEmail + ':' + mode + ':' + code) as lowercase hex.
 */
export async function hashOtpCode(
  secret: string,
  normalizedEmail: string,
  mode: 'signup' | 'signin',
  code: string,
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    enc.encode(`${normalizedEmail}:${mode}:${code}`),
  );
  return bytesToHex(new Uint8Array(sig));
}

/**
 * Constant-time comparison for two strings/hex digests using SubtleCrypto timingSafeEqual when available.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  if (aBytes.length !== bBytes.length) return false;

  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (left: ArrayBufferView, right: ArrayBufferView) => boolean;
  };
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(aBytes, bBytes);
  }

  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/**
 * Hashes a password with PBKDF2-SHA256 (100,000 iterations + 16-byte random salt).
 */
export async function hashPasswordPbkdf2(password: string, customSalt?: Uint8Array): Promise<string> {
  const salt = customSalt ? new Uint8Array(customSalt) : new Uint8Array(16);
  if (!customSalt) crypto.getRandomValues(salt);

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `pbkdf2_sha256$100000$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

/**
 * Verifies a password against a stored PBKDF2-SHA256 hash in constant time.
 */
export async function verifyPasswordPbkdf2(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 100_000) return false;

  const salt = hexToBytes(parts[2]);
  const expectedHex = parts[3];
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  const computedHex = bytesToHex(new Uint8Array(bits));
  return timingSafeEqualStrings(computedHex, expectedHex);
}
