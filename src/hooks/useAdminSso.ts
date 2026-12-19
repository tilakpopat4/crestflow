import { useEffect, useRef, useState } from 'react';
import { signInWithCustomToken, type User } from 'firebase/auth';
import { auth } from '../firebase';
import { isBrowserAdminHost } from '../shared/adminHost';

/**
 * Cross-subdomain admin SSO bridge:
 * 1. On the main app (`crestflow.space`), when signed in as an admin, silently mints
 *    the `HttpOnly` `cf_admin_sso` cookie so visiting `admin.crestflow.space/` logs in automatically.
 * 2. On `admin.crestflow.space/`, when no local Firebase session exists, exchanges that
 *    cookie for a Firebase Custom Token. If absent, completes silently so the Gmail login screen renders.
 */
export function useAdminSso(user: User | null, authLoading: boolean): boolean {
  const attemptedExchangeRef = useRef(false);
  const syncedCookieForUidRef = useRef<string | null>(null);
  const [checking, setChecking] = useState<boolean>(
    () => typeof window !== 'undefined' && isBrowserAdminHost(),
  );

  // Sync admin SSO cookie from ANY page of the main app once the user is signed in
  useEffect(() => {
    if (authLoading || !user) return;
    if (syncedCookieForUidRef.current === user.uid) return;
    syncedCookieForUidRef.current = user.uid;

    let cancelled = false;
    void user
      .getIdToken()
      .then((token) => {
        if (cancelled) return;
        return fetch('/api/admin/sso-cookie', {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  // Exchange cookie for Firebase session on admin.crestflow.space when signed out locally
  useEffect(() => {
    if (!isBrowserAdminHost()) {
      setChecking(false);
      return;
    }
    if (authLoading) return;
    if (user) {
      setChecking(false);
      return;
    }
    if (attemptedExchangeRef.current) {
      setChecking(false);
      return;
    }

    attemptedExchangeRef.current = true;
    let active = true;
    void fetch('/api/admin/sso-exchange', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data: { customToken?: string | null } | null) => {
        if (data?.customToken) {
          await signInWithCustomToken(auth, data.customToken);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [user, authLoading]);

  return checking && !user;
}
