import type { PaidPlanKey } from '../shared/pricing';

export type ChosenPlanKey = PaidPlanKey | 'trial';

const CHOSEN_PLAN_STORAGE_KEY = 'crestflow_chosen_plan';

function normalizeChosenPlan(value: string | null | undefined): ChosenPlanKey | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (v === 'trial' || v === 'monthly' || v === 'quarterly' || v === 'yearly') return v;
  if (v === 'annual') return 'yearly';
  return null;
}

/**
 * Persists a user's selected paid plan across login/signup redirects.
 */
export function saveChosenPlan(planId: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizeChosenPlan(planId);
  try {
    if (normalized) {
      window.sessionStorage.setItem(CHOSEN_PLAN_STORAGE_KEY, normalized);
    } else {
      window.sessionStorage.removeItem(CHOSEN_PLAN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/**
 * Reads the user's chosen paid plan from URL `?plan=` or sessionStorage.
 */
export function readChosenPlan(): ChosenPlanKey | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromQuery = normalizeChosenPlan(new URLSearchParams(window.location.search).get('plan'));
    if (fromQuery) return fromQuery;
    return normalizeChosenPlan(window.sessionStorage.getItem(CHOSEN_PLAN_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Clears any preserved paid plan selection after checkout or trial activation.
 */
export function clearChosenPlan(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CHOSEN_PLAN_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
