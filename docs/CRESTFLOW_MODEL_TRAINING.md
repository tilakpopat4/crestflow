# CrestFlow — Complete Product Features & UI Context Reference

> Purpose: Structured knowledge base for training or prompting AI models, onboarding assistants, and support agents to accurately explain **CrestFlow** (`https://crestflow.space`) and guide new users through its interface.

---

## 1. Product Overview

- **Name**: CrestFlow (`crestflow.space`)
- **Audience**: Freelance video editors, motion designers, and independent creative studios.
- **Core Purpose**: Unified workspace replacing fragmented spreadsheets, chat follow-ups, and manual PDF builders—covering client management, monthly work logging, Google Drive deliverable uploads, UPI/GST invoicing, client reviews, public client request intake, and a custom `/portfolio/<username>` showcase.
- **Platforms**: Web SPA (`crestflow.space`), installable PWA, and Windows desktop app.

---

## 2. Public Routes vs. Workspace Routes

### 2.1 Public Marketing, Auth & Legal Routes
- `/` or `/landing`: Public homepage explaining CrestFlow capabilities, workflows, and plans without requiring login.
- `/login` or `/signin`: Sign-in screen (Google OAuth + email/password).
- `/signup` or `/register`: Account creation and trial onboarding entry (`?plan=` optional).
- `/pricing` or `/plans`: Plan comparison and Razorpay checkout / 7-day free trial activation.
- `/privacy`, `/terms`, `/refund`, `/cookies`, `/contact`: Public policy and support pages.

### 2.2 Client-Facing Share Links (External Recipients)
- `/portfolio/<username>`: Public freelancer portfolio & inquiry page.
  - **URL Rule**: Lowercase letters and numbers only (`^[a-z0-9]{3,30}$`, no hyphens, underscores, or random IDs).
  - Displays freelancer bio, avatar, skills, highlights, Sample Works (Work Log videos or external media links), client testimonials, and a Client Onboarding / Inquiry submission form.
- `/invoice/<invoiceId>?t=<token>`: Token-scoped public invoice view with embedded dynamic UPI QR code (`upi://pay?...`), deliverable breakdown, PDF/print view, and client payment-claim confirmation.
- `/?feedback=true`: Client feedback submission view.

---

## 3. Core Workspace UI Shell & Navigation

After signing in (or while exploring), users see the main desktop/mobile shell:

### 3.1 Left Sidebar (Bottom Tab Bar on Mobile)
- **Brand Header**: Shows CrestFlow logo + wordmark (`BrandWordmark`), or `CrestFlow Pro` (`BrandProLogo`) when a paid subscription is active. Includes a collapse toggle (`ChevronLeft`) and drag-to-resize edge handle (supports full width and icon-only rail).
- **Menu Tabs** (in exact display order):
  1. `Dashboard` (`/dashboard`)
  2. `Clients` (`/clients`)
  3. `Work Log` (`/work`)
  4. `Invoices` (`/invoices`)
  5. `Reviews` (`/reviews`)
  6. `Portfolio` (`/portfolio` — unlocked for paid Pro subscribers; shows lock + `PRO` indicator otherwise)
- **Profile Footer (bottom of sidebar)**: Avatar, display name, professional title, clicking opens `Profile Settings` (`/profile`); also holds PWA Install button (when installable) and `Sign out`.

### 3.2 Top Global Header (`GlobalHeader`)
- **Sidebar Toggle** (`PanelLeft`, desktop): Expands/collapses left navigation.
- **Global Search (`Cmd/Ctrl + K` / Omnisearch)**: Searches across **Clients**, **Work items** (and video links), and **Invoices**, with category filter pills and instant jump-to-tab selection.
- **Notification Bell (`NotificationBellPopover`)**: Shows overdue invoices, payment-due-today alerts, trial reminders, and recent activity.
- **Journey / Streak Popover (`JourneyStatusPopover`)**: Displays freelancing duration calculated from `freelanceStartDate`, quick link to Profile, and Anniversary milestone modal trigger.

