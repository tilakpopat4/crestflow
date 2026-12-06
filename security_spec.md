# CrestFlow Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Master Admin Isolation**: Only verified admins (`request.auth.token.email_verified == true` matching root superadmin `tilakpopat2007@gmail.com` or an entry in `admin_users/{email}`) may read or write `admin_users`, `subscription_whitelist`, `admin_audit_logs`, and `admin_tasks`.
2. **Append-Only Audit Trail**: Documents in `admin_audit_logs/{logId}` are strictly immutable after creation (`update` and `delete` are denied for everyone, including admins). `actorUid` must match `request.auth.uid`, and `createdAt` must equal `request.time`.
3. **Strict Admin Task Integrity**: Documents in `admin_tasks/{taskId}` require validated `id`, `title` (1..200 chars), `notes` (<= 1000 chars), allowlisted `category`/`priority`/`status`, `createdByUid == request.auth.uid`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`). Updates must preserve immutable fields (`id`, `createdByUid`, `createdByEmail`, `createdAt`) and only mutate allowlisted keys (`status`, `notes`, `priority`, `updatedAt`).
4. **Entitlement & PII Isolation**: Regular users cannot write `entitlements/{userId}`, cannot self-assign admin or billing fields in `profiles/{profileId}`, and cannot read other users' PII or workspace documents.
5. **Path Variable Hardening**: Every single-document operation validates `isValidId()` (`^[a-zA-Z0-9_-]+$`, length 1..128) on ID-based collections.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email: "tilakpopat2007@gmail.com"` and `email_verified: false` reading `admin_audit_logs`.
2. **Non-Admin Audit Read**: Normal signed-in user reading `admin_audit_logs/audit_1`.
3. **Actor Identity Spoofing in Audit Log**: Admin creating `admin_audit_logs/audit_spoof` with `actorUid: "another_uid"`.
4. **Client Timestamp Forgery in Audit Log**: Admin creating `admin_audit_logs/audit_time` with client `Date` instead of `request.time`.
5. **Audit Log Tampering (Update)**: Admin attempting to update `admin_audit_logs/audit_1` to alter `details`.
6. **Audit Log Deletion**: Admin attempting to delete `admin_audit_logs/audit_1`.
7. **Shadow Field Injection on Admin Task**: Admin creating `admin_tasks/task_shadow` with extra ghost field `isSuperApproved: true`.
8. **Resource Exhaustion / Oversized Title on Admin Task**: Admin creating `admin_tasks/task_big` with a 500-char `title`.
9. **Immutable Field Mutation on Admin Task Update**: Admin updating `admin_tasks/task_1` to change `createdByUid` or `createdAt`.
10. **Invalid Enum Value on Admin Task Update**: Admin updating `admin_tasks/task_1` with `status: "bypassed"`.
11. **Path ID Poisoning**: Admin creating `admin_tasks/bad..id$$` containing illegal characters.
12. **Self-Privilege Escalation on Profile**: Normal user updating `profiles/{uid}` with `isAdmin: true` or writing `admin_users/{email}`.

## 3. Verification Suite
All 12 payloads are encoded in `firestore.rules.test.ts` using `@firebase/rules-unit-testing`.
