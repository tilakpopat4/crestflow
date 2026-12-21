# CrestFlow — Complete Features & AWS Scalability Documentation

**Version:** `1.2.0`  
**Primary Domain:** `crestflow.space`  
**Dedicated Admin Subdomain:** `admin.crestflow.space`

---

## 1. Current Platform & Tech Stack

| Layer | Current Implementation (from codebase) |
|---|---|
| **Frontend SPA** | React `19.0.1`, TypeScript `~5.8.2`, Vite `^6.2.3`, Tailwind CSS `^4.1.14`, Framer Motion (`motion`), GSAP, Recharts, BlockNote (`@blocknote/*`), `lucide-react`, `qrcode` / `qrcode.react`, `jspdf`, `html2canvas` |
| **Desktop & Mobile Targets** | Windows desktop app via Electron (`electron-builder` NSIS x64, `electron-updater`) and Android via Capacitor (`@capacitor/android` `^8.6.3`) |
| **Backend & Edge Runtime** | Cloudflare Worker (`worker/index.ts`, `wrangler.jsonc`) + Express `^5.3.0` (`server.ts`) for local/Node preview |
| **Auth & Database** | Firebase Authentication (`firebase` `^9.23.0`) + Cloud Firestore with strict `firestore.rules` |
| **Edge Bindings (`wrangler.jsonc`)** | `ASSETS` (SPA static bundle), `RATE_LIMIT_KV`, `RELEASES_KV`, `AI` (Workers AI `@cf/google/gemma-2b-it-lora`), optional R2 `VIDEOS_BUCKET`, Cron (`0 0 * * *`) |
| **Payments & Billing** | Razorpay Subscriptions & Orders (`worker/razorpay.ts`), HMAC-SHA256 webhook verification (`worker/routes/webhook.ts`), UPI QR invoicing |
| **Media & Email** | Google Drive OAuth (`worker/driveOAuth.ts`, `worker/routes/drive.ts`), UploadThing (`uploadthing`), Resend (`worker/resend.ts`), Admin Gmail OAuth (`worker/gmail.ts`) |
| **AI Services** | Google Gemini (`@google/genai` `^3.8.0`), Cloudflare Workers AI LoRA fallback (`worker/routes/guideChat.ts`, `worker/routes/onboardingChat.ts`) |
| **Bot Protection** | Cloudflare Turnstile (`VITE_TURNSTILE_SITE_KEY`) |

---

## 2. Complete Feature Inventory

### 2.1 Public Marketing, Legal & SEO Surfaces
- **Landing & Pricing (`/`, `/pricing`, `/billing`):** High-contrast showcase with live pricing fetched from `GET /api/pricing-config`, active promotional campaigns from `GET /api/discounts/public`, and direct checkout/trial entrypoints.
- **Support & Legal Pages (`/contact`, `/privacy`, `/terms`, `/refund`, `/cookies`, `/404`):** Automated contact form intake (`POST /api/notify/contact`) with auto-reply, published legal policies, and custom retro TV 404 screen (`NotFoundScreen`).
- **SEO & Metadata (`worker/routes/seo.ts`, `worker/publicSeoHtml.ts`):** Dynamic HTML meta/sitemap handling for public routes and creator portfolios.

### 2.2 Public Creator Portfolios & Client Portals
- **Public Portfolio (`/portfolio/:username`):** Creator showcase displaying bio, services, tools, highlights, approved client testimonials, and published sample works (videos/images with aspect-matched previews), plus cookie-free weekly visit analytics (`portfolioStats`).
- **Direct Client Onboarding (`POST /api/portfolio/*` & `serviceRequests`):** Prospective clients submit project briefs directly from a creator's portfolio; creators review, accept, or decline requests inside `/portfolio`.
- **Token-Scoped Public Invoice View (`/api/invoices/share`, `/api/invoices/revoke`, `/api/public-invoice`, `/api/public-invoice/claim-paid`):** Shareable, revocable client invoice links with UPI QR payment view and client "claim paid" confirmation flow.
- **Client Testimonial Intake (`/?feedback=true`):** Star rating + feedback form (`reviews` collection, moderated by creator approval before appearing publicly).

