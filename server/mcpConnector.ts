import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import express, { type Request, type Response, type Router } from 'express';

const MCP_PATH = '/api/mcp';
const READ_SCOPE = 'mcp:read';
const MCP_PROTOCOL_VERSION = '2025-03-26';
const MAX_PAGE_SIZE = 50;
const MAX_PAGE_TOKEN_LENGTH = 512;
const AUTH_CODE_TTL_MS = 5 * 60_000;
const AUTH_TRANSACTION_TTL_MS = 10 * 60_000;
const OAUTH_REFRESH_TTL_MS = 30 * 24 * 60 * 60_000;
const OAUTH_CLIENT_TTL_MS = 30 * 24 * 60 * 60_000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 120;

type ConnectorConfig = {
  publicUrl: string;
  firebaseApiKey: string;
  firebaseAuthDomain: string;
  firebaseProjectId: string;
  firebaseDatabaseId: string;
  fetchImpl?: typeof fetch;
};

type RegisteredClient = {
  name: string;
  redirectUris: Set<string>;
  expiresAt: number;
};

type AuthorizationTransaction = {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  expiresAt: number;
};

type AuthorizationCode = {
  clientId: string;
  redirectUri: string;
  userId: string;
  idToken: string;
  refreshToken: string;
  codeChallenge: string;
  expiresAt: number;
};

type OAuthSession = {
  clientId: string;
  userId: string;
  firebaseIdToken: string;
  firebaseRefreshToken: string;
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
  refreshExpiresAt: number;
};

type FirebaseIdentity = {
  localId: string;
  email?: string;
};

type AuthorizedIdentity = FirebaseIdentity & { firebaseIdToken: string };

type FirestoreDocument = {
  name?: string;
  fields?: Record<string, unknown>;
};

type RpcRequest = {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
  params?: unknown;
};

const toolDefinitions = [
  {
    name: 'list_clients',
    description: 'List your CrestFlow clients. Contact details are included; private notes and billing identifiers are not.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', minimum: 1, maximum: MAX_PAGE_SIZE },
        pageToken: { type: 'string', maxLength: MAX_PAGE_TOKEN_LENGTH },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'list_work_items',
    description: 'List your CrestFlow deliverables and work items. Media links and client comments are not included.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', minimum: 1, maximum: MAX_PAGE_SIZE },
        pageToken: { type: 'string', maxLength: MAX_PAGE_TOKEN_LENGTH },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'list_invoices',
    description: 'List your CrestFlow invoices. Bank, tax-document, and payment-claim details are not included.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', minimum: 1, maximum: MAX_PAGE_SIZE },
        pageToken: { type: 'string', maxLength: MAX_PAGE_TOKEN_LENGTH },
      },
      additionalProperties: false,
    },
  },
] as const;

const allowedFields: Record<string, string[]> = {
  clients: [
    'id',
    'name',
    'email',
    'phone',
    'currency',
    'clientFrom',
    'defaultRate',
    'paymentBasis',
    'paymentCycleDays',
    'isClosed',
  ],
  workItems: [
    'id',
    'clientId',
    'description',
    'quantity',
    'rate',
    'date',
    'status',
    'approvalStatus',
    'createdAt',
  ],
  invoices: [
    'id',
    'invoiceNumber',
    'date',
    'clientId',
    'clientName',
    'totalAmount',
    'status',
    'discountAmount',
    'extraCostAmount',
    'invoiceType',
    'billingMonth',
    'dueDate',
  ],
};

function jsonResponse(res: Response, status: number, body: unknown): void {
  res.status(status).type('application/json').send(JSON.stringify(body));
}

function randomId(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

function stringParam(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function safeJsonString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function validRedirectUri(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      !url.hash &&
      !url.username &&
      !url.password &&
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]')))
    );
  } catch {
    return false;
  }
}

function validPublicUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.origin === value &&
      !url.username &&
      !url.password &&
      ((url.protocol === 'https:' && url.hostname !== 'localhost') ||
        (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]')))
    );
  } catch {
    return false;
  }
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function decodeFirestoreValue(value: unknown): unknown {
  if (!value || typeof value !== 'object') return undefined;
  const entry = value as Record<string, unknown>;
  if ('stringValue' in entry) return entry.stringValue;
  if ('integerValue' in entry) return Number(entry.integerValue);
  if ('doubleValue' in entry) return entry.doubleValue;
  if ('booleanValue' in entry) return entry.booleanValue;
  if ('nullValue' in entry) return null;
  if ('timestampValue' in entry) return entry.timestampValue;
  if ('referenceValue' in entry) return entry.referenceValue;
  if ('arrayValue' in entry) {
    const values = (entry.arrayValue as { values?: unknown[] } | undefined)?.values || [];
    return values.map(decodeFirestoreValue);
  }
  if ('mapValue' in entry) {
    const fields = (entry.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields || {};
    return Object.fromEntries(Object.entries(fields).map(([key, child]) => [key, decodeFirestoreValue(child)]));
  }
  return undefined;
}

function decodeDocument(document: FirestoreDocument, collection: string): Record<string, unknown> {
  const fields = document.fields || {};
  const decoded = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, decodeFirestoreValue(value)])
  );
  const id = document.name?.split('/').pop() || '';
  const result: Record<string, unknown> = { id };
  for (const key of allowedFields[collection] || []) {
    if (key !== 'id' && key in decoded) result[key] = decoded[key];
  }
  return result;
}

function readJwtExpiry(token: string): number {
  try {
    const part = token.split('.')[1];
    const payload = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp : 0;
  } catch {
    return 0;
  }
}

function oauthLoginHtml(transactionId: string, config: ConnectorConfig, clientName: string): string {
  const firebaseConfig = safeJsonString({
    apiKey: config.firebaseApiKey,
    authDomain: config.firebaseAuthDomain,
    projectId: config.firebaseProjectId,
  });
  const tx = safeJsonString(transactionId);
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connect CrestFlow to ChatGPT</title>
<body style="font:16px system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#222">
  <h1>Connect CrestFlow</h1>
  <p>Authorize <strong>${escapeHtml(clientName)}</strong> to read your clients, work items, and invoices. It cannot change your data.</p>
  <button id="sign-in" type="button">Continue with Google</button>
  <p id="message" role="status"></p>
  <script type="module">
    import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js';
    import { getAuth, GoogleAuthProvider, signInWithPopup } from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js';
    const app = initializeApp(${firebaseConfig});
    const auth = getAuth(app);
    document.getElementById('sign-in').addEventListener('click', async () => {
      const message = document.getElementById('message');
      try {
        const result = await signInWithPopup(auth, new GoogleAuthProvider());
        const response = await fetch('/api/mcp/oauth/approve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transactionId: ${tx},
            idToken: await result.user.getIdToken(),
            refreshToken: result.user.refreshToken
          })
        });
        const body = await response.json();
        if (!response.ok || typeof body.redirect !== 'string') throw new Error(body.error || 'Authorization failed.');
        location.assign(body.redirect);
      } catch (error) {
        message.textContent = error instanceof Error ? error.message : 'Unable to authorize ChatGPT.';
      }
    });
  </script>