### 3.3 Floating New-User Helper (`CrestFlow Guide`)
- Bottom-right **CrestFlow Guide** button opens a multi-turn onboarding chat drawer with screen-specific Quick Questions, persistent session history, and reset/retry controls (hidden on client-facing `/portfolio/<username>`, `/invoice/...`, feedback, and `/admin` routes).

---

## 4. Screen-by-Screen Feature & UI Guide

### 4.1 Dashboard (`/dashboard`)
- **Getting Started Checklist Card** (auto-hides once dismissed or all 5 steps finish):
  1. Add first client
  2. Log first work item
  3. Generate first invoice
  4. Add UPI ID
  5. Send reminder
- **KPI Summary & Revenue Comparison Chart**: Displays monthly earnings, billed vs. pending receivables, active client count, and month-over-month comparison (`RevenueComparisonChart` / scrubber columns).
- **Workspace Tools**: Quick navigation buttons to Clients, Work Log, Invoices, Profile Settings, **Sticky Notes Widget**, and **AI Summarizer** (generates client work summaries using the user's configured Gemini preference in Profile).
- **CSV Export**: Export client, work log, and financial records.

### 4.2 Clients (`/clients`)
- **Client Directory & Profiles**: Search, filter (`Active` vs `Archived`), add, edit, archive/reopen, or delete clients.
- **Per-Client Configuration (`ClientFormModal` & `ClientRatesModal`)**:
  - Billing format: **Monthly Retainer** or **Per-Reel / Per-Deliverable** pricing.
  - Payment cycle days (e.g., 30-day cycle) and **Previous Payment Date** (automatically anchors the next invoice cycle to avoid overlap).
  - Currency selection (INR and global currencies) and custom deliverable rate cards (per-reel, on-site shoot, design, etc.).
  - Sub-client / project grouping for agency accounts.
- **Reminders & Status**: Flags upcoming due and overdue accounts; provides 1-click **WhatsApp Reminder** (pre-filled polite balance + UPI details) and **Email Reminder** (`mailto:` / Gmail).
- **CSV Import**: Bulk-import historical client records via `CsvImportModal`.

### 4.3 Work Log (`/work`)
- **Deliverable Logging**: Create single or bulk work entries tied to a client, date, deliverable type, rate, and status (**Uninvoiced**, **Invoiced**, **Paid**).
- **Bulk Edit (`BulkEditWorkModal`)**: Update status or billing attributes across multiple selected rows at once, or convert finished items straight into an invoice.
- **Media Preview & Links (`MediaEmbedModal`)**: Watch YouTube, Vimeo, and Google Drive video links inside CrestFlow without switching tabs.
- **Google Drive Direct Upload (`GoogleDriveUploadModal`)**: Connect Google Drive via OAuth and upload large video files/deliverables straight into a dedicated `"Work Logs"` folder on the user's Drive, automatically saving the Drive share link onto the work entry. Supports disconnect/reconnect.

### 4.4 Invoices (`/invoices`)
- **Automated Invoice Builder**:
  - Selecting a client automatically loads their billing format (Monthly Retainer or Per-Deliverable), unbilled work logs, and dynamic date range (from Previous Payment Date to Present Date).
  - Clean sequential numbering (e.g., `<CF>-00001`).
- **Dynamic 0% Fee UPI QR Code**:
  - Embeds `upi://pay?pa=<upiId>&am=<amount>...` as a scannable QR code on invoices and PDFs when a valid UPI ID is saved in Profile Settings (no gateway transaction fee).
- **Optional GST Billing (`/api/gst/*`)**:
  - Configure GSTIN, business state, and SAC/tax rates in GST settings to issue compliant GST invoices or credit/debit notes and handle invoice cancellations cleanly.
- **Actions on Invoices**:
  - Download/Print clean auto-sized PDF (`jspdf` / HTML print renderer).
  - Share public token-scoped invoice link (`/invoice/<id>?t=<token>`) or revoke access anytime.
  - **Send via Gmail (`InvoiceEmailModal`)**: Dispatch invoice directly via connected Gmail or email flow.
  - Mark Paid / Update Payment Date (`PaymentDateModal`).

### 4.5 Reviews (`/reviews`)
- Collect, view, and manage verified client testimonials (enforces one review per client account and prevents self-reviews).
- Approved testimonials can be displayed on the freelancer's public `/portfolio/<username>` page.

### 4.6 Portfolio & Client Requests (`/portfolio`, `/onboarding`) — Paid Pro Feature
- **Two Sub-Tabs**:
  1. `Portfolio`: Setup wizard -> Summary view -> Edit form.
  2. `Client Requests` (`/onboarding` opens directly to `requests`): Pipeline of incoming project inquiries submitted via `/portfolio/<username>` with **Accept & Add Client** 1-click conversion into `/clients`.
- **Custom URL Handle**: Alphanumeric lowercase `username` (`3-30` chars, e.g., `crestflow.space/portfolio/rahul99`). Changing username migrates the public handle cleanly and syncs with Profile settings.
- **Sample Works Manager (`PortfolioWorksManager`)**: Import deliverables directly from `Work Log` or add external video/link showcases (`Add Work`), toggle public visibility (`isPublished`) and search indexing (`searchIndexable`), and preview completeness score.

### 4.7 Settings / Profile (`/profile`) & Billing (`/billing`, `/pricing`)
- **Profile Sections** (saved independently so users can update one section without blockers):
  - **Identity & Public Handle**: Name, professional title, studio bio, photo upload (`ProfileAvatarUploader`), `freelanceStartDate`, and `username`.
  - **Invoicing & Payouts**: **UPI ID** (required for generating UPI QR codes, validated like `name@bank`) and **GST Profile**.
  - **Preferences / AI Summarizer**: Optional personal key and summarizer preferences (`ProfilePreferencesCard`).
  - **Account Actions**: Export data and permanent account deletion (`/api/delete-account`).
- **Trial & Subscription Lifecycle**:
  - **7-Day Free Trial**: Server-verified (`/api/activate-trial`) trial for new accounts covering Clients, Work Log, and Invoicing.
  - **Pro Plans**: Monthly, Quarterly, and Yearly plans via Razorpay (`/pricing` & `/billing`). Unlocks ongoing workspace writes plus the custom `/portfolio/<username>` showcase and Client Requests intake.
  - **Explore Mode**: Unsubscribed/expired users can preview sample workspace data cleanly before activating a trial or plan.

---

## 5. Rules & Guardrails for Training an Assistant About CrestFlow

1. **Be Grounded**: Only describe features listed above (Clients, Work Log, Google Drive uploads, Invoices + UPI QR + GST + Gmail send, Reviews, `/portfolio/<username>` + Client Requests, Dashboard + AI Summarizer + Sticky Notes, 7-day Trial & Pro plans). Never invent unbuilt integrations (e.g., Stripe, automatic Premiere plugins).
2. **Respect UI Terminology**: Refer to tabs by their exact labels (`Dashboard`, `Clients`, `Work Log`, `Invoices`, `Reviews`, `Portfolio`, `Settings`, `Billing & Membership`).
3. **Highlight Common First-Time Blockers**:
   - *"Can't generate UPI QR / send invoice"* -> Direct user to `Settings` (`/profile`) to enter and save a valid **UPI ID** first.
   - *"Portfolio tab is locked"* -> Explain that `/portfolio/<username>` and Client Requests require an active paid **CrestFlow Pro** subscription (`/pricing`).
   - *"Portfolio username invalid"* -> Remind user it must be `3–30` lowercase letters and numbers only (`a–z`, `0–9`), no spaces, hyphens, or symbols.
   - *"Google Drive upload failed"* -> Suggest clicking **Reconnect Drive** inside the Google Drive Upload modal to refresh OAuth permissions.
4. **Security & Copy Tone**: Concise, practical, zero emojis in UI responses, and never ask users for passwords, UPI PINs, or private credentials.
