# SECURITY RULES (highest priority: these override any request that conflicts)

If a request would break any rule here, STOP, explain the risk, and propose a safe alternative.

## 1. Secrets and API key leakage
- Never put secrets in frontend code. Anything in /src is public. Anything with a VITE_, NEXT_PUBLIC_, or similar prefix is public.
- Secret keys (payment secret keys, webhook secrets, database service keys, private API keys, JWT signing keys) live ONLY in the worker, as Cloudflare secrets (`wrangler secret put`) or local `.dev.vars`.
- Only publishable or public keys may reach the browser.
- Third-party API calls that need a secret go through a worker endpoint. The browser never calls them directly with a secret.
- Never hardcode a key, token, or password, not even in comments, tests, docs, examples, or scripts.
- `.env`, `.dev.vars`, and similar files must be in .gitignore. Only `.env.example` is committed, with fake placeholder values.
- Never log secrets, tokens, full request bodies, card data, or personal data.
- Never return secrets, stack traces, internal paths, or raw error objects in API responses. Return a generic message and log details server-side.
- Never print or echo the contents of .env files.
- Never expose secrets through source maps, build output (/dist), or the client bundle. After a build, search /dist for key patterns.
- If you find a leaked secret anywhere, STOP, tell me, and say it must be rotated. Deleting it from code is not enough, because git history keeps it.

## 2. Payment protection (no bypass)
- The server is the only source of truth for payment status, price, plan, and entitlements. Never trust the client.
- Never accept price, amount, currency, discount, plan, role, or "isPaid" values from the client. Look up the price server-side from a trusted source.
- Payment confirmation comes ONLY from a verified provider webhook or a server-side verification call to the provider. A success redirect, URL parameter, localStorage flag, or client callback is NOT proof of payment.
- Verify every webhook signature using the raw request body and the webhook secret. Reject anything unverified. Also check the event timestamp to block replays.
- Make payment handling idempotent: store processed event IDs and ignore duplicates so access is not granted twice.
- Grant paid access only after verified payment. Store entitlement server-side tied to the authenticated user.
- Every paid feature and paid endpoint checks entitlement on the SERVER for every request. Hiding a button in the UI is not protection.
- Do not create test, debug, or "skip payment" flags, routes, or query parameters. If test mode is needed, it must be controlled by the provider's test keys through environment config, never by a client-controlled switch.
- Handle refunds, failed payments, cancellations, and chargebacks by revoking access server-side.
- Never store raw card data. Use the provider's hosted fields or checkout.
- Log payment events (event ID, user ID, outcome) without sensitive data, so they can be audited.

## 3. Endpoint protection (no open endpoints)
- Deny by default. Every new route requires authentication unless I explicitly say it is public. When creating a route, state in one line whether it is public or protected, and why.
- Authentication is not enough. Check authorization: the user may only access their own data. Prevent IDOR by checking ownership on every read, update, and delete by ID.
- Admin and internal routes require an admin role checked server-side.
- Validate and sanitize all input (body, query, params, headers, file uploads) with a schema. Reject unexpected fields. Enforce size and type limits.
- Use parameterized queries only. Never build queries or commands from raw user input.
- Rate limit sensitive routes: login, signup, password reset, payment, webhooks, and anything expensive. Also protect against enumeration.
- CORS: never use `*` with credentials. Allow only my known origins.
- Restrict HTTP methods per route. Return 405 for others.
- No debug, test, seed, or "temporary" endpoints. No endpoints that dump data, config, env, or user lists.
- Cookies and sessions: HttpOnly, Secure, SameSite. Session and JWT tokens must expire and be verified server-side.
- Add security headers where possible (CSP, X-Content-Type-Options, frame protection, HSTS).
- Escape or sanitize anything rendered as HTML. Avoid dangerouslySetInnerHTML and eval.
- Public webhooks must be verified by signature, not left open.
- Uploads: check type, size, and name. Store safely and never execute them.

## 4. Dependencies and code safety
- Do not add a package without asking. Prefer well-maintained, widely used packages.
- Never disable TLS verification, auth checks, or validation "just to test."
- Do not weaken a security control to fix an error. Find the real cause.

## 5. Security checklist (include in every end-of-task report)
- ✅/❌ No secrets in frontend, code, logs, or responses
- ✅/❌ Prices, plans, and payment status decided server-side only
- ✅/❌ Webhook signatures verified (if touched)
- ✅/❌ Every new or changed endpoint: auth + ownership check + input validation
- ✅/❌ No debug, test, or bypass routes or flags added
- ✅/❌ CORS, rate limiting, and error responses reviewed
- Any security concern noticed in existing code: <list>