### 2.3 Authenticated Freelancer Workspace
- **Dashboard (`/dashboard`):**
  - Top KPI summary (`Total Earned`, `Total Due`, `Overdue Amount`, `Invoices Issued`).
  - Interactive Monthly Earnings Trend comparison chart (`Paid` vs. `Invoiced` vs. `Last Year` in `RevenueComparisonChart` / `RevenueChartHeader`).
  - Recent Invoices list with leading status indicators (`Check` for Paid, `Clock` for Pending), quick status toggle, and delete action.
  - **Workspace Notes & Utils:** Rich BlockNote editor (`DashboardNotesPanel.tsx`) actively synced across devices per user via Firestore (`notes/dashboard_{uid}`) + `localStorage` cache, paired with a quick switcher to `/utils`.
  - **Client Reviews Card (`DashboardReviewsCupCard`):** Approved review showcase and shortcut to `/reviews`.
- **Clients & Retainers (`/clients`):** Client roster with generated client codes (`CL-YYYY-NNN`), monthly retainer vs. per-unit rate tracking, previous/next due dates, pending balance, CSV export, and per-client dashboard drilldown.
- **Work Log (`/work`):** Deliverable tracker for reels, videos, and creative tasks with shooting/delivery dates, media embeds, and Google Drive upload/sync (`/api/drive/*`).
- **Invoices & GST Billing (`/invoices`):**
  - Invoice creation, PDF/HTML print & download (`jspdf`, `html2canvas`), branded UPI QR generation, and due reminders.
  - Server-side GST profile & transactional numbering/cancellation (`/api/gst/profile`, `/api/gst/issue-invoice`, `/api/gst/issue-note`, `/api/gst/cancel-invoice`).
- **Reviews (`/reviews`), Client Intake Hub (`/onboarding`), Profile (`/profile`), Utils (`/utils`):**
  - Review moderation, QR code sharing for client intake, custom handle/UPI ID/API key management, and desktop/mobile utilities.
  - Global command search (`Cmd+K` / `SearchCommandPalette`) and Notification Bell (`NotificationBellPopover`).

### 2.4 Subscription Billing, Trials, Discounts & Coupons
- **Cardless 7-Day Free Trial (`/api/activate-trial`):** Zero-card trial with server-side anti-abuse (`trial_ledger` hashed UID/email/device/VPA checks).
- **Paid Plans (`src/shared/pricing.ts`):**
  - `Pro Monthly`: `₹79` 1st month (`₹109/mo` regular), `30` days (`pro_monthly`).
  - `Pro Quarterly`: `₹299`, `90` days (`pro_quarterly`).
  - `Pro Yearly`: `₹1,109`, `365` days (`pro_yearly`).
- **Tamper-Proof Payment Verification:**
  - `POST /api/create-subscription` (auto-renewing Razorpay Subscription or one-time Order fallback) and `POST /api/create-order` resolve prices strictly on the server.
  - `POST /api/verify-payment` & `POST /api/razorpay-webhook` enforce HMAC-SHA256 signature verification, payment ownership (`uid`), `INR` currency, and authoritative minimum payable amount before activating `entitlements/{uid}`.
  - Daily reconciliation cron (`0 0 * * *`, `worker/reconcile.ts`) syncs expired trials, grace periods (`3` days), and Razorpay states.
- **Admin-Managed Discounts & Coupon Codes (`src/shared/discounts.ts`, `worker/routes/discounts.ts`):**
  - **Plan Discounts (`campaign`):** Automatic time-bound `%` or flat `₹` discounts scoped to chosen plans (`monthly`, `quarterly`, `yearly`).
  - **Coupon Codes (`coupon`):** Custom or auto-generated codes (`A-Z0-9_-`, `3–24` chars) with configurable start/end timestamps, per-user limits, and optional global `maxRedemptions`.
  - **Security Controls:** Non-stacking best-discount calculation, `₹1` (`100` paise) minimum payable floor, scheduled start-time enforcement, server-bound `pendingOrderAmountPaise` on `entitlements/{uid}`, and idempotent `coupon_redemptions/{couponId}_{uid}` tracking.

