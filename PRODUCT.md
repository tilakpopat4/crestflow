# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Freelance video editors and solo creative studios managing client deliverables, feedback, and invoicing.

## Product Purpose

CrestFlow (`crestflow.space`) gives independent video editors and creative studios a single workspace to onboard clients, track deliverables and work logs, collect client reviews, and issue invoices with UPI and Razorpay payment flows. Success means a creator can take a client project from brief to paid invoice without juggling fragmented spreadsheets, chat threads, and billing tools.

## Positioning

An all-in-one creator studio workflow uniting client onboarding, deliverable tracking, Google Drive sample showcases, client reviews, and Indian/global invoicing (UPI QR + Razorpay subscriptions/orders) in one cohesive workspace.

## Operating Context

- Creators run client projects across Google Drive video links, work logs, PDF/print invoices, and public onboarding/profile URLs (`/:username/onboarding`).
- Billing and entitlement checks are server-enforced via a Cloudflare Worker (`/worker`) and Firestore security rules, with Razorpay webhooks and INR/UPI support.
- Built on Vite + React + TypeScript + Firebase + Cloudflare Worker, with a standalone landing test surface at `/landing-test.html`.

## Capabilities and Constraints

- Client management, work log tracking, PDF/HTML invoice generation, public invoice views, client onboarding portal, review collection (one review per account), and optional AI summarizer features.
- Security & architecture constraints: secrets stay server-side in the Cloudflare Worker; entitlements and payment status are decided strictly server-side; zero emojis in the UI; files kept modular (`<= 300` lines per `AGENTS.md`).

## Brand Commitments

- Brand name: **CrestFlow** (`crestflow.space`), built in India by Tilak Popat.
- Copy voice: direct, creator-focused ("For Creators By Creators", "Focus on parts that matter"), zero emojis anywhere in the interface.
- Core brand assets on hand: `Final Logo.svg` and `src/test-landing/crestflow-icon.png`.

## Evidence on Hand

- Live product codebase in `src/` and `worker/`, including automated test suites in `tests/` and standalone landing prototype in `src/test-landing/` (`landing-test.html`).
- Do not fabricate unverified customer logos, testimonials, or usage benchmarks.

## Product Principles

- Keep the creator's workflow from onboarding to getting paid in one place without extra tool overhead.
- Enforce trust and payment integrity server-side with zero client-side shortcuts.
- Respect user attention and accessibility: clean states, keyboard navigation, and `prefers-reduced-motion` support.
- Ship lean, modular interfaces that work reliably on both desktop and mobile widths.

## Accessibility & Inclusion

WCAG AA contrast across all states, full keyboard navigation with visible focus rings, and `prefers-reduced-motion` support.
