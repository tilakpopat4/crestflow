'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Custom electron-builder win.sign hook.
 * Signs every .exe, .dll, .node, the uninstaller, and Crestflow-Setup-x64.exe
 * BEFORE electron-builder computes latest.yml hashes.
 *
 * Credentials are read strictly from environment variables (never hardcoded).
 * Fails fast if SIGNING_PUBLISHER_NAME or required Cloud HSM credentials are missing.
 */
exports.default = async function signWindowsBinary(configuration) {
  if (process.env.DRY_RUN_NO_SIGN === 'true') {
    return;
  }
  const filePath = configuration && configuration.path;
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`[sign] Missing target file to sign: ${filePath || '(empty)'}`);
  }

  const publisherName = (process.env.SIGNING_PUBLISHER_NAME || '').trim();
  if (!publisherName) {
    throw new Error('[sign] SIGNING_PUBLISHER_NAME is required and must match the certificate subject name.');
  }

  const timestampUrl = (process.env.SIGNING_TIMESTAMP_URL || 'http://timestamp.digicert.com').trim();
  const provider = (process.env.SIGNING_PROVIDER || 'keylocker').trim().toLowerCase();
  const ext = path.extname(filePath).toLowerCase();
  const signableExts = new Set(['.exe', '.dll', '.node', '.msi', '.appx']);
  if (!signableExts.has(ext)) return;

  if (provider === 'keylocker') {
    // DigiCert KeyLocker via smctl.exe or signtool.exe + DigiCert KSP
    const apiKey = (process.env.SM_API_KEY || '').trim();
    const clientCertFile = (process.env.SM_CLIENT_CERT_FILE || '').trim();
    const keypairAlias = (process.env.SM_KEYPAIR_ALIAS || '').trim();
    const smHost = (process.env.SM_HOST || '').trim();
    if (!apiKey || !clientCertFile || !keypairAlias || !smHost) {
      throw new Error(
        '[sign] Missing DigiCert KeyLocker secrets: SM_API_KEY, SM_CLIENT_CERT_FILE, SM_KEYPAIR_ALIAS, SM_HOST.',
      );
    }
    const smctl = process.env.SMCTL_PATH || 'smctl.exe';
    const smctlArgs = [
      'sign',
      '--keypair-alias',
      keypairAlias,
      '--input',
      filePath,
    ];
    if (process.env.SM_PKCS11_CONFIG) {
      smctlArgs.push('--config-file', process.env.SM_PKCS11_CONFIG);
    }
    execFileSync(smctl, smctlArgs, { stdio: 'inherit' });
    // Apply RFC 3161 SHA-256 timestamp with signtool if not already timestamped by smctl
    if (process.env.SIGNTOOL_PATH) {
      execFileSync(
        process.env.SIGNTOOL_PATH,
        ['timestamp', '/tr', timestampUrl, '/td', 'sha256', filePath],
        { stdio: 'inherit' },
      );
    }
    return;
  }

  if (provider === 'esigner') {
    // SSL.com eSigner via CodeSignTool.exe
    const username = (process.env.ESIGNER_USERNAME || '').trim();
    const password = (process.env.ESIGNER_PASSWORD || '').trim();
    const credentialId = (process.env.ESIGNER_CREDENTIAL_ID || '').trim();
    const totpSecret = (process.env.ESIGNER_TOTP_SECRET || '').trim();
    if (!username || !password || !credentialId || !totpSecret) {
      throw new Error(
        '[sign] Missing SSL.com eSigner secrets: ESIGNER_USERNAME, ESIGNER_PASSWORD, ESIGNER_CREDENTIAL_ID, ESIGNER_TOTP_SECRET.',
      );
    }
    const codeSignTool = process.env.ESIGNER_TOOL_PATH || 'CodeSignTool.exe';
    execFileSync(
      codeSignTool,
      [
        'sign',
        `-username=${username}`,
        `-password=${password}`,
        `-credential_id=${credentialId}`,
        `-totp_secret=${totpSecret}`,
        `-input_file_path=${filePath}`,
        `-output_dir_path=${path.dirname(filePath)}`,
        '-override=true',
      ],
      { stdio: 'inherit' },
    );
    return;
  }

  if (provider === 'signtool-hsm') {
    // Generic Cloud HSM / CNG KSP via signtool.exe (e.g., AWS KMS / Azure Key Vault / Thales)
    const certSha1 = (process.env.SIGNING_CERT_SHA1 || '').trim();
    const csp = (process.env.SIGNING_CSP || '').trim();
    const keyContainer = (process.env.SIGNING_KEY_CONTAINER || '').trim();
    if (!certSha1 || !csp || !keyContainer) {
      throw new Error(
        '[sign] Missing signtool-hsm secrets: SIGNING_CERT_SHA1, SIGNING_CSP, SIGNING_KEY_CONTAINER.',
      );
    }
    const signtool = process.env.SIGNTOOL_PATH || 'signtool.exe';
    execFileSync(
      signtool,
      [
        'sign',
        '/v',
        '/fd',
        'sha256',
        '/tr',
        timestampUrl,
        '/td',
        'sha256',
        '/sha1',
        certSha1,
        '/csp',
        csp,
        '/kc',
        keyContainer,
        '/d',
        'Crestflow',
        '/du',
        'https://crestflow.space',
        filePath,
      ],
      { stdio: 'inherit' },
    );
    return;
  }

  throw new Error(`[sign] Unsupported SIGNING_PROVIDER "${provider}". Use keylocker, esigner, or signtool-hsm.`);
};