### 2.5 Email, AI & Cross-Platform Delivery
- **Automated & Admin Emails (`worker/emailTemplates.ts`, `worker/emailDispatcher.ts`, `worker/routes/notifications.ts`):** Welcome emails, 1-day trial ending reminders, payment charged receipts, charge-failed/grace alerts, expiration notices, client payment due alerts, milestone celebrations, and admin broadcast campaigns via Resend + Gmail OAuth.
- **CrestFlow Guide & Onboarding AI (`/api/chat`, `/api/onboarding-chat`, `/api/ai/authorize`):** Domain-guarded Gemini assistant with Workers AI LoRA fallback and server-gated AI usage checks.
- **Desktop Auto-Updater & Licensing (`/api/updates/win/latest.yml`, `/api/license/activate`, `/api/license/refresh`):** Ed25519-backed desktop license activation and Windows NSIS release feed backed by `RELEASES_KV`.

### 2.6 Admin Command Center (`admin.crestflow.space`)
- **8-Module 4×2 Command Center (`src/components/AdminTab.tsx`):**
  1. `Quick Execute`
  2. `User Subscriptions`
  3. `Discounts & Coupons`
  4. `Platform History`
  5. `VIP Whitelist`
  6. `Admin Accounts`
  7. `Email & Mailer`
  8. `Portal Sitemap & Pages`
- **Admin Security & Cross-Subdomain SSO (`RULES/ADMIN_AUTH_RULES.md`, `worker/routes/adminSso.ts`):**
  - Admins signed into `crestflow.space` automatically receive an `HttpOnly; Secure; SameSite=Lax; Domain=.crestflow.space` HMAC-signed `cf_admin_sso` cookie (`POST /api/admin/sso-cookie`), exchanged on `admin.crestflow.space` via `GET /api/admin/sso-exchange` for a Firebase Custom Token.
  - Unauthenticated visitors on `admin.crestflow.space` see the Gmail Admin Portal sign-in screen.
  - Signed-in non-admin accounts see the `404 Page Not Found` screen (`NotFoundScreen`), while all `/api/admin/*` routes enforce `verifyAdminCaller`.

---

## 3. AWS Scalability Architecture

### 3.1 Service Mapping (Current Stack → AWS Equivalents)

| Current Component | AWS Target Service | Scaling & Operational Benefit |
|---|---|---|
| Cloudflare `ASSETS` (`./dist` SPA) | **Amazon S3 + Amazon CloudFront** | Global edge caching, immutable hashed asset caching (`Cache-Control: max-age=31536000`), OAC private S3 origin, SPA fallback (`404 -> /index.html`). |
| Cloudflare Worker (`worker/index.ts`) | **Amazon API Gateway (HTTP API) + AWS Lambda** *(or **AWS ECS Fargate** behind ALB)* | Lambda scales to thousands of concurrent executions automatically; ECS Fargate with ALB handles WebSockets (`server/liveChatHub.ts`) and long-lived connections natively. |
| `RATE_LIMIT_KV` | **Amazon ElastiCache (Valkey / Redis)** or **AWS WAF Rate-Based Rules** | Sub-millisecond distributed rate limiting across all regions/AZs for `/api/auth/*`, `/api/chat`, and `/api/validate-coupon`. |
| `RELEASES_KV` & `VIDEOS_BUCKET` (R2) | **Amazon S3 + CloudFront Signed URLs** | Virtually unlimited object storage (`11 9s` durability), multipart uploads via pre-signed PUT URLs, S3 Lifecycle rules for old releases. |
| Cloud Firestore (Data Store) | **Keep Firestore** *(hybrid)* **or Amazon DynamoDB** | DynamoDB On-Demand auto-scales read/write capacity with single-digit-ms latency and native conditional writes for atomic coupon/trial ledgers. |
| Firebase Auth | **Keep Firebase Auth** *(hybrid)* **or Amazon Cognito** | Supports Google OAuth, Email OTP via custom auth triggers, JWT verification at API Gateway Authorizer, and custom claims (`admin: true`). |
| Cloudflare Cron (`0 0 * * *`) | **Amazon EventBridge Scheduler** | Reliable, serverless cron triggers for `reconcile` and `processDueEmailJobs` with built-in retry and DLQ support. |
| Resend / Email Queue | **Amazon SES + Amazon SQS (with DLQ)** | Decouples email sending from checkout/webhook latency; handles burst campaigns with per-second SES rate smoothing. |
| Cloudflare Turnstile | **AWS WAF + Bot Control / CAPTCHA** | Protects public endpoints (`/api/notify/contact`, `/api/public-portfolio/*`, `/api/auth/*`) at the CloudFront edge before Lambda/ECS is invoked. |
| Worker Secrets (`wrangler secret`) | **AWS Secrets Manager + AWS KMS** | Automated key rotation, IAM-scoped access, and KMS asymmetric signing for Ed25519/RS256 license and SSO tokens. |

