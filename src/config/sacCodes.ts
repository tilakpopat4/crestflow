/**
 * SAC (Services Accounting Code) configuration.
 * VERIFY WITH CA: Seed only with CA-reviewed SAC codes. Left empty until supplied.
 */

export interface SacCodeEntry {
  code: string;
  description: string;
}

export const SAC_CODES: SacCodeEntry[] = [];

export function isValidSacCode(code?: string | null): boolean {
  if (!code) return false;
  return /^\d{6}$/.test(code.trim());
}
