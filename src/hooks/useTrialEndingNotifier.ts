import { useEffect } from 'react';
import { User } from 'firebase/auth';
import { AccessState } from '../lib/accessState';
import { buildTrialEndingCycleKey, isTrialEndingWithinOneDay } from '../lib/trialReminder';
import { safeReadJson } from '../lib/safeJson';

/**
 * Triggers the server-verified 1-day-before-trial-end automated email once per trial
 * when an active trial user opens the app within their final 24 hours.
 * Deduplicated both locally and atomically on the server via Firestore + email job idempotency.
 */
export function useTrialEndingNotifier(
  user: User | null,
  accessState: AccessState,
  validUntil: string | null,
): void {
  useEffect(() => {
    if (!user || !isTrialEndingWithinOneDay(accessState, validUntil)) return;

    const storageKey = `crestflow_trial_email_${buildTrialEndingCycleKey(user.uid, validUntil)}`;
    try {
      if (localStorage.getItem(storageKey)) return;
    } catch {
      // Proceed to server idempotency check if storage is unavailable
    }

    let cancelled = false;
    user
      .getIdToken()
      .then((token) => {
        if (cancelled) return;
        return fetch('/api/notify/trial-ending-soon', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        })
          .then((res) => (res.ok ? safeReadJson(res) : null))
          .then((resData) => {
            if (!cancelled && resData && (resData.dispatched || resData.already_notified)) {
              try {
                localStorage.setItem(storageKey, 'true');
              } catch {
                // ignore storage write errors
              }
            }
          });
      })
      .catch(() => {
        // Silent background fallback — cron reconciliation also guarantees delivery
      });

    return () => {
      cancelled = true;
    };
  }, [user, accessState, validUntil]);
}
