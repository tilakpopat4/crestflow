# Submitting Crestflow-Setup-x64.exe to Microsoft Defender Before Launch

Even properly signed installers can occasionally trigger heuristic SmartScreen or Windows Defender alerts right after a brand-new certificate is issued. Submitting your signed build to Microsoft Security Intelligence before public launch helps clear false positives proactively.

## Before You Submit
1. Make sure `Crestflow-Setup-x64.exe` is **signed with your real Cloud HSM certificate** and passes `signtool verify /pa /v` (never submit an unsigned build).
2. Generate the final `Crestflow-Setup-x64.exe` from a tagged release or `workflow_dispatch` dry-run.

## Step-by-Step Submission
1. Open the official **Microsoft Security Intelligence Sample Submission** portal:
   - https://www.microsoft.com/en-us/wdsi/filesubmission
2. Sign in with your Microsoft account (selecting **Software developer** gives faster developer review).
3. Choose **Microsoft Defender Antivirus** as the product.
4. Upload `Crestflow-Setup-x64.exe` (if over the portal's direct upload limit, follow the portal's large-file upload link).
5. Under detection status, select **Incorrectly detected as malware/malicious (False positive)** (or **Clean file for proactive analysis**).
6. Enter the product name **Crestflow**, version, and your publisher name (`SIGNING_PUBLISHER_NAME`), then submit.
7. Save the submission tracking ID and re-check status in the portal; Microsoft typically completes analysis within 24–48 hours.

## Optional: SmartScreen Reputation
- Use an EV Code Signing certificate (or Azure/DigiCert Cloud HSM EV key) for immediate SmartScreen reputation, or build reputation organically alongside Microsoft Defender submissions before announcing the download widely.
