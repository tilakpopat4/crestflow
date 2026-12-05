# Crestflow Windows Desktop Release Guide

This guide explains in plain steps how to configure secrets, build and sign `Crestflow-Setup-x64.exe`, upload it to a **private Cloudflare R2 bucket** (no public URL, no GitHub Releases), and test it on a clean Windows 11 PC.

---

## 1. GitHub Actions Secrets & Variables

Add these in **GitHub Repository -> Settings -> Secrets and variables -> Actions**:

### Repository Variables (`Vars`)
| Name | Exact Value |
| --- | --- |
| `CRESTFLOW_API_URL` | `https://crestflow.space` |
| `SIGNING_PROVIDER` | `keylocker` (DigiCert KeyLocker) or `esigner` (SSL.com eSigner) |
| `SIGNING_TIMESTAMP_URL` | `http://timestamp.digicert.com` (RFC 3161 SHA-256 timestamp server) |
| `SIGNING_CSP` | *(Only if using `signtool-hsm`: your Cloud HSM CSP/KSP name)* |

### Repository Secrets (`Secrets`)
| Name | How to get it |
| --- | --- |
| `SIGNING_PUBLISHER_NAME` | Your exact legal company name — **must match your code-signing certificate Subject Name** character-for-character. |
| `R2_ACCOUNT_ID` | Cloudflare Dashboard -> **R2** -> Overview -> **Account ID**. |
| `R2_ACCESS_KEY_ID` | Cloudflare Dashboard -> **R2** -> **Manage R2 API Tokens** -> Create API Token (Object Read & Write on your private bucket). |
| `R2_SECRET_ACCESS_KEY` | Shown once when you create the R2 API Token above. |
| `R2_BUCKET_NAME` | Exact name of your **private** Cloudflare R2 bucket (keep public access disabled). |

#### Plus ONE set of Cloud HSM signing secrets depending on `SIGNING_PROVIDER`:
- **If using DigiCert KeyLocker (`SIGNING_PROVIDER=keylocker`):**
  - `SM_API_KEY`: DigiCert ONE -> KeyLocker -> User / API Key.
  - `SM_CLIENT_CERT_FILE`: Path/file for your DigiCert client authentication certificate.
  - `SM_KEYPAIR_ALIAS`: Alias of your Windows code-signing keypair in DigiCert ONE.
  - `SM_HOST`: DigiCert ONE API host URL (e.g., `https://clientauth.one.digicert.com`).
  - `SM_PKCS11_CONFIG`: Path to `pkcs11properties.cfg` if required by your runner setup.
- **If using SSL.com eSigner (`SIGNING_PROVIDER=esigner`):**
  - `ESIGNER_USERNAME`: Your SSL.com account email/username.
  - `ESIGNER_PASSWORD`: Your SSL.com account password.
  - `ESIGNER_CREDENTIAL_ID`: Credential ID from your SSL.com eSigner certificate order.
  - `ESIGNER_TOTP_SECRET`: Base32 TOTP secret shown when enrolling eSigner 2FA.

---

## 2. How Authenticated Auto-Updates Work (Private R2)

1. `electron/updater.ts` sends `Authorization: Bearer <license_token>` **only** to `GET /api/updates/win/latest.yml` (`CRESTFLOW_API_URL`).
2. `worker/routes/windowsUpdates.ts` verifies the user's token, reads `desktop/win/latest.yml` from the private R2 bucket, and generates a short-lived (**15-minute / 900s minimum**) presigned R2 GET URL.
3. `electron/updater.ts` downloads `Crestflow-Setup-x64.exe` from the presigned R2 URL with **zero `Authorization` or custom headers**, enforces `allowDowngrade: false`, verifies the SHA-512 hash against `latest.yml`, and verifies the Windows Authenticode signature (`SIGNING_PUBLISHER_NAME`) before running it.
4. **Differential `.blockmap` downloads (`disableDifferentialDownload: true`)**: Disabled intentionally so every update downloads the full signed installer and verifies its full SHA-512 and Authenticode signature.

---

## 3. Running a Dry-Run vs Real Release

- **Dry-run (no R2 upload):**
  1. Go to **GitHub -> Actions -> Windows Desktop Release -> Run workflow**.
  2. Keep `dry_run = true`.
  3. The workflow builds, signs every `.exe`/`.dll`/`.node` and `Crestflow-Setup-x64.exe`, runs `signtool verify /pa /v`, verifies `latest.yml` SHA-512, and generates `.sha256` without uploading anything to R2.
- **Real release:**
  1. Ensure `LICENSE_STUB = false` and `LICENSE_BYPASS = false` in `electron/licenseManager.ts` (release tags automatically fail CI if either is `true`).
  2. Push a version tag matching `package.json`:
     ```bash
     git tag v1.2.0
     git push origin v1.2.0
     ```
  3. CI uploads `Crestflow-Setup-x64.exe`, `Crestflow-Setup-x64.exe.sha256`, and `latest.yml` to `desktop/win/<tag>/` (and `desktop/win/latest.yml`) in your private R2 bucket.

---

## 4. Testing on a Clean Windows 11 PC

1. Spin up a clean Windows 11 VM (Windows Sandbox or a fresh VM).
2. Download `Crestflow-Setup-x64.exe` and `Crestflow-Setup-x64.exe.sha256` using an authenticated presigned R2 URL (never a public URL).
3. Verify the checksum in PowerShell:
   ```powershell
   Get-FileHash .\Crestflow-Setup-x64.exe -Algorithm SHA256
   ```
4. Right-click `Crestflow-Setup-x64.exe` -> **Properties -> Digital Signatures**: confirm your exact legal company name (`SIGNING_PUBLISHER_NAME`) and a valid SHA-256 RFC 3161 timestamp appear.
5. Double-click to install: confirm per-user installation completes with **no UAC admin prompt**, **no SmartScreen warning**, and **no Defender alert**.
6. Launch **Crestflow** from the Start Menu and verify the license gate + app load cleanly.
