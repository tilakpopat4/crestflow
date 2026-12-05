# Crestflow Windows Desktop Release Guide

This guide explains in plain steps how to set up a dedicated **UploadThing** app for private releases, configure GitHub Actions and Cloudflare Worker secrets, build and sign `Crestflow-Setup-x64.exe`, and test on a clean Windows 11 PC.

---

## 1. Create a Dedicated UploadThing App for Releases

1. Sign in to **UploadThing Dashboard** (`https://uploadthing.com/dashboard`).
2. Click **Create App** -> name it **`crestflow-releases`** (keep it **separate** from any other app).
3. Open your new app -> **Settings**:
   - Set **Default ACL** to **`private`** (never public).
   - Enable **Allow `expiresIn` overrides** (so the Worker can issue 15-minute signed URLs).
4. Open **API Keys** -> copy your **`UPLOADTHING_TOKEN`** (keep it secret; never paste it into code or chat).

---

## 2. GitHub Actions & Cloudflare Worker Secrets

### A. GitHub Actions (`Repository -> Settings -> Secrets and variables -> Actions`)

**Repository Variables (`Vars`):**
| Name | Exact Value |
| --- | --- |
| `CRESTFLOW_API_URL` | `https://crestflow.space` |
| `SIGNING_PROVIDER` | `keylocker` (DigiCert KeyLocker) or `esigner` (SSL.com eSigner) |
| `SIGNING_TIMESTAMP_URL` | `http://timestamp.digicert.com` (RFC 3161 SHA-256 timestamp server) |
| `RELEASES_KV_NAMESPACE_ID` | `efef5525e6ed4e63a6cfcc33ec45fdea` (optional; defaults to this ID) |

**Repository Secrets (`Secrets`):**
| Name | How to get it |
| --- | --- |
| `UPLOADTHING_TOKEN` | From your dedicated **`crestflow-releases`** UploadThing app (**API Keys**). |
| `CLOUDFLARE_API_TOKEN` | Cloudflare Dashboard -> **My Profile -> API Tokens** (Workers KV Storage Edit). |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Dashboard -> **Workers & Pages -> Overview -> Account ID**. |
| `SIGNING_PUBLISHER_NAME` | Your exact legal company name — **must match your code-signing certificate Subject Name** character-for-character. |

**Plus ONE set of Cloud HSM signing secrets depending on `SIGNING_PROVIDER`:**
- **If using DigiCert KeyLocker (`keylocker`):** `SM_API_KEY`, `SM_CLIENT_CERT_FILE`, `SM_KEYPAIR_ALIAS`, `SM_HOST`, `SM_PKCS11_CONFIG` (optional)
- **If using SSL.com eSigner (`esigner`):** `ESIGNER_USERNAME`, `ESIGNER_PASSWORD`, `ESIGNER_CREDENTIAL_ID`, `ESIGNER_TOTP_SECRET`

### B. Cloudflare Worker Secret (`crestflow` Worker)
Add `UPLOADTHING_TOKEN` (the exact same token from step 1) to the `crestflow` Worker:
```bash
npx wrangler secret put UPLOADTHING_TOKEN
```

---

## 3. How Authenticated Auto-Updates Work

1. `electron/updater.ts` sends `Authorization: Bearer <license_token>` **only** to `GET /api/updates/win/latest.yml` (`CRESTFLOW_API_URL`).
2. `worker/routes/windowsUpdates.ts` verifies the Firebase ID token and active Firestore entitlement (`requireEntitlement`), reads `win:latest` from `RELEASES_KV`, and calls `UTApi.generateSignedURL` with `expiresIn` between **15 minutes (900s)** and **1 hour (3600s)**.
3. `electron/updater.ts` downloads `Crestflow-Setup-x64.exe` from the signed UploadThing URL with **zero `Authorization` headers**, enforces `allowDowngrade: false`, verifies SHA-512 against `latest.yml`, and verifies the Windows Authenticode signature (`SIGNING_PUBLISHER_NAME`) before running it.

---

## 4. Running a Dry-Run vs Real Release

- **Dry-run (no signing, no upload):**
  1. Go to **GitHub -> Actions -> Windows Desktop Release -> Run workflow**.
  2. Keep `dry_run = true`.
  3. It builds the app, packages `Crestflow-Setup-x64.exe`, verifies `latest.yml` SHA-512, and generates `.sha256` without uploading.
- **Real release:**
  1. Ensure `LICENSE_STUB = false` and `LICENSE_BYPASS = false` in `electron/licenseManager.ts`.
  2. Push a version tag matching `package.json`:
     ```bash
     git tag v1.2.0
     git push origin v1.2.0
     ```
  3. CI signs all binaries, runs `signtool verify /pa /v`, uploads `.exe`, `.blockmap`, `.sha256`, and `latest.yml` to UploadThing with `acl: "private"`, writes metadata to `RELEASES_KV`, and prunes releases older than the newest 3.

---

## 5. Testing on a Clean Windows 11 PC

1. Spin up a clean Windows 11 VM (Windows Sandbox or a fresh VM).
2. Download `Crestflow-Setup-x64.exe` and `Crestflow-Setup-x64.exe.sha256` via an authenticated signed URL.
3. Verify the checksum in PowerShell:
   ```powershell
   Get-FileHash .\Crestflow-Setup-x64.exe -Algorithm SHA256
   ```
4. Right-click `Crestflow-Setup-x64.exe` -> **Properties -> Digital Signatures**: confirm your exact legal company name (`SIGNING_PUBLISHER_NAME`) and a valid SHA-256 RFC 3161 timestamp appear.
5. Double-click to install: confirm per-user installation completes with **no UAC admin prompt**, **no SmartScreen warning**, and **no Defender alert**.
6. Launch **Crestflow** from the Start Menu and verify the license gate + app load cleanly.