---

### 3.2 High-Level AWS Reference Architecture

```
                        ┌────────────────────────────────────┐
                        │        Amazon Route 53 (DNS)       │
                        │ crestflow.space | admin.crestflow  │
                        └─────────────────┬──────────────────┘
                                          │
                        ┌─────────────────▼──────────────────┐
                        │    Amazon CloudFront + AWS WAF     │
                        │ (Edge Cache, TLS, Rate/Bot Rules)  │
                        └───────┬───────────────────┬────────┘
                                │                   │
             Static SPA (/assets, /fonts)     /api/* & WebSockets
                                │                   │
                      ┌─────────▼─────────┐ ┌───────▼────────────────────────┐
                      │  Amazon S3 (SPA)  │ │ API Gateway / ALB + Lambda/ECS │
                      │  + Media Bucket   │ │ (Billing, Admin, AI, Invoices) │
                      └───────────────────┘ └───┬──────────┬─────────────┬───┘
                                                │          │             │
                          ┌─────────────────────▼──┐  ┌────▼─────┐  ┌────▼──────────┐
                          │ ElastiCache Redis/Valkey│  │ DynamoDB │  │  Amazon SQS   │
                          │ (Rate Limit, Hot Config)│  │(or Fire- │  │ + SES Worker  │
                          └────────────────────────┘  │  store)  │  │ (Emails/Hooks)│
                                                      └──────────┘  └───────────────┘
```

---

### 3.3 Tiered Scaling Blueprint

#### Stage 1: Early Production (`0 – 10,000` Monthly Active Users)
- **Compute:** S3 + CloudFront for the Vite SPA; HTTP API Gateway + AWS Lambda (`Node.js 22`, `arm64` Graviton2, `512 MB` memory) for `/api/*`.
- **Database:** Keep Firebase Auth + Firestore (minimizes migration risk) or use DynamoDB On-Demand (`PAY_PER_REQUEST`).
- **Async:** EventBridge Scheduler triggers a daily Lambda for `reconcile` and `processDueEmailJobs`.
- **Cost Profile:** Pay-per-request serverless; near-zero idle cost.

#### Stage 2: Growth (`10,000 – 100,000` Monthly Active Users)
- **Hot Config Caching:** Cache `pricing_config`, `discounts_config`, `hero_config`, and `publicProfiles/:username` in **ElastiCache Redis** (30–60s TTL, invalidated immediately on `/api/admin/discounts` or `/api/admin/settings` writes) to avoid repeated database reads on high-traffic `/pricing` and `/portfolio/:username` pages.
- **Webhook & Email Decoupling:** Return `200 OK` from Razorpay webhook ingress Lambda only after verifying `x-razorpay-signature` and pushing the event to **SQS FIFO** (`MessageGroupId = userId`). A consumer Lambda processes entitlement updates, receipts, and coupon redemptions without blocking Razorpay's webhook timeout.
- **Media Offload:** Serve portfolio videos and invoice PDFs directly via **CloudFront Signed URLs** backed by **Amazon S3**, eliminating compute bandwidth overhead.
- **WebSockets:** Move `liveChatHub` to **API Gateway WebSocket API** or **ECS Fargate** with Redis Pub/Sub.

