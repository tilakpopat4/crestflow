import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { db } from '../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { SUPER_ADMIN_EMAIL, isAuthorizedAdminEmail } from '../lib/adminConfig';

export { SUPER_ADMIN_EMAIL };

export interface AdminAuthState {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loading: boolean;
  adminEmails: string[];
}

/**
 * Hook to manage admin authentication state.
 * Authorizes 'tilakpopat2007@gmail.com' by default (Super Admin),
 * as well as any Google ID/email added to the 'admin_users' collection in Firestore.
 */
const CACHED_ADMINS_KEY = 'crestflow_cached_admin_emails_v1';

export function useAdminAuth(user: User | null): AdminAuthState {
  const [adminEmails, setAdminEmails] = useState<string[]>(() => {
    try {
      const cached = localStorage.getItem(CACHED_ADMINS_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [SUPER_ADMIN_EMAIL];
  });
  const [claimEmail, setClaimEmail] = useState<string>('');
  const [claimIsAdmin, setClaimIsAdmin] = useState<boolean>(false);
  const [serverIsAdmin, setServerIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(Boolean(user));

  // Read email & admin claim from ID token AND confirm with server (/api/admin/sso-cookie)
  // so custom-token SSO sessions AND secondary admin_users emails always resolve reliably.
  useEffect(() => {
    if (!user) {
      setClaimEmail('');
      setClaimIsAdmin(false);
      setServerIsAdmin(false);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const res = await user.getIdTokenResult();
        if (!active) return;
        const emailFromClaim = typeof res.claims?.email === 'string' ? res.claims.email.trim().toLowerCase() : '';
        setClaimEmail(emailFromClaim);
        setClaimIsAdmin(res.claims?.admin === true);

        const ssoRes = await fetch('/api/admin/sso-cookie', {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${res.token}` },
        }).catch(() => null);
        if (active && ssoRes && ssoRes.ok) {
          setServerIsAdmin(true);
        }
      } catch {
        // Ignore transient token lookup errors
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      collection(db, 'admin_users'),
      (snapshot) => {
        const emails: string[] = [SUPER_ADMIN_EMAIL];
        snapshot.forEach((d) => {
          const email = (d.data()?.email || d.id || '').toLowerCase().trim();
          if (email && !emails.includes(email)) {
            emails.push(email);
          }
        });
        setAdminEmails(emails);
        try {
          localStorage.setItem(CACHED_ADMINS_KEY, JSON.stringify(emails));
        } catch {}
      },
      (err) => {
        console.warn('Error reading admin_users collection:', err);
        setAdminEmails([SUPER_ADMIN_EMAIL]);
      }
    );

    return () => unsub();
  }, [user]);

  const cleanUserEmail = (user?.email || claimEmail || '').trim().toLowerCase();
  const isSuperAdmin = cleanUserEmail === SUPER_ADMIN_EMAIL;
  const isAdmin = isSuperAdmin || claimIsAdmin || serverIsAdmin || adminEmails.includes(cleanUserEmail);

  // Keep cross-subdomain HttpOnly admin SSO cookie fresh when an admin is signed in on the main app
  useEffect(() => {
    if (!user || !isAdmin) return;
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
  }, [user?.uid, isAdmin]);

  return {
    isAdmin,
    isSuperAdmin,
    loading,
    adminEmails,
  };
}
