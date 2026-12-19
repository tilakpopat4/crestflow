import { useEffect, useRef, useState } from 'react';
import { signInWithCustomToken, type User } from 'firebase/auth';
import { auth } from '../firebase';
import { isBrowserAdminHost } from '../shared/adminHost';

/**
 * On admin.crestflow.space, exchanges an active cross-subdomain HttpOnly
 * `cf_admin_sso` cookie (issued only to verified admins) for a Firebase session.
 * When no cookie is present, completes silently so the Gmail login screen renders.
 */
export function useAdminSso(user: User | null, authLoading: boolean): boolean {
  const attemptedRef = useRef(false);
  const [checking, setChecking] = useState<boolean>(
    () => typeof window !== 'undefined' && isBrowserAdminHost(),
  );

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
    if (attemptedRef.current) {
      setChecking(false);
      return;
    }

    attemptedRef.current = true;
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
