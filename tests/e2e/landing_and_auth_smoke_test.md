---
mode: testing
max_steps: 35
headless: true
tags: [smoke, e2e, landing, auth]
---

# CrestFlow — Landing, Pricing Modal & Auth Smoke Test

## Verify Landing Hero and Bento Grid
Open http://127.0.0.1:3000.
Wait for the loading screen to finish until the heading "Meet Crestflow" is visible.
Verify all four Bento headings are visible: "Clients Management", "Invoice Management", "Personalized Portfolio", and "Tool Integrations".

## Open Pricing Card Modal
Scroll down to the pricing cards section.
Click the Free Trial card showing "START FREE TRIAL".
Verify a dialog opens displaying "7 days", "Unlimited clients, deliverables, and UPI QR invoices", and the button "START 7-DAY FREE TRIAL".
Close the modal using its close button.

## Navigate to Sign In and Legal Terms
Click the "Sign In" button or link below the pricing cards.
Verify the Sign In page shows "Welcome Back" and "Continue with Google".
Click the "Terms" link inside the sign-in card and verify "Terms of Service" is displayed.
