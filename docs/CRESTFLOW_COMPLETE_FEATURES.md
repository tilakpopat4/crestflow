# CrestFlow — Complete Product Feature Reference & Knowledge Handbook

> **Scope:** Authoritative, end-to-end documentation of every feature in **CrestFlow** (`crestflow.space`), covering the complete freelancer workspace, public client portals (Direct Portfolio Onboarding, Shared UPI Invoices, Verified Client Reviews), cross-platform apps (Web, PWA, Windows Desktop, Android), planned **Utils** daily-tools hub, and an internal **Admin Command Center** appendix.
>
> **Status Tags Used in This Document:**
> - **[Live]** — Built and active in the current CrestFlow application.
> - **[Pro Only]** — Requires an active paid CrestFlow Pro subscription (Monthly, Quarterly, Yearly, or Lifetime).
> - **[Planned / Roadmap]** — Workspace entry point exists; individual tools are scheduled for upcoming rollout.
> - **[Internal / Admin Only]** — Restricted to authorized administrators on `admin.crestflow.space`.

---

## Table of Contents

1. [Product Overview & Target Audience](#1-product-overview--target-audience)
2. [Authentication, Access States & Onboarding](#2-authentication-access-states--onboarding)
3. [Global Navigation, Floating Header & Workspace Shell](#3-global-navigation-floating-header--workspace-shell)
4. [Dashboard & Workspace Tools](#4-dashboard--workspace-tools)
5. [Clients Management & Individual Client Dashboards](#5-clients-management--individual-client-dashboards)
6. [Public Portfolio Studio & Direct Client Onboarding](#6-public-portfolio-studio--direct-client-onboarding)
7. [Work Log & Google Drive Deliverables](#7-work-log--google-drive-deliverables)
8. [Invoicing, UPI QR Payments & Indian GST Compliance](#8-invoicing-upi-qr-payments--indian-gst-compliance)
9. [Client Reviews & Verified Testimonials](#9-client-reviews--verified-testimonials)
10. [Utils Page (`/utils`) — Daily Freelancer Toolkit](#10-utils-page-utils--daily-freelancer-toolkit)
11. [Profile, Settings, Data Portability & Account Deletion](#11-profile-settings-data-portability--account-deletion)
12. [Plans, Pricing, Trial & Billing Lifecycle](#12-plans-pricing-trial--billing-lifecycle)
13. [CrestFlow Guide AI Onboarding Assistant](#13-crestflow-guide-ai-onboarding-assistant)
14. [Error Screens (Retro TV 404), Legal & Support Pages](#14-error-screens-retro-tv-404-legal--support-pages)
15. [Cross-Platform Support (Web, PWA, Windows, Android)](#15-cross-platform-support-web-pwa-windows-android)
16. [Verified Unsupported Features & Product Boundaries](#16-verified-unsupported-features--product-boundaries)
17. [Internal Appendix: Admin Command Center (`admin.crestflow.space`)](#17-internal-appendix-admin-command-center-admincrestflowspace)

---

## 1. Product Overview & Target Audience

CrestFlow is an all-in-one freelancing operations platform built for freelance video editors, designers, developers, content creators, consultants, and independent studios in India and globally. It unifies the full client lifecycle into a single workspace:

1. **Acquire clients** through a custom public portfolio (`crestflow.space/portfolio/<username>`) with built-in **direct client onboarding** and lead capture.
2. **Organize clients & sub-clients** with per-deliverable or monthly retainer rates, currencies, GSTIN details, and payment cycles.
3. **Track deliverables** in the Work Log with bulk editing, media preview embeds, and direct Google Drive uploads.
4. **Get paid faster** via branded PDF invoices, Gmail API delivery, private token-scoped public invoice links, scannable zero-commission UPI QR codes, client UTR payment claims, and Indian GST/GSTR-1 compliance.
5. **Build social proof** through Google-verified client reviews displayed on both the Dashboard and Public Portfolio.
6. **Work faster daily** with rich BlockNote workspace notes, optional Gemini AI work summaries, and the dedicated **Utils** (`/utils`) everyday toolkit hub.

---

## 2. Authentication, Access States & Onboarding

### 2.1 Sign In & Sign Up (`/login`, `/signup`) **[Live]**
- **Continue with Google**: One-click Google OAuth popup authentication.
- **Email & Password**: Switch between **Sign In** and **Sign Up** tabs. Sign Up requires **Full Name**, **Email**, and **Password** (minimum 6 characters).
- **Trial Promise**: *"7-day free trial, no card needed, no automatic charge."*
- **Blocked Account Guard**: Restricted or blocked accounts see a dedicated blocked-account notice instead of loading workspace data, with a **Sign Out** option.

### 2.2 Access States & Lifecycle **[Live]**
| Access State | Workspace Behavior | Write Access | Data Export |
| :--- | :--- | :--- | :--- |
| **Explorer Mode (`none`)** | Loads realistic sample data across Dashboard, Clients, Work Log, Invoices, and Reviews (`Sample data` badge shown). | Locked (clicking write buttons opens Upgrade Sheet). | Sample preview only |
| **7-Day Free Trial (`trialing`)** | Full workspace access for 7 days. No card required, no auto-charge. Portfolio remains **Pro Only**. | Full (except Portfolio) | Full CSV & JSON |
| **Active Pro (`active`)** | Monthly, Quarterly, or Yearly paid subscription via Razorpay. Unlocks Public Portfolio & Direct Onboarding. | Full | Full CSV & JSON |
| **Lifetime Pro (`lifetime`)** | Complimentary or VIP-granted permanent Pro access (`Valid until: Never`). | Full | Full CSV & JSON |
| **Grace Period (`grace`)** | 3-day grace window if a renewal fails; displays top banner with **Update payment**. | Full during grace | Full CSV & JSON |
| **Expired / Suspended** | Read-only mode preserving all historical data; displays **Reactivate** / **Export CSV** actions. | Locked | Full CSV & GSTR-1 |

### 2.3 3-Step Workspace Setup Wizard **[Live]**
Automatically opens after starting a trial or signing up with an incomplete profile (*"Takes under 30 seconds"*):
1. **Step 1 — Set up your creator identity**: **Full name \***, **Primary service / role \*** (with quick chips: `Video Editor`, `UI/UX Designer`, `Web Developer`, `Graphic Designer`, `Content Writer`, `Consultant`, `Photographer`, `Freelancer`), and optional **Phone number**.
2. **Step 2 — Add your first client (Optional)**: **Client or brand name**, **Client email**, and **Default rate (INR)**. Can be skipped by leaving the client name blank.
3. **Step 3 — Add UPI ID for instant invoices**: **UPI ID / VPA** (e.g., `yourname@okicici`), validated for `name@bank` format. Finish with **Create First Invoice** (jumps to `/invoices`) or **Open Dashboard**.

### 2.4 Getting Started Checklist **[Live]**
Tracks five setup milestones: adding a client, logging work, generating an invoice, configuring a UPI ID, and sending a payment reminder. Each step links directly to its target screen, displays **Completed** when finished, and hides automatically once all five steps are done or dismissed.

---

## 3. Global Navigation, Floating Header & Workspace Shell

### 3.1 Floating Bubble Top Bar (`GlobalHeader`) **[Live]**
- **Brand Logo Pill**: Clicking CrestFlow logo/wordmark returns to `/dashboard`.
- **Expandable Global Search Pill (`ExpandableSearchPill`)**:
  - Starts as a compact circular search bubble (`Open workspace search`) and expands smoothly on click, **`Cmd+K` / `Ctrl+K`**, or **`/`** (`Escape` collapses when empty).
  - Real-time cross-workspace search across **Clients**, **Work Logs**, and **Invoices** with category tabs (`All`, `Clients`, `Work Logs`, `Invoices`).
  - Clicking a result navigates directly to that client dashboard, work log filter, or invoice record.
- **Freelancing Journey Badge & Popover**:
  - Shows **`+ Start Date`** (or **`+ Date`** on mobile) until configured; once set, displays total **`days worked`**.
  - Opens the **Freelancing Journey** popover showing total days worked, formatted duration, upcoming career milestone countdown, **`Edit Date`** shortcut, and **`View Celebration Card`** when an anniversary milestone is reached (opens the `AnniversaryModal` with milestone stats and celebration particles).
- **Notification Bell Popover**:
  - Alerts on client payments due today or overdue (excludes closed clients) and 7-day trial ending soon (within 24 hours).
  - Includes one-click **WhatsApp reminder**, **Email reminder**, **Copy reminder**, **View plans**, individual dismiss, and clear all.
- **Issue Invoice Quick Pill**: Appears on every workspace tab except `/invoices` (`Issue Invoice` on desktop, `Issue` on mobile) to jump directly to invoice creation.
- **Mobile Top-Right Actions**: Quick access to **Open Profile Settings** and **Sign Out**.

### 3.2 Flippable Membership Card (`SubscriptionHoverCard`) **[Live]**
- Compact interactive credit/debit-style membership card displaying the CrestFlow logo, tier name (`Lifetime`, `Pro Monthly/Quarterly/Yearly`, `7-Day Free Trial`, `Preview`), cardholder name, and remaining days badge.
- Hovering flips the card to reveal **Member Since** and **Valid Until** dates; clicking opens Pricing or the Upgrade Sheet.

### 3.3 Centered Floating Bottom Navigation Dock (`Sidebar`) **[Live]**
- Fixed bottom navigation dock with 6 primary tabs: **Dashboard**, **Clients**, **Work Log**, **Invoices**, **Reviews**, and **Portfolio** (displays lock icon + `PRO` badge if not on a paid plan).
- **Account Menu (`Open account menu`)**: Displays user avatar and opens **Profile & Settings**, **Install App** (when PWA prompt is available), and **Sign Out**.
- **Dock Collapse**: Desktop/tablet users can click **Minimize dock** to collapse into a compact current-tab pill and click **Show navigation dock** to restore.
- **Mobile Adaptation**: Renders icon-only dock buttons with tooltips/focus labels for thumb-friendly navigation.

### 3.4 Smooth Scrolling & Accessibility **[Live]**
- Powered by GSAP ScrollSmoother (with non-blocking resize handling) and Motion transitions that automatically disable animations under `prefers-reduced-motion`.

---

## 4. Dashboard & Workspace Tools

Route: `/dashboard` (also `/`) **[Live]**

### 4.1 Legacy Local Data Migration
- Automatically detects legacy browser `localStorage` client/work data and surfaces a **Migrate Local Data** action button at the top of the Dashboard to move records into the cloud Firestore workspace.

### 4.2 Four Financial KPI Cards (`DashboardKpiGrid`)
- **Earned / Month (`Settled revenue`)**: Sum of invoices marked `Paid` whose `Payment Received On` date falls in the current calendar month.
- **Total Due (`Pending` / `Active clients`)**: Sum of `Pending` invoices across active (non-closed) clients.
- **Overdue (`Past due date`)**: Sum of `Pending` active-client invoices older than each client's payment cycle (default 30 days). Displays `Follow up` when overdue invoices exist, or `On time` / `Healthy` when clear.
- **Issued (`This month`)**: Count of invoices created during the current calendar month.
- Clicking the action arrow on any KPI card navigates directly to `/invoices`.

### 4.3 Interactive Revenue Comparison Chart (`RevenueComparisonChart`)
- Visualizes monthly settled revenue vs. invoiced totals over time with interactive hover/scrubbing columns (`RevenueScrubberColumns`), tooltip breakdowns (`CorbelRevenueTooltip`), tabular comparison view (`RevenueComparisonTable`), and clean empty state when no invoices exist.

### 4.4 Recent Active Invoices (`DashboardRecentInvoices`)
- Lists recent invoices for active clients (newest first).
- One-click payment status toggle opens the **Payment Date** modal (`Confirm Paid`, `Update Date`, `Mark as Pending (Unpaid)`).
- Deleting an invoice prompts confirmation and automatically resets linked work items back to `Uninvoiced`.

### 4.5 Notes & Utils Workspace Panel (`Workspace Tools`)
Located in Row 2 alongside Recent Invoices, with header pills for **Notes**, **Utils**, and optional **AI Summarizer**:
- **Notes (`DashboardNotesPanel`)**: Rich block-based document editor powered by **BlockNote** (`@blocknote/react` + `@blocknote/mantine`, without AI extensions). Supports headings, paragraphs, bullet/numbered/check lists, inline text formatting, slash commands (`/`), and debounced per-user browser autosave (`localStorage`, keyed by user UID).
- **Utils Pill**: One-click shortcut to the dedicated `/utils` daily tools workspace.
- **AI Summarizer (`AISummarizer`)**: Visible when enabled globally by Admin. Uses the user's configured Gemini API key to summarize client deliverables across a chosen client or date range for status updates or invoice notes.

### 4.6 Full-Width Client Reviews Cup Card (`DashboardReviewsCupCard`)
- Displays overall average rating (`/ 5.0`) and total review count alongside a GSAP-animated monochrome filling glass coffee cup (`MonochromeCoffeeCupSvg`).
- Includes interactive **1 to 5 coffee-cup preview buttons** (`Preview 1–5 out of 5 cup fill`) to scrub the fill animation, the 2 most recent client review snippets, and an **All Reviews** button jumping to `/reviews`.

---

## 5. Clients Management & Individual Client Dashboards

Route: `/clients` **[Live]**

### 5.1 Incoming Portfolio Leads Banner (`ClientLeadsSection`)
- Pending leads submitted directly via the freelancer's public portfolio appear at the top of `/clients` so new inquiries are never missed, with quick actions to review, accept, or decline (or **Reactivate** if the plan is expired).

### 5.2 Client Directory & Filtering
- **Search**: Real-time search by client name, sub-client name, or email (`Search clients by name, sub-client, or email...`).
- **Filter Tabs**: `All Clients`, `Payment Due`, `Up to Date`, `Closed`, plus **Reset Filters** when no matches appear.
- **Client Form Modal (`Add New Client Profile` / `Edit Client Profile`)**:
  - Core fields: `Client Name *`, `Phone Number *`, `Last Payment Received Date *`, `Email Address (Optional)`, `Instagram (Optional)`, `Acquisition Source`, `Work Experience (Optional)`.
  - Billing configuration: Currency selector, billing basis (**Per-Reel / Deliverable** with `Default Rate per Reel`, or **Monthly Retainer** with `Fixed Monthly Retainer`), and payment cycle days (default 30).
  - **Client GST Fields (`ClientGstFields`)**: Business type (Business vs. Individual), Client GSTIN, Legal Name, State Code, and Billing Address for B2B GST invoicing and GSTR-1 classification.
- **Archive & Reopen**: Close inactive clients so they are excluded from active `Total Due`, `Overdue`, and payment reminder notifications; filter by `Closed` to restore them anytime.

### 5.3 Individual Client Dashboard (`ClientDashboard`)
Clicking any client card opens their scoped workspace with:
- **Work Logs Tab**: All deliverables logged specifically for this client.
- **Invoices Tab**: Full history of `Paid` and `Pending` invoices for this client with payment recording.
- **Rates & Info Tab**: Review and update agreed currency, billing basis, and default deliverable/retainer rates.
- **Sub-Clients Management (`SubClientsModal`)**: Ideal for agencies/studios managing multiple brands under one parent client; stores sub-client names and optional codes that populate the `Sub-Client` dropdown in Work Log.
- **Quick Actions**: **Request Review** (copies client-specific feedback URL with `Link Copied!` feedback) and WhatsApp payment reminder.

### 5.4 CSV Bulk Import & WhatsApp Reminders
- **CSV Import (`CsvImportModal`)**: Upload `.csv` files up to **5 MB** to bulk-import clients, work logs, or invoices with client-side extension/size/column validation.
- **WhatsApp Payment Reminders**: Opens WhatsApp with a pre-filled payment reminder summarizing the pending balance using the client's saved phone number.

---

## 6. Public Portfolio Studio & Direct Client Onboarding

Routes: `/portfolio`, `/onboarding` (alias `/client-onboarding`), and Public URL `crestflow.space/portfolio/<username>` **[Live] [Pro Only]**

> **Plan Requirement:** The Portfolio builder, published `/portfolio/<username>` page, and Client Requests inbox are exclusive to paid CrestFlow Pro subscribers (Monthly, Quarterly, Yearly, or Lifetime) and are locked during Explorer mode and the 7-Day Free Trial.

### 6.1 4-Step Portfolio Setup Wizard (`PortfolioSetupWizard`)
First-time Pro subscribers are guided through four structured steps:
1. **Basic Identity & Portfolio URL**: Claim a unique lowercase letters-and-numbers username (3–30 characters, no spaces/symbols, no reserved words) activating `/portfolio/<username>`, plus `Display Name *`, `Role / Job Title`, and `Hero Headline (max 80 chars)`.
2. **Availability & Bio**: Configure `Availability` (`Open for new projects`, `Limited availability`, or `Not taking new clients`), `Reply Time` (default `within 24 hours`), `Location (optional)`, `Primary CTA Label` (default `Work with me`), and `Short Bio`.
3. **Skills, Highlights & Services**: Add comma-separated `Tools & Skills` (up to 20), line-separated `Highlights` (up to 8), and structured `Services` (`Service name` + optional `Starting ₹` price) which automatically generate interactive tabs for sample works.
4. **Sample Works & Visibility**: Add sample works directly from existing **Work Log** items or external media URLs, assign them to service categories, reorder them, configure section visibility/order (`works` and `testimonials`), and save.

### 6.2 Portfolio Editor, Preview, Publish & Analytics
- **Summary & Completeness Score (`PortfolioDetailsSummary`)**: Displays profile completeness percentage, live `/portfolio/<username>` URL, **`Open Preview`**, **`Open Live`**, **`Edit Details`**, and one-click **`Published (Unpublish)` / `Unpublished (Publish)`** toggle.
- **Additional Profile Controls (`PortfolioIdentityForm`)**: Extended `About` text (up to 5,000 chars), allowlisted HTTPS `Cover Image URL`, and sanitized HTTPS social links (Instagram, YouTube, LinkedIn, Website).
- **Weekly View Analytics (`PortfolioSharePanel`)**: Tracks weekly portfolio visits (shows *"No views recorded yet this week."* until visitors arrive).
- **Accessible Dark Studio Theme**: Uses the `studio_dark` visual theme with WCAG-checked accent contrast (`resolveAccessibleAccent`).

### 6.3 End-to-End Direct Client Onboarding from Portfolio **[Core Flow]**
Prospective clients can discover a freelancer's work and onboard themselves **directly from the public portfolio page with zero friction and no account required**:

1. **Discovery & Evaluation (`/portfolio/<username>`)**:
   - Visitors see a scroll progress indicator, hero identity with availability badge and reply window, clickable service chips (jumping smoothly to the corresponding work tab), About section, service-tabbed Sample Works gallery, fullscreen media Lightbox (`PortfolioWorkLightbox` with inline *"Work with me"* CTA), and verified Client Testimonials.
   - On mobile screens, a sticky bottom CTA bar appears after scrolling past the hero when requests are open.
2. **Direct Project Brief Submission (`PortfolioHireSection` — `#hire`)**:
   - Clicking the hero CTA, mobile sticky CTA, or lightbox CTA scrolls smoothly to **"Let's work together"**.
   - Visitors fill out the built-in onboarding brief:
     - **Your name \*** (required)
     - **Email \*** (required)
     - **WhatsApp / Phone (optional)**
     - **Project type** (auto-populated dropdown of the freelancer's Services + `Other`, or free-text if no services are listed)
     - **Budget range** (e.g., `₹15,000 - ₹30,000`)
     - **Timeline** (e.g., `2 weeks`)
     - **Project description \*** (required, up to 2,000 characters)
     - **Reference links (optional, https://)**
     - **Consent checkbox** (*"I agree that my details are shared with [Freelancer] to respond to this inquiry."*)
   - **Spam & Bot Protection**: Includes a hidden honeypot field (`websiteTrap`) and **Cloudflare Turnstile** human verification before submitting to `POST /api/public/portfolio/<username>/submit`.
   - **Confirmation**: Displays **"Request received"** with expected reply window and a **"Send another request"** reset option.
   - **Availability Pause**: If the freelancer sets availability to `Not taking new clients` (or if the freelancer's Pro plan has been inactive past the 30-day pause threshold), the form automatically locks and displays **"Not accepting new requests right now"**.
3. **Freelancer Lead Management & One-Click Client Conversion**:
   - Every submitted brief appears immediately in **Portfolio -> Requests** (also accessible directly via `/onboarding` or `/client-onboarding`) AND at the top of **Clients**.
   - **Portfolio -> Requests (`PortfolioRequestsPanel`)** provides:
     - Three live stat cards: **Pending**, **Accepted**, and **Total Requests**.
     - Real-time keyword search (`Search requests...`) across company, contact name, email, and project brief.
     - Status filter tabs with live counts: `pending`, `accepted`, `declined`, `all`.
   - **Request Actions (`OnboardingRequestCard`)**:
     - Shows company/client name, contact person, submission date, status, proposed rate (if provided), full project details, and clickable `tel:`, `mailto:`, and Instagram links.
     - **Accept**: Marks the lead accepted and **automatically creates a new Client profile** in **Clients** prefilled with the lead's contact details and project notes so the freelancer can begin logging work and invoicing immediately.
     - **Decline**: Moves the inquiry to `Declined`.
     - **Restore**: Moves a declined inquiry back to `Pending`.
     - **View client**: Jumps straight from an accepted lead to `/clients`.

*(Note: A standalone `PublicOnboardingForm` intake variant also exists with `Company / Client *`, `Contact Name *`, `Phone *`, `Email *`, `Instagram / Website`, `Rate (₹/reel)`, `Details *`, Turnstile check, and `Clear` / `Submit` controls.)*

---

## 7. Work Log & Google Drive Deliverables

Route: `/work` (alias `/work-log`) **[Live]**

### 7.1 Logging & Managing Deliverables
- **Log Work Form (`WorkLogFormCard`)**: Select `Client`, optional `Sub-Client` (if configured on parent client), `Date`, `Description` (`Deliverable name`), optional `Link` (`Drive, YouTube, or Instagram URL`), `Qty`, and `Rate`.
- **Retainer Mode Awareness**: Selecting a monthly retainer client automatically hides the per-item rate input and displays **`Included in retainer`**, tracking deliverables for reporting without adding extra per-item charges.
- **Statuses**: Automatically tagged **`Uninvoiced`** on creation and flips to **`Invoiced`** when pulled into an invoice (reverts back to `Uninvoiced` if that invoice is deleted).
- **Toolbar**: Search (`Search...`), sort order toggle (`Newest` / `Oldest`), and closed-client visibility toggle (`Closed` / `Hide Closed`).

### 7.2 Bulk Editing & Automatic Invoice Sync (`BulkEditWorkModal`)
- Select multiple entries via checkboxes to **Bulk Edit**, **Bulk Delete**, or **Deselect all**.
- Independently toggle fields to update across all selected rows:
  - `Update Rate (₹)`
  - `Update Date Completed`
  - `Update Quantity`
  - `Update Description` with 3 modes: **Replace completely**, **Append to end**, or **Prefix to beginning**
  - `Change Client / Sub-Client`
  - `Update Video / Deliverable Link` (**Set link URL** or **Clear existing links**)
- **Automatic Invoice Sync**: When bulk-edited items are already linked to invoices, CrestFlow displays **`Automatic Invoice Sync Active:`** and safely updates linked records.

### 7.3 Direct Google Drive Upload & Media Embeds
- **Google Drive Integration (`GoogleDriveUploadModal`)**: Connect a Google account via client-side OAuth and upload one or multiple deliverable files directly into an automatically created **`"Work Logs"`** folder in Google Drive. Automatically populates the shareable link into the Work Log entry.
- **Media Preview Modal (`MediaEmbedModal`)**: Preview attached Google Drive, YouTube, and Instagram deliverable URLs directly inside the workspace without leaving the page.

---

## 8. Invoicing, UPI QR Payments & Indian GST Compliance

Routes: `/invoices` (alias `/invoice`) and Public Link `/invoice/<invoiceId>?t=<token>` **[Live]**

### 8.1 Creating & Editing Invoices (`InvoiceFormCard`)
- **Two Billing Modes**:
  - **Deliverables**: Automatically pulls `Uninvoiced` work items for the chosen `Client` within the selected `From` and `To` date range, with editable quantities and rates.
  - **Retainer**: Bills the client's fixed monthly retainer amount with a clean service description.
  - Choosing a client automatically defaults to their configured billing basis (can still be overridden per invoice).
- **Adjustments**: Add optional **`Discount`**, **`Extra Cost`** (rush fees/add-ons), and rounding.
- **Sequential Numbering**: Automatically assigns unique sequential numbers (e.g., `CF-00001`, `CF-00002`, or custom GST prefix configured in Profile).
- **Per-Invoice UPI Override**: Defaults to the Profile's `UPI ID / VPA`, with an optional per-invoice `UPI ID` override field.
- **Edit & Delete**: Click Edit on any invoice to switch the form to `Edit Invoice`; deleting an invoice resets linked work items back to `Uninvoiced`.

### 8.2 PDF Generation & Email Delivery
- **Branded PDF Download (`Download PDF`)**: Generates a print-ready PDF with itemized breakdown, adjustments, GST breakdown (if enabled), and embedded scannable UPI QR code. Requires a valid UPI ID configured first (`Configure UPI ID` prompt shown if missing).
- **Direct Gmail Delivery (`InvoiceEmailModal`)**:
  - Editable `Subject` and `Message Body` with automatic `PDF Ready` attachment indicator.
  - **Send via Gmail**: Dispatches directly through the user's authorized Gmail API with the PDF attached.
  - **Fallbacks**: **Copy Text** (copies email body) and **Mail App** (opens default `mailto:` client).

### 8.3 Token-Scoped Public Invoice Links, UPI QR & Client Payment Claims
- **Share, Rotate & Revoke**: Generate a private link (`/invoice/<id>?t=<token>`) via **`Copy or rotate client payment link`**. Rotating or clicking **`Revoke public invoice link`** immediately invalidates older URLs (revoked visitors see the Retro TV unavailable state).
- **Client Payment Experience (`PublicInvoicePage` & `PublicInvoicePaymentBox`)**:
  - Displays itemized invoice, GST breakdown (if applicable), scannable **`Pay directly via UPI`** QR code, **`Copy UPI ID`**, and mobile **`Pay with UPI app`** deep link.
  - **Client Payment Claim (`Confirm your UPI payment`)**: Clients submit optional `Your name`, `UPI UTR / transaction ID`, and `Note for freelancer`, receiving *"Payment claim recorded."*
- **Freelancer Verification**:
  - Invoices with submitted claims highlight **`Confirm claim`** (*"Client notified payment. Click to confirm Paid."*).
  - Clicking confirms settlement and marks the invoice `Paid` (claims never auto-mark paid without freelancer confirmation).
  - Manual settlement via the **Payment Date** modal supports `Confirm Paid`, `Update Date`, and `Mark as Pending (Unpaid)`.

### 8.4 Indian GST Billing & GSTR-1 CSV Export (`GstReportsPage`)
- **Three GST Modes** (configured in Profile & Settings):
  1. **Unregistered** — No GST charged.
  2. **Regular GSTIN (Tax Invoice)** — Validates 15-character GSTIN, auto-derives State Code and PAN, validates Rule 46 compliance, supports SAC codes, and calculates **CGST + SGST** (intra-state) or **IGST** (inter-state).
  3. **Composition Scheme (Bill of Supply)** — 0% tax, intra-state only.
- **Export of Services under LUT**: Regular GSTIN users can save LUT Number and Financial Year to classify zero-rated exports under **`EXP-WOPAY`**.
- **Credit Notes, Debit Notes & Cancelled Invoices**: Handled cleanly in **`CDNR`** reporting; cancelled and draft invoices are excluded from taxable totals.
- **GSTR-1 CSV Export**: Filter by **Financial year** and **Month filter** (`All months` or single month), inspect `Taxable value`, `CGST`, `SGST`, and `IGST`, and click **`Export GSTR-1 CSV`** (categorizing B2B, B2CL, B2CS, CDNR, and EXP-WOPAY). Accessible even when a plan is expired. *(CrestFlow prepares CA-ready CSVs and does not directly file returns on the GST portal.)*

---

## 9. Client Reviews & Verified Testimonials

Routes: `/reviews` and Public Feedback Link `/?feedback=true&freelancerId=<uid>&clientId=<id>` **[Live]**

- **Rating Overview**: Displays overall average star rating, total count, and 1-to-5 star breakdown.
- **Request Review (`ReviewRequestCard`)**: Select a client from the dropdown and click **`Copy`** (`Copied`) or **`Email`** to share their personalized feedback link. (Also available directly from any Client Dashboard.)
- **Verified Submission (`ClientFeedbackForm`)**:
  - Clients must **sign in with Google** to verify authenticity (*"You must sign in with Google to leave a review."*).
  - Self-reviews are blocked (*"You cannot review your own creator profile."*).
  - Collects star rating (1–5), project name, client name, and written testimonial.
- **Search, Filter & Manage**: Filter by star rating (`All`, `5`–`1`), search by client/project/text (`Search reviews...`, `Clear`), and delete unwanted reviews (active trial/Pro required; expired accounts see `Reactivate to respond`).
- **Automatic Syndication**: Reviews automatically populate the Dashboard's **Client Reviews Cup Card** and (when enabled) the Public Portfolio's testimonials section.

---

## 10. Utils Page (`/utils`) — Daily Freelancer Toolkit

Route: `/utils` (Shortcut: Dashboard -> **Notes & Utils** -> **Utils** pill)

### 10.1 Current Live State **[Live]**
- The `/utils` workspace route and Dashboard **Utils** navigation pill are live, presenting a clean dedicated **Workspace -> Utils** page with a **`Back to Dashboard`** action (`Utils workspace ready.`).

### 10.2 Planned Daily Freelancer Tools Suite **[Planned / Roadmap]**
The `/utils` hub is designed as an all-in-one, browser-native everyday toolkit eliminating the need for freelancers and creators to jump across ad-heavy third-party utility sites. Planned tool categories include:

#### A. File & Document Conversion Tools **[Planned]**
- **Image Format Converter**: Instant client-side conversion between PNG, JPG/JPEG, WebP, AVIF, and SVG-to-PNG with quality controls.
- **Image Compressor & Resizer**: Shrink image file sizes for web/portfolio uploads, batch resize to social presets (Instagram 4:5, Reels 9:16, YouTube 16:9, Square 1:1).
- **PDF Toolkit**: Merge multiple PDFs (e.g., invoice + contract + brief), split/extract pages, compress large PDFs for email attachments, and convert Images-to-PDF or PDF-to-Images.
- **Audio & Video Helper Utilities**: Lightweight browser-based format inspection, audio extraction/trimming helpers, and deliverable spec checks.

#### B. Creator & Video Editor Helpers **[Planned]**
- **Aspect Ratio & Resolution Calculator**: Quickly compute target dimensions across 16:9, 9:16, 4:5, 1:1, and 2.39:1 workflows.
- **Video Bitrate & File-Size Estimator**: Estimate export sizes before uploading to Google Drive or sending to clients based on duration, resolution, FPS, and codec bitrate.
- **Timecode & Frame-Rate Calculator**: Add/subtract SMPTE timecodes (`24`, `25`, `30`, `60` fps) for edit notes and revision logs.
- **Social Safe-Zone & Thumbnail Previewer**: Check YouTube/Reels/Shorts UI safe areas before final export.

#### C. Finance & Freelance Quick Calculators **[Planned]**
- **Indian GST Calculator**: Instant GST Inclusive <-> Exclusive breakdown (5%, 12%, 18%, 28%) with automatic CGST/SGST and IGST split preview.
- **Freelance Rate & Retainer Calculator**: Estimate per-reel, per-project, and monthly retainer quotes from target monthly income, working days, and revision buffer.
- **Discount & Margin Helper**: Quick percentage/flat discount and tax-impact checker prior to issuing invoices.

#### D. Everyday Productivity Utilities **[Planned]**
- **QR Code Generator**: Generate downloadable PNG/SVG QR codes for any URL, portfolio link, WhatsApp contact, or custom UPI payment string.
- **Link & UTM Builder**: Build clean shareable links and campaign UTM parameters for portfolio and social bios.
- **Text Formatter & Word/Character Counter**: Case converter (Title, UPPER, lower, Sentence), whitespace cleaner, and live character/word count checker (ideal for portfolio headlines, bios, and captions).
- **JSON / CSV Quick Formatter & Previewer**: Validate, pretty-print, or preview CSV/JSON workspace exports before importing or sharing.

---

## 11. Profile, Settings, Data Portability & Account Deletion

Route: `/profile` (alias `/settings`) **[Live]**

Organized into 5 vertical sidebar sections, each tracking **`Unsaved changes`** with per-section **`Save changes`** and **`Discard`** actions:

1. **Public Profile**:
   - Upload or remove custom avatar photo (falls back to Google photo or initial).
   - Edit `Full name`, `Job title`, `Handle` (3–30 alphanumeric/hyphen/underscore, no reserved words; changing requires an active plan), `Freelancing start date` (auto-saves and powers header `days worked` & Milestones), and `Bio` (160-character live counter).
   - Email address is displayed read-only from Firebase Auth.
2. **Invoicing & Payouts**:
   - `UPI ID / VPA` (`Required for invoices`, validated `name@bank` format), `Phone number`, and `Default invoice item` (e.g., `Video Editing Services`).
   - **GST & Tax Settings (`ProfileGstSection`)**: Choose `Unregistered`, `Regular GSTIN`, or `Composition Scheme`; configure 15-character GSTIN, legal name, state code, registered address, custom invoice prefix, LUT number/FY, and required acknowledgement checkbox when changing existing GST details.
3. **AI & Automations**:
   - Visible when AI Summarizer is enabled globally.
   - Store optional personal **Gemini AI API Key** (`AIza...`) from Google AI Studio with `Reveal Key`, `Hide Key`, and `Clear API Key` controls.
4. **Plan & Billing**:
   - Displays current plan status (`Trial active`, `Active`, `Grace period`, `Lifetime`, `Cancels at period end`, `Exploring sample data`, `Expired`).
   - During a trial, renders **`Trial Progress`** (current day of 7, days left, invoiced total, deliverables tracked) and links to `View plans` and `Billing & Membership`.
5. **Delete Account**:
   - Opens **`Confirm Account Deletion`** modal requiring exact all-caps **`DELETE`** confirmation.
   - Permanently removes all clients, work logs, invoices, notes, reviews, public portfolio, and credentials, cancels any active subscription, and signs the user out.

### Data Portability **[Live]**
- **Export CSV**: Downloads three date-stamped CSV files (`clients`, `work items`, `invoices`). Remains available even if a plan is expired or suspended.
- **JSON Backup Restore**: Supports restoring valid CrestFlow `.json` workspace backups when on an active trial or paid plan.

---

## 12. Plans, Pricing, Trial & Billing Lifecycle

Routes: `/pricing` (alias `/plans`) and `/billing` (alias `/subscription`) **[Live]**

### 12.1 Plan Catalog (INR — Razorpay Checkout)
| Plan | Plan Code | Price (INR) | Duration | Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **7-Day Free Trial** | `pro_trial` | ₹0 (`No Card`) | 7 days | Unlimited clients, work logs, UPI QR & GST invoices, Gmail send, review portals. No auto-charge. Portfolio locked. |
| **Pro Monthly** | `pro_monthly` | ₹79 (1st mo intro; ₹109/mo regular) | 30 days | Full workspace + Public Portfolio (`/portfolio/<username>`) & Direct Client Onboarding. |
| **Pro Quarterly** | `pro_quarterly` | ₹299 (Save ₹28 vs ₹327) | 90 days | Full Pro features, ~₹100/mo effective, client portals, Drive sync, full exports. |
| **Pro Yearly** (`Best value`) | `pro_yearly` | ₹1,109 (Save ₹199 vs ₹1,308) | 365 days | Mega Value Pack (~2 months free vs ₹109/mo), unlimited everything + priority support. |
| **Lifetime Pro** | `lifetime` | VIP / Admin Grant | Permanent | Full Pro access with `Valid until: Never`. |

### 12.2 Subscription & Billing Rules
- **Recurring vs. One-Time Disclosure**: Billing clearly indicates whether a plan is an auto-renewing Razorpay subscription or a one-time order with a fixed end date.
- **No Mid-Period Plan Switching**: Users with an active paid plan cannot start another paid checkout mid-period; cancel auto-renewal first and pick a new interval after the current period ends.
- **Cancel Auto-Renewal**: Retains full Pro access until the displayed `Valid until` date (`Cancels at period end` / `Active · Ends Period End`).
- **Grace Period & Reactivation**: 3-day grace period on failed renewals (`Update payment`). Expired plans stay read-only with full CSV/GSTR-1 export and one-click `Reactivate` / `Reactivate Pro` restoring all data intact.
- **Refresh Status**: Available on activation screens and Billing if entitlement sync takes longer than expected.

---

## 13. CrestFlow Guide AI Onboarding Assistant

Widget: Bottom-right floating **`CrestFlow Guide`** drawer **[Live]**

- **Context-Aware Guidance**: Automatically receives the user's current route (`landing`, `auth`, `dashboard`, `clients`, `work`, `invoices`, `portfolio`, `onboarding`, `reviews`, `utils`, `profile`, `pricing`, `billing`), authentication state, and trial/new-user stage.
- **Interactive UX**:
  - Starter tip banner (*"New to CrestFlow? Ask the guide how to set up clients, invoices, or your portfolio."*) with dismiss button.
  - Route-tailored **`Quick Questions`** chips.
  - Keyboard shortcuts: **`Enter`** to send, **`Shift+Enter`** for new line, **`Escape`** to close.
  - **`Start a new conversation`** reset button and **`Retry`** error recovery.
- **Safety Boundaries**: Strict Q&A guidance only (does not mutate records or ask for passwords, UPI PINs, bank credentials, or API keys); zero emojis.

---

## 14. Error Screens (Retro TV 404), Legal & Support Pages

### 14.1 Unified Retro TV 404 Screens **[Live]**
All missing, invalid, or unauthorized states share CrestFlow's animated vintage CRT TV 404 visual (`RetroTvNotFound`), adapting cleanly to the app theme with a clear return action:
- **Unknown Routes (`/404`, `/not-found`, or any unmatched URL)**: `NotFoundScreen` — *"Page Not Found"* + **`Return to Workspace`**.
- **Missing or Unpublished Portfolio**: `PublicProfileNotFound` — informs visitor the portfolio is unavailable/unpublished with return button.
- **Revoked or Invalid Shared Invoice**: `PublicInvoicePage` — *"Invoice link unavailable"* / *"This invoice link is unavailable or has been revoked."*
- **Unauthorized Admin Portal Access**: `AdminAccessDeniedCard` — Retro TV card with account switch and return options.

### 14.2 Public Marketing, Legal & Support Pages **[Live]**
- **Marketing Landing (`/landing`, `/promo`)**: Public showcase of CrestFlow capabilities, plans, and sign-in entry.
- **Contact (`/contact`)**: Support and inquiries page (`support.crestflow@gmail.com`).
- **Legal Policies**: Privacy Policy (`/privacy`), Terms of Service (`/terms`), Refund & Cancellation Policy (`/refund`, `/refund-policy`, `/cancellation`), and Cookie Policy (`/cookies`, `/cookie-policy`).

---

## 15. Cross-Platform Support (Web, PWA, Windows, Android)

| Platform | Implementation | Key Capabilities & Differences |
| :--- | :--- | :--- |
| **Desktop Web** | React + Vite + Cloudflare Worker | Full floating top bar, `Cmd/Ctrl+K` expandable search, bottom dock with labels & minimize toggle, full modals and charts. |
| **Mobile Web** | Responsive SPA (< 768px) | Icon-only bottom dock, mobile top-header Profile & Sign Out buttons, elevated CrestFlow Guide button above dock. |
| **PWA** | Web App Manifest + Install Prompt | `Install CrestFlow App` bottom-right banner and `Install App` in account menu on Chrome/Edge/Brave. |
| **Windows Desktop** | Electron (NSIS x64 installer) | Dedicated 1280×820 window (960×640 min), hidden menu bar, desktop license verification, auto-update support, production DevTools shortcuts blocked, safe external link opening for OAuth/Razorpay. |
| **Android App** | Capacitor wrapper | Loads `https://crestflow.space` with edge-to-edge notch/gesture safe-area insets; allow-listed OAuth, Google Drive, and Razorpay checkout. |

---

## 16. Verified Unsupported Features & Product Boundaries

To keep expectations transparent (and prevent AI hallucinations), the following are **not supported** in the current release:
- **Workspace Customization**: No logged-in light/dark theme toggle (only on Sign-In and Paywall screens), no custom dashboard accent picker, English-only UI (no Hindi/Tamil/Spanish localization), no dock repositioning or KPI reordering, no customizable dashboard currency (Dashboard KPIs format in INR).
- **Security & Collaboration**: Single-user workspaces only (no team seats, accountant logins, or RBAC), no 2FA/TOTP, no biometric/PIN app lock, no in-app password reset or login-email change, no active session history, no account merging or temporary pause (only permanent Delete Account), no Apple/GitHub/Phone OTP login.
- **Clients & Work Log**: No live stopwatch/time tracker or start/stop hourly billing, no expense/P&L tracking, no Dropbox/OneDrive/S3 uploads (Google Drive `"Work Logs"` folder only), no Frame.io frame-accurate annotations, no recurring work items, no multi-link work items, no `.xlsx` export, no Toggl/Clockify/Trello/HubSpot imports, no client login portal (only token-scoped invoice links), no scheduled/automated SMS or WhatsApp Cloud Bot API.
- **Invoicing & GST**: Public invoice links support **UPI QR / UPI app only** (no Stripe, PayPal, Wise, cards, or netbanking for client invoice payments), no partial/split installment payments (binary `Paid`/`Pending`), no recurring auto-sent invoices, no password-protected or auto-expiring invoice links, no custom PDF themes/logos/signatures or bank IFSC/SWIFT fields, no quotations/proforma invoices, no per-invoice due dates or automatic late fees, no TDS tracking, no bulk ZIP PDF downloads, no direct NIC e-Invoice IRN, e-Way bills, or GSTR-2B reconciliation.
- **Reviews & Portfolio**: No custom review form fields, no public replies to reviews, no importing external Fiverr/Upwork/Google reviews, no editing/pinning/hiding individual reviews, no video testimonials, no custom portfolio domains (uses `/portfolio/<username>`), `studio_dark` theme only, no password-protected portfolios, no raw video hosting, no GA/Meta Pixel/Calendly embeds, no resume PDF downloads or blog section, no geo/device portfolio analytics.
- **Billing & Ecosystem**: Pro subscriptions use Razorpay in INR only (no PayPal/Stripe/USD/crypto, no promo codes, no subscription pause, no self-serve refunds, no subscription GST invoice download, no account transfers); no macOS/Linux desktop installers or iOS App Store app; requires internet connection (no full offline sync); no public REST API, Zapier/Make, Slack/Discord webhooks, Tally/Zoho Books/QuickBooks sync, or Chrome extension.
- **Dashboard Notes**: BlockNote dashboard notes autosave locally per browser/user UID (`localStorage`) rather than syncing across devices or exporting to PDF/Markdown, and do not support voice notes.

---

## 17. Internal Appendix: Admin Command Center (`admin.crestflow.space`)

> **[Internal / Admin Only]** This section documents internal operational tooling for CrestFlow administrators and is intentionally separated from end-user freelancer documentation.

### 17.1 Access Control & Host Isolation
- **Strict Subdomain Binding**: Only mounts on `admin.crestflow.space` (or `?host=admin` on dev/preview hosts). Main domain users never see admin routes.
- **Authorization**: Restricted via Google Sign-In to the Super Admin (`tilakpopat2007@gmail.com`) and Firestore `admin_users` allowlist. Unauthorized accounts are stopped by `AdminAccessDeniedCard` (Retro TV 404 card + Switch Account).

### 17.2 Platform Global Feature Kill-Switches & Live KPIs
- **Subscriptions Toggle (`ACTIVE (ON)` / `DISABLED (OFF)`)**: Globally enables or disables platform subscription enforcement, banners, upgrade buttons, and paywalls.
- **AI Summarizer Toggle (`ACTIVE (ON)` / `HIDDEN (OFF)`)**: Globally shows or hides the Dashboard AI Summarizer tab and Settings AI API key section, writing an entry to `admin_audit_logs`.
- **Top Metrics Row**: Live counts for **Total Freelancers**, **Active Subscriptions**, **VIP Whitelist**, and **Admin Accounts**, with a **Refresh** action and **Sign Out**.

### 17.3 Ten Admin Operational Modules
1. **Quick Execute (`AdminQuickExecute`)**:
   - **Quick User Command Bar (`AdminQuickUserBar`)**: Search any user to grant Pro access, toggle VIP/Lifetime status (automatically syncing lifetime entitlement), block/unblock access, or inspect full user history.
   - **Batch VIP Whitelist (`AdminBatchWhitelistCard`)**: Atomically whitelist multiple emails in one operation.
   - **Admin Ops Queue & Live Audit Logs (`AdminOpsQueueAndAudit`)**: Persistent `admin_tasks` checklist and real-time `admin_audit_logs` feed recording administrative actions.
2. **User Subscriptions (`AdminUserSubscriptions`)**:
   - Unified multi-collection directory aggregating `profiles`, `subscriptions`, `invoices`, and `clients` with real-time search (name, email, phone, UPI, title, UID).
   - **Sync Auth Users (`AdminSyncAuthModal`)**: One-click **Sync All Detected Auth Users** or paste JSON/CSV exported from Firebase Console (`Authentication -> Users -> Export users`) to backfill missing Firestore `profiles` documents.
   - **Per-User Actions (`UserSubscriptionRow`)**: Grant **+30 Days Pro**, grant **Lifetime Pro** (synced across Worker API and Firestore fallback), **Revoke Access**, **Block / Unblock User**, and **Inspect User History** (`AdminUserHistoryModal` with Invoices and Payments tabs).
3. **Plans & Wall (`AdminPricingManager`)**: Edit and manage subscription plan cards, prices, and paywall messaging.
4. **Hero & Landing (`AdminHeroManager`)**: Manage landing page hero headlines, benefits (`AdminHeroBenefitsSection`), media (`AdminHeroMediaSection`), and hero video (`AdminHeroVideoManager`).
5. **Platform History (`AdminPlatformHistory`)**: Review platform-wide subscription events, revenue/payment history, and user onboarding timelines.
6. **VIP Whitelist (`AdminWhitelistManager`)**: View, add, and remove individual emails in `subscription_whitelist` for complimentary platform access.
7. **Admin Accounts (`AdminUsersManager`)**: Add or remove administrator email accounts authorized to access the Admin Command Center.
8. **Email & Mailer (`AdminEmailManager`)**:
   - Connected directly to **`support.crestflow@gmail.com`** via Google Cloud OAuth2 MIME (`gmail.send`, `gmail.googleapis.com`).
   - **Gmail API Settings**: Configure `Google Client ID`, `Google Client Secret`, and `Refresh Token (Offline Scope)`.
   - **Send Test Dispatch**: Send a live test email to verify delivery.
   - **Plan & Send Bulk Mail (`AdminCampaignPlannerModal`)**: Target specific user cohorts or custom email lists (`AdminCampaignAudienceSelector`), preview HTML/text emails (`AdminCampaignPreview`), and broadcast announcements.
   - **Live Mail History & Automated Triggers**: View/clear dispatched email logs (`AdminEmailHistoryTable`) and inspect configured automated email triggers (`AdminAutomatedTriggersTable`).
9. **Footer Links (`AdminFooterManager`)**: Manage public website footer navigation links (`AdminFooterLinksSection`) and social media links (`AdminFooterSocialSection`).
10. **Portal Sitemap & Pages (`AdminSitemapManager`)**: Inspect and manage canonical CrestFlow routes, public pages, and portal sitemap entries.
