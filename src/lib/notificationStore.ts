import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

/** Returns local calendar date string YYYY-MM-DD. */
export function getLocalDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildDailyPaymentKey(clientId: string, dayKey: string = getLocalDayKey()): string {
  return `day_${dayKey}_client_${clientId}`;
}

export function buildDailyTrialKey(uid: string, dayKey: string = getLocalDayKey()): string {
  return `day_${dayKey}_trial_${uid}`;
}

/** Drops stale `day_YYYY-MM-DD_*` keys from previous days so storage stays compact. */
export function pruneStaleDailyKeys(keys: Set<string>, todayKey: string = getLocalDayKey()): Set<string> {
  const prefix = `day_${todayKey}_`;
  const next = new Set<string>();
  keys.forEach((k) => {
    if (!k.startsWith('day_') || k.startsWith(prefix)) {
      next.add(k);
    }
  });
  return next;
}

export function readStoredNotifSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    return pruneStaleDailyKeys(new Set(JSON.parse(raw) as string[]));
  } catch {
    return new Set();
  }
}

export function writeStoredNotifSet(key: string, value: Set<string>): void {
  try {
    const pruned = pruneStaleDailyKeys(value);
    localStorage.setItem(key, JSON.stringify(Array.from(pruned)));
  } catch {
    // Ignore storage errors
  }
}

export async function loadRemoteDismissedNotifs(uid: string): Promise<Set<string>> {
  if (!uid || uid === 'guest') return new Set();
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'settings'));
    if (!snap.exists()) return new Set();
    const data = snap.data() as { dismissedNotifKeys?: unknown } | undefined;
    if (!Array.isArray(data?.dismissedNotifKeys)) return new Set();
    return pruneStaleDailyKeys(
      new Set(data.dismissedNotifKeys.filter((v): v is string => typeof v === 'string'))
    );
  } catch {
    return new Set();
  }
}

export async function saveRemoteDismissedNotifs(uid: string, keys: Set<string>): Promise<void> {
  if (!uid || uid === 'guest') return;
  try {
    const pruned = Array.from(pruneStaleDailyKeys(keys)).slice(-200);
    await setDoc(
      doc(db, 'users', uid, 'private', 'settings'),
      { dismissedNotifKeys: pruned },
      { merge: true }
    );
  } catch {
    // Ignore network or permission errors in offline/guest mode
  }
}