</body>
</html>`;
}

function validateToolArguments(args: unknown): { limit: number; pageToken: string } | null {
  if (args === undefined) return { limit: 25, pageToken: '' };
  if (!args || typeof args !== 'object' || Array.isArray(args)) return null;
  const input = args as Record<string, unknown>;
  if (Object.keys(input).some((key) => key !== 'limit' && key !== 'pageToken')) return null;
  const limit = input.limit === undefined ? 25 : input.limit;
  const pageToken = input.pageToken === undefined ? '' : input.pageToken;
  if (!Number.isInteger(limit) || (limit as number) < 1 || (limit as number) > MAX_PAGE_SIZE) return null;
  if (
    typeof pageToken !== 'string' ||
    pageToken.length > MAX_PAGE_TOKEN_LENGTH ||
    (pageToken && !/^[A-Za-z0-9_-]+$/.test(pageToken))
  ) return null;
  return { limit: limit as number, pageToken };
}

export function createMcpConnectorRouter(config: ConnectorConfig): Router {
  const router = express.Router();
  const fetchImpl = config.fetchImpl || fetch;
  const publicUrl = config.publicUrl.replace(/\/+$/, '');
  const publicUrlConfigured = validPublicUrl(publicUrl);
  const registeredClients = new Map<string, RegisteredClient>();
  const transactions = new Map<string, AuthorizationTransaction>();
  const authorizationCodes = new Map<string, AuthorizationCode>();
  const accessSessions = new Map<string, OAuthSession>();
  const refreshSessions = new Map<string, OAuthSession>();
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  let lastCleanupAt = 0;
  router.use(`${MCP_PATH}/oauth`, express.urlencoded({ extended: false, limit: '8kb' }));

  function cleanupExpiredEntries(): void {
    const now = Date.now();
    if (now - lastCleanupAt < 60_000) return;
    lastCleanupAt = now;
    for (const [key, value] of registeredClients) {
      if (value.expiresAt <= now) registeredClients.delete(key);
    }
    for (const [key, value] of transactions) {
      if (value.expiresAt <= now) transactions.delete(key);
    }
    for (const [key, value] of authorizationCodes) {
      if (value.expiresAt <= now) authorizationCodes.delete(key);
    }
    for (const [key, value] of accessSessions) {
      if (value.accessExpiresAt <= now) accessSessions.delete(key);
    }
    for (const [key, value] of refreshSessions) {
      if (value.refreshExpiresAt <= now) {
        refreshSessions.delete(key);
        accessSessions.delete(value.accessToken);
      }
    }
    for (const [key, value] of rateBuckets) {
      if (value.resetAt <= now) rateBuckets.delete(key);
    }
  }

  function createOAuthSession(
    clientId: string,
    userId: string,
    firebaseIdToken: string,
    firebaseRefreshToken: string
  ): OAuthSession {
    const session: OAuthSession = {
      clientId,
      userId,
      firebaseIdToken,
      firebaseRefreshToken,
      accessToken: randomId(),
      refreshToken: randomId(),
      accessExpiresAt: readJwtExpiry(firebaseIdToken) * 1000,
      refreshExpiresAt: Date.now() + OAUTH_REFRESH_TTL_MS,
    };
    accessSessions.set(session.accessToken, session);
    refreshSessions.set(session.refreshToken, session);
    return session;
  }

  function oauthTokenResponse(session: OAuthSession): Record<string, unknown> {
    return {
      access_token: session.accessToken,
      token_type: 'Bearer',
      expires_in: Math.max(1, Math.floor((session.accessExpiresAt - Date.now()) / 1000)),
      refresh_token: session.refreshToken,
      scope: READ_SCOPE,
    };
  }

  async function lookupFirebaseIdentity(idToken: string): Promise<FirebaseIdentity | null> {
    if (!config.firebaseApiKey || idToken.length > 8192) return null;
    const response = await fetchImpl(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as { users?: Array<{ localId?: string; email?: string }> };
    const user = payload.users?.[0];
    return user?.localId ? { localId: user.localId, email: user.email } : null;
  }

  async function refreshFirebaseToken(refreshToken: string): Promise<{ idToken: string; refreshToken: string; expiresIn: number; userId: string } | null> {
    if (!config.firebaseApiKey || refreshToken.length > 8192) return null;
    const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken });
    const response = await fetchImpl(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(config.firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      }
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      id_token?: string;
      refresh_token?: string;
      expires_in?: string;
      user_id?: string;
    };
    const expiresIn = Number(payload.expires_in);
    if (
      !payload.id_token ||
      !payload.refresh_token ||
      !payload.user_id ||
      !Number.isFinite(expiresIn) ||
      readJwtExpiry(payload.id_token) <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return {
      idToken: payload.id_token,
      refreshToken: payload.refresh_token,
      expiresIn,
      userId: payload.user_id,
    };
  }

  async function authorizeRequest(req: Request, res: Response): Promise<AuthorizedIdentity | null> {
    cleanupExpiredEntries();
    const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(req.get('authorization') || '');
    if (!match) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${publicUrl}/.well-known/oauth-protected-resource/api/mcp", scope="${READ_SCOPE}"`
      );
      jsonResponse(res, 401, { error: 'A valid CrestFlow sign-in is required.' });
      return null;
    }
    const session = accessSessions.get(match[1]);
    if (!session || session.accessExpiresAt <= Date.now()) {
      if (session) accessSessions.delete(session.accessToken);
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${publicUrl}/.well-known/oauth-protected-resource/api/mcp", scope="${READ_SCOPE}", error="invalid_token"`
      );
      jsonResponse(res, 401, { error: 'A valid CrestFlow sign-in is required.' });
      return null;
    }
    const now = Date.now();
    const bucket = rateBuckets.get(session.userId);
    if (!bucket || now >= bucket.resetAt) {
      rateBuckets.set(session.userId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    } else if (++bucket.count > RATE_LIMIT) {
      jsonResponse(res, 429, { error: 'Too many connector requests. Try again in a minute.' });
      return null;
    }
    return {
      localId: session.userId,
      firebaseIdToken: session.firebaseIdToken,
    };
  }

  async function queryCollection(
    collection: string,
    uid: string,
    limit: number,
    pageToken: string,
    idToken: string
  ): Promise<{ items: Record<string, unknown>[]; nextPageToken?: string }> {
    const database = encodeURIComponent(config.firebaseDatabaseId || '(default)');
    const parent = `projects/${encodeURIComponent(config.firebaseProjectId)}/databases/${database}/documents`;
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId: collection }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'userId' },
          op: 'EQUAL',
          value: { stringValue: uid },
        },
      },
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: limit + 1,
    };
    if (pageToken) {
      const cursorName = Buffer.from(pageToken, 'base64url').toString('utf8');
      const expectedPrefix = `${parent}/${collection}/`;
      if (
        Buffer.from(cursorName, 'utf8').toString('base64url') !== pageToken ||
        !cursorName.startsWith(expectedPrefix) ||
        cursorName.slice(expectedPrefix.length).includes('/')
      ) {
        throw new Error('Invalid pagination cursor.');
      }
      structuredQuery.startAt = {
        values: [{ referenceValue: cursorName }],
        before: false,
      };
    }

    const response = await fetchImpl(`https://firestore.googleapis.com/v1/${parent}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!response.ok) throw new Error('Firestore read failed.');
    const rows = (await response.json()) as Array<{ document?: FirestoreDocument }>;
    const documents = rows.map((row) => row.document).filter((doc): doc is FirestoreDocument => Boolean(doc));
    const hasMore = documents.length > limit;
    const page = documents.slice(0, limit).map((document) => decodeDocument(document, collection));
    return {
      items: page,
      ...(hasMore && page.length && documents[limit - 1].name
        ? { nextPageToken: Buffer.from(documents[limit - 1].name, 'utf8').toString('base64url') }
        : {}),
    };
  }

  router.get('/.well-known/oauth-authorization-server', (_req, res) => {
    if (!publicUrlConfigured) return jsonResponse(res, 503, { error: 'MCP_PUBLIC_URL must be a canonical HTTPS origin.' });
    jsonResponse(res, 200, {
      issuer: publicUrl,
      authorization_endpoint: `${publicUrl}${MCP_PATH}/oauth/authorize`,
      token_endpoint: `${publicUrl}${MCP_PATH}/oauth/token`,
      registration_endpoint: `${publicUrl}${MCP_PATH}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: [READ_SCOPE],
      revocation_endpoint: `${publicUrl}${MCP_PATH}/oauth/revoke`,
    });
  });

  const protectedResourceMetadata = (_req: Request, res: Response) => {
    if (!publicUrlConfigured) return jsonResponse(res, 503, { error: 'MCP_PUBLIC_URL must be a canonical HTTPS origin.' });
    jsonResponse(res, 200, {
      resource: `${publicUrl}${MCP_PATH}`,
      authorization_servers: [publicUrl],
      bearer_methods_supported: ['header'],
      scopes_supported: [READ_SCOPE],
    });
  };
  router.get('/.well-known/oauth-protected-resource', protectedResourceMetadata);
  router.get('/.well-known/oauth-protected-resource/api/mcp', protectedResourceMetadata);

  router.post(`${MCP_PATH}/oauth/register`, (req, res) => {
    cleanupExpiredEntries();
    const redirectUris = req.body?.redirect_uris;
    if (
      !Array.isArray(redirectUris) ||
      redirectUris.length === 0 ||
      redirectUris.length > 10 ||
      !redirectUris.every((uri: unknown) => typeof uri === 'string' && validRedirectUri(uri))
    ) {
      return jsonResponse(res, 400, { error: 'invalid_redirect_uri' });
    }
    if (registeredClients.size >= 1000) {
      return jsonResponse(res, 429, { error: 'registration_limit_reached' });
    }
    const clientId = `crestflow-${randomId(24)}`;
    const clientName =
      typeof req.body.client_name === 'string' && req.body.client_name.trim()
        ? req.body.client_name.trim().slice(0, 100)
        : 'MCP client';
    registeredClients.set(clientId, {
      name: clientName,
      redirectUris: new Set(redirectUris),
      expiresAt: Date.now() + OAUTH_CLIENT_TTL_MS,
    });
    return jsonResponse(res, 201, {
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });
  });

  router.get(`${MCP_PATH}/oauth/authorize`, (req, res) => {
    cleanupExpiredEntries();
    if (!publicUrlConfigured || !config.firebaseApiKey || !config.firebaseProjectId || !config.firebaseAuthDomain) {
      return jsonResponse(res, 503, { error: 'MCP OAuth is not configured.' });
    }
    const clientId = stringParam(req.query.client_id);
    const redirectUri = stringParam(req.query.redirect_uri);
    const state = stringParam(req.query.state);
    const codeChallenge = stringParam(req.query.code_challenge);
    const client = registeredClients.get(clientId);
    if (
      !client ||
      !client.redirectUris.has(redirectUri) ||
      stringParam(req.query.response_type) !== 'code' ||
      stringParam(req.query.code_challenge_method) !== 'S256' ||
      !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge) ||
      (stringParam(req.query.scope) !== '' &&
        !stringParam(req.query.scope).split(/\s+/).includes(READ_SCOPE)) ||
      !state ||
      state.length > 1024
    ) {
      return jsonResponse(res, 400, { error: 'invalid_request' });
    }
    const transactionId = randomId();
    transactions.set(transactionId, {
      clientId,
      redirectUri,
      state,
      codeChallenge,
      expiresAt: Date.now() + AUTH_TRANSACTION_TTL_MS,
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).type('html').send(oauthLoginHtml(transactionId, config, client.name));
  });

  router.post(`${MCP_PATH}/oauth/approve`, async (req, res) => {
    if (!publicUrlConfigured || req.get('origin') !== publicUrl) {
      return jsonResponse(res, 403, { error: 'origin_not_allowed' });
    }
    const transactionId = stringParam(req.body?.transactionId);
    const idToken = stringParam(req.body?.idToken);
    const refreshToken = stringParam(req.body?.refreshToken);
    const transaction = transactions.get(transactionId);
    if (!transaction || transaction.expiresAt < Date.now()) {
      transactions.delete(transactionId);
      return jsonResponse(res, 400, { error: 'authorization_expired' });
    }
    const identity = await lookupFirebaseIdentity(idToken);
    if (!identity) return jsonResponse(res, 401, { error: 'invalid_firebase_token' });
    const refreshed = await refreshFirebaseToken(refreshToken);
    if (!refreshed || refreshed.userId !== identity.localId) {
      return jsonResponse(res, 401, { error: 'invalid_refresh_token' });
    }

    transactions.delete(transactionId);
    const code = randomId();
    authorizationCodes.set(code, {
      clientId: transaction.clientId,
      redirectUri: transaction.redirectUri,
      userId: identity.localId,
      idToken: refreshed.idToken,
      refreshToken: refreshed.refreshToken,
      codeChallenge: transaction.codeChallenge,
      expiresAt: Date.now() + AUTH_CODE_TTL_MS,
    });
    const callback = new URL(transaction.redirectUri);
    callback.searchParams.set('code', code);
    callback.searchParams.set('state', transaction.state);
    return jsonResponse(res, 200, { redirect: callback.toString() });
  });

  router.post(`${MCP_PATH}/oauth/token`, async (req, res) => {
    cleanupExpiredEntries();
    const grantType = stringParam(req.body?.grant_type);
    if (grantType === 'authorization_code') {
      const code = stringParam(req.body?.code);
      const clientId = stringParam(req.body?.client_id);
      const redirectUri = stringParam(req.body?.redirect_uri);
      const verifier = stringParam(req.body?.code_verifier);
      const authorization = authorizationCodes.get(code);
      authorizationCodes.delete(code);
      const client = registeredClients.get(clientId);
      if (
        !authorization ||
        authorization.expiresAt < Date.now() ||
        authorization.clientId !== clientId ||
        authorization.redirectUri !== redirectUri ||
        !client ||
        !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)
      ) {
        return jsonResponse(res, 400, { error: 'invalid_grant' });
      }
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      if (!constantTimeEqual(challenge, authorization.codeChallenge)) {
        return jsonResponse(res, 400, { error: 'invalid_grant' });
      }
      const session = createOAuthSession(
        authorization.clientId,
        authorization.userId,
        authorization.idToken,
        authorization.refreshToken
      );
      if (session.accessExpiresAt <= Date.now()) {
        accessSessions.delete(session.accessToken);
        refreshSessions.delete(session.refreshToken);
        return jsonResponse(res, 400, { error: 'invalid_grant' });
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
      return jsonResponse(res, 200, oauthTokenResponse(session));
    }
    if (grantType === 'refresh_token') {
      const clientId = stringParam(req.body?.client_id);
      const refreshToken = stringParam(req.body?.refresh_token);
      const currentSession = refreshSessions.get(refreshToken);
      if (
        !registeredClients.has(clientId) ||
        !currentSession ||
        currentSession.clientId !== clientId ||
        currentSession.refreshExpiresAt <= Date.now()
      ) {
        return jsonResponse(res, 400, { error: 'invalid_grant' });
      }
      const refreshed = await refreshFirebaseToken(currentSession.firebaseRefreshToken);
      if (!refreshed || refreshed.userId !== currentSession.userId) {
        refreshSessions.delete(refreshToken);
        accessSessions.delete(currentSession.accessToken);
        return jsonResponse(res, 400, { error: 'invalid_grant' });
      }
      refreshSessions.delete(refreshToken);
      accessSessions.delete(currentSession.accessToken);
      const session = createOAuthSession(clientId, refreshed.userId, refreshed.idToken, refreshed.refreshToken);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
      return jsonResponse(res, 200, oauthTokenResponse(session));
    }
    return jsonResponse(res, 400, { error: 'unsupported_grant_type' });
  });

  router.post(`${MCP_PATH}/oauth/revoke`, (req, res) => {
    const token = stringParam(req.body?.token);
    const clientId = stringParam(req.body?.client_id);
    const session = accessSessions.get(token) || refreshSessions.get(token);
    if (session && session.clientId === clientId) {
      accessSessions.delete(session.accessToken);
      refreshSessions.delete(session.refreshToken);
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).end();
  });

  router.post(MCP_PATH, async (req, res) => {
    const rpc = req.body as RpcRequest;
    if (!rpc || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
      return jsonResponse(res, 400, { error: 'Invalid JSON-RPC request.' });
    }
    if (rpc.method.startsWith('notifications/')) return res.status(202).end();
    if (rpc.method === 'initialize') {
      if (rpc.id === undefined || (typeof rpc.id !== 'string' && typeof rpc.id !== 'number')) {
        return jsonResponse(res, 400, { error: 'JSON-RPC request id is required.' });
      }
      return jsonResponse(res, 200, {
        jsonrpc: '2.0',
        id: rpc.id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: 'crestflow-mcp', version: '1.0.0' },
        },
      });
    }
    if (rpc.id === undefined || (typeof rpc.id !== 'string' && typeof rpc.id !== 'number')) {
      return jsonResponse(res, 400, { error: 'JSON-RPC request id is required.' });
    }
    const identity = await authorizeRequest(req, res);
    if (!identity) return;

    if (rpc.method === 'ping') {
      return jsonResponse(res, 200, { jsonrpc: '2.0', id: rpc.id, result: {} });
    }
    if (rpc.method === 'tools/list') {
      return jsonResponse(res, 200, { jsonrpc: '2.0', id: rpc.id, result: { tools: toolDefinitions } });
    }
    if (rpc.method !== 'tools/call') {
      return jsonResponse(res, 200, {
        jsonrpc: '2.0',
        id: rpc.id,
        error: { code: -32601, message: 'Method not found.' },
      });
    }

    const params = (rpc.params && typeof rpc.params === 'object' ? rpc.params : {}) as {
      name?: unknown;
      arguments?: unknown;
    };
    const collectionByTool: Record<string, string> = {
      list_clients: 'clients',
      list_work_items: 'workItems',
      list_invoices: 'invoices',
    };
    const collection = typeof params.name === 'string' ? collectionByTool[params.name] : undefined;
    const args = validateToolArguments(params.arguments);
    if (!collection || !args) {
      return jsonResponse(res, 200, {
        jsonrpc: '2.0',
        id: rpc.id,
        error: { code: -32602, message: 'Unknown tool or invalid arguments.' },
      });
    }
    try {
      const page = await queryCollection(
        collection,
        identity.localId,
        args.limit,
        args.pageToken,
        identity.firebaseIdToken
      );
      const result = { collection, ...page };
      return jsonResponse(res, 200, {
        jsonrpc: '2.0',
        id: rpc.id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        },
      });
    } catch {
      return jsonResponse(res, 200, {
        jsonrpc: '2.0',
        id: rpc.id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'CrestFlow could not read your data. Check your access and try again.' }],
        },
      });
    }
  });

  router.all(MCP_PATH, (_req, res) => {
    res.setHeader('Allow', 'POST');
    return jsonResponse(res, 405, { error: 'Use POST for MCP requests.' });
  });

  return router;
}
