---
test: ../landing_and_auth_smoke_test.md
status: passed
started: 2026-12-07T16:24:14.502Z
duration_s: 239
session_id: 787d0c5b-ed9c-4538-a91b-78f6fe879738
---

# CrestFlow — Landing, Pricing Modal & Auth Smoke Test — Result

## Verify Landing Hero and Bento Grid ✓ passed (36.9s)
md5: b4d688d946211c6b987d3230710b3d0a
Open http://127.0.0.1:3000.
Wait for the loading screen to finish until the heading "Meet Crestflow" is visible.
Verify all four Bento headings are visible: "Clients Management", "Invoice Management", "Personalized Portfolio", and "Tool Integrations".

## Open Pricing Card Modal ✓ passed (58.4s)
md5: 170d75a9720bf50f4fd94086c37c85cd
Scroll down to the pricing cards section.
Click the Free Trial card showing "START FREE TRIAL".
Verify a dialog opens displaying "7 days", "Unlimited clients, deliverables, and UPI QR invoices", and the button "START 7-DAY FREE TRIAL".
Close the modal using its close button.

## Navigate to Sign In and Legal Terms ✓ passed (137.1s)
md5: 23527dc054ea403f0797a5b7cb084277
Click the "Sign In" button or link below the pricing cards.
Verify the Sign In page shows "Welcome Back" and "Continue with Google".
Click the "Terms" link inside the sign-in card and verify "Terms of Service" is displayed.
