import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import express from 'express';
import http from 'node:http';
import { createMcpConnectorRouter } from '../server/mcpConnector.ts';

let server: http.Server;
let baseUrl = '';
let lastFirestoreQuery: Record<string, unknown> | undefined;
let issuedAccessToken = '';
let issuedClientId = '';
const firebaseIdToken = [
  'header',
  Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url'),
  'signature',
].join('.');

const fakeFetch: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  if (url.hostname === 'identitytoolkit.googleapis.com') {
    const { idToken } = JSON.parse(String(init?.body)) as { idToken: string };
    if (idToken !== 'valid-id-token') return Response.json({ error: 'invalid token' }, { status: 400 });
    return Response.json({ users: [{ localId: 'user-1', email: 'owner@example.test' }] });
  }
  if (url.hostname === 'securetoken.googleapis.com') {
    const body = new URLSearchParams(String(init?.body));
    if (!['valid-refresh-token', 'rotated-refresh-token'].includes(body.get('refresh_token') || '')) {
      return Response.json({ error: 'invalid refresh token' }, { status: 400 });
    }
    return Response.json({
      id_token: firebaseIdToken,
      refresh_token: 'rotated-refresh-token',
      expires_in: '3600',
      user_id: 'user-1',
    });
  }
  if (url.hostname === 'firestore.googleapis.com') {
    lastFirestoreQuery = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return Response.json([
      {
        document: {
          name: 'projects/test-project/databases/(default)/documents/clients/client-1',
          fields: {
            userId: { stringValue: 'user-1' },
            name: { stringValue: 'Client One' },
            email: { stringValue: 'client@example.test' },
            notes: { stringValue: 'must not escape' },
            bankAccount: { stringValue: 'must not escape' },
          },
        },
      },
    ]);
  }
  throw new Error(`Unexpected mock request: ${url}`);
};

before(async () => {
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
  app.use(
    createMcpConnectorRouter({
      publicUrl: baseUrl,
      firebaseApiKey: 'test-api-key',
      firebaseAuthDomain: 'test.firebaseapp.com',
      firebaseProjectId: 'test-project',
      firebaseDatabaseId: '(default)',
      fetchImpl: fakeFetch,
    })
  );
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test('registers an OAuth client and serves a PKCE-protected read-only MCP tool', async () => {
  const registration = await fetch(`${baseUrl}/api/mcp/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'ChatGPT <img src=x onerror=alert(1)>',
      redirect_uris: ['http://localhost:9988/callback'],
    }),
  });
  assert.equal(registration.status, 201);
  const client = (await registration.json()) as { client_id: string };
  issuedClientId = client.client_id;

  const verifier = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: client.client_id,
    redirect_uri: 'http://localhost:9988/callback',
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: 'mcp:read',
    state: 'round-trip-state',
  });
  const authorize = await fetch(`${baseUrl}/api/mcp/oauth/authorize?${params}`);
  assert.equal(authorize.status, 200);
  const loginPage = await authorize.text();
  assert.match(loginPage, /ChatGPT &lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(loginPage, /ChatGPT <img/);
  const transactionId = loginPage.match(/transactionId: "([^"]+)"/)?.[1];
  assert.ok(transactionId);

  const approval = await fetch(`${baseUrl}/api/mcp/oauth/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: baseUrl },
    body: JSON.stringify({
      transactionId,
      idToken: 'valid-id-token',
      refreshToken: 'valid-refresh-token',
    }),
  });
  assert.equal(approval.status, 200);
  const redirect = new URL(((await approval.json()) as { redirect: string }).redirect);
  assert.equal(redirect.searchParams.get('state'), 'round-trip-state');
  const code = redirect.searchParams.get('code');
  assert.ok(code);

  const tokenResponse = await fetch(`${baseUrl}/api/mcp/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: client.client_id,
      redirect_uri: 'http://localhost:9988/callback',
      code,
      code_verifier: verifier,
    }),
  });
  assert.equal(tokenResponse.status, 200);
  const tokens = (await tokenResponse.json()) as { access_token: string; token_type: string; refresh_token: string };
  assert.notEqual(tokens.access_token, firebaseIdToken);
  assert.equal(tokens.token_type, 'Bearer');
  assert.notEqual(tokens.refresh_token, 'rotated-refresh-token');
  issuedAccessToken = tokens.access_token;

  const initialize = await fetch(`${baseUrl}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  });
  assert.equal(initialize.status, 200);
  assert.equal((await initialize.json() as { result: { capabilities: { tools: object } } }).result.capabilities.tools !== undefined, true);

  const toolResponse = await fetch(`${baseUrl}/api/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokens.access_token}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'list_clients', arguments: { limit: 5 } },
    }),
  });
  assert.equal(toolResponse.status, 200);
  const toolResult = (await toolResponse.json()) as {
    result: { structuredContent: { items: Array<Record<string, unknown>> } };
  };
  const resultClient = toolResult.result.structuredContent.items[0];
  assert.equal(resultClient.name, 'Client One');
  assert.equal(resultClient.email, 'client@example.test');
  assert.equal('notes' in resultClient, false);
  assert.equal('bankAccount' in resultClient, false);

  const structuredQuery = lastFirestoreQuery?.structuredQuery as {
    where: { fieldFilter: { field: { fieldPath: string }; value: { stringValue: string } } };
  };
  assert.equal(structuredQuery.where.fieldFilter.field.fieldPath, 'userId');
  assert.equal(structuredQuery.where.fieldFilter.value.stringValue, 'user-1');

  const refreshResponse = await fetch(`${baseUrl}/api/mcp/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: client.client_id,
      refresh_token: tokens.refresh_token,
    }),
  });
  assert.equal(refreshResponse.status, 200, await refreshResponse.clone().text());
  const renewed = (await refreshResponse.json()) as { access_token: string; refresh_token: string };
  assert.notEqual(renewed.access_token, tokens.access_token);
  assert.notEqual(renewed.refresh_token, tokens.refresh_token);
  issuedAccessToken = renewed.access_token;

  const expiredAccess = await fetch(`${baseUrl}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens.access_token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }),
  });
  assert.equal(expiredAccess.status, 401);
});

test('rejects invalid tool arguments and unauthenticated data requests', async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  assert.equal(unauthenticated.status, 401);
  assert.match(unauthenticated.headers.get('www-authenticate') || '', /oauth-protected-resource/);

  const invalidArguments = await fetch(`${baseUrl}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${issuedAccessToken}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'list_clients', arguments: { limit: 5, uid: 'another-user' } },
    }),
  });
  assert.equal(invalidArguments.status, 200);
  const result = (await invalidArguments.json()) as { error: { code: number } };
  assert.equal(result.error.code, -32602);
});

test('revokes connector access tokens', async () => {
  const revoke = await fetch(`${baseUrl}/api/mcp/oauth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: issuedClientId, token: issuedAccessToken }),
  });
  assert.equal(revoke.status, 200);

  const request = await fetch(`${baseUrl}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${issuedAccessToken}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }),
  });
  assert.equal(request.status, 401);
});
