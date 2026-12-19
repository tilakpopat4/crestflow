# Admin Authentication & SSO Rules (LOCKED)

Do **not** modify or weaken the login system outside these rules without explicit approval from the project owner.

## 1. Two-Host Admin Behavior
- **Already signed in as an admin on `crestflow.space`:** Opening `https://admin.crestflow.space/` MUST automatically sign the admin into the Admin Command Center via the server-verified `cf_admin_sso` `HttpOnly` cookie (`POST /api/admin/sso-cookie` -> `GET /api/admin/sso-exchange` -> `signInWithCustomToken`).
- **Not signed in on either host:** Opening `https://admin.crestflow.space/` MUST render the **Admin Portal Google (Gmail) Sign-In screen** (`SignInScreen` with `isAdminRoute={true}`). It MUST NOT show the public marketing landing page.
- **Signed in with a non-admin account:** Opening `https://admin.crestflow.space/` or `/admin` MUST render the **404 Not Found screen** (`NotFoundScreen`). It MUST NOT reveal admin panel copy, user counts, or an "Access Denied" banner.

## 2. Never Break Existing Login Flow
- Keep regular user login, signup, Email OTP, and logout flows completely untouched.
- On `SignInScreen`, NEVER auto-redirect to `'dashboard'` when `isAdminRoute === true` — that bounces admins off `admin.crestflow.space/` back to `crestflow.space/dashboard`.
- `cf_admin_sso` MUST always be:
  - Issued **only** after `verifyAdminCaller(request, env)` succeeds.
  - `HttpOnly`, `Secure`, `SameSite=Lax`, scoped to `.crestflow.space` in production.
  - Re-checked against live `admin_users` / `SUPER_ADMIN_EMAIL` before exchanging for a Firebase Custom Token.
  - Cleared (`Max-Age=0`) on admin sign-out.