#### Stage 3: High Scale (`100,000 – 1,000,000+` Monthly Active Users)
- **Multi-Region Active-Active:**
  - **Route 53** latency-based routing across `ap-south-1` (Mumbai, primary for Indian UPI/Razorpay users) and `us-east-1` / `eu-west-1`.
  - **DynamoDB Global Tables** for active-active sub-10ms reads/writes across regions.
  - **CloudFront Origin Shield** in front of S3 to collapse cache misses on viral creator portfolios.
- **Lambda Concurrency & Warmth:** Enable **Provisioned Concurrency** on latency-critical checkout routes (`/api/create-subscription`, `/api/create-order`, `/api/verify-payment`, `/api/validate-coupon`) to eliminate cold starts.

---

### 3.4 Payment, Coupon & Security Hardening on AWS

1. **Atomic Coupon & Trial Enforcement (Zero Race Conditions):**
   - When migrating `coupon_redemptions` and `trial_ledger` to DynamoDB, use **`TransactWriteItems`** with `ConditionExpression`:
     - Coupon global cap: `attribute_not_exists(maxRedemptions) OR redemptionCount < maxRedemptions`
     - Per-user cap: `attribute_not_exists(usageCount) OR usageCount < :perUserLimit`
     - Payment idempotency: `attribute_not_exists(paymentId)` in `processed_events`
   - Prevents concurrent checkout requests from exceeding `maxRedemptions` or double-counting a coupon.
2. **Authoritative Server-Side Pricing:**
   - Never trust client-supplied prices or Razorpay `notes` for discount amounts; always bind `pendingOrderAmountPaise` to the user's server-side entitlement/order record at order creation and verify `payData.amount >= expectedAmountPaise` and `payData.currency === 'INR'` in both `/api/verify-payment` and the webhook consumer.
3. **Edge & API Protection:**
   - **AWS WAF** managed rule sets (`AWSManagedRulesCommonRuleSet`, `AWSManagedRulesKnownBadInputsRuleSet`) + IP-based rate limits (`100 req / 5 min` on auth/coupon validation endpoints) to block credential stuffing and coupon brute-forcing.
   - **CORS & Host Isolation:** Enforce strict `ALLOWED_ORIGIN_PATTERNS` (`crestflow.space`, `admin.crestflow.space`) and `HttpOnly; Secure; SameSite=Lax; Domain=.crestflow.space` on `cf_admin_sso`.
4. **Secrets & Observability:**
   - Store `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FIREBASE_SERVICE_ACCOUNT`, `GEMINI_API_KEY`, and `CRON_SECRET` in **AWS Secrets Manager** (never in environment plain-text or client bundles).
   - Enable **AWS X-Ray** distributed tracing across API Gateway → Lambda → SQS → DynamoDB, plus **CloudWatch Alarms** on `5xx` error rate, SQS Dead-Letter Queue depth (`> 0`), and Razorpay webhook signature failure spikes.

---

### 3.5 CI/CD & Infrastructure as Code (IaC) on AWS

- **IaC:** Define CloudFront, S3, WAF, API Gateway, Lambda/ECS, DynamoDB, SQS, EventBridge, and Secrets Manager in **AWS CDK (TypeScript)** or **Terraform** so `staging` (`beta`) and `production` environments remain identical.
- **Zero-Secret GitHub Actions Deploy:**
  1. Run `npm run lint`, `npm run check:rules`, and `npm test`.
  2. Authenticate GitHub Actions to AWS via **IAM OIDC** (no long-lived `AWS_ACCESS_KEY_ID` secrets).
  3. Build SPA (`npm run build`), sync `./dist` to S3, invalidate CloudFront `/*`, and deploy Lambda/ECS artifacts via `cdk deploy` or `sam deploy`.
