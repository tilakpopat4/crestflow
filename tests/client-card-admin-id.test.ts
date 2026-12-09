import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildClientCodeMap, formatClientCode } from '../src/lib/clientCodeUtils';

test('buildClientCodeMap generates deterministic, meaningful sequential codes instead of random UUIDs', () => {
  const clients = [
    {
      id: '9e81f4a0-3c12-4d91-a222-111111111111',
      name: 'Beta Studio',
      createdAt: Date.UTC(2026, 4, 10),
    },
    {
      id: '2a14c7b9-8f44-4a10-b333-222222222222',
      name: 'Alpha Labs',
      createdAt: Date.UTC(2026, 1, 2),
      clientFrom: '2025-11',
    },
    {
      id: 'f771d0e2-5b11-4099-c444-333333333333',
      name: 'Gamma Media',
      createdAt: 0,
    },
  ];

  const codeMap = buildClientCodeMap(clients);

  assert.equal(codeMap.get(clients[1].id), 'CL-2025-001');
  assert.equal(codeMap.get(clients[0].id), 'CL-2026-002');
  assert.equal(codeMap.get(clients[2].id), 'CL-003');

  for (const [rawId, code] of codeMap.entries()) {
    assert.ok(/^CL-(?:\d{4}-)?\d{3}$/.test(code), `Unexpected code format: ${code}`);
    assert.ok(!code.includes(rawId.split('-')[0]), 'Client code must not leak random UUID fragments');
  }

  assert.equal(formatClientCode(clients[0], clients), 'CL-2026-002');
});

test('ClientCard hides client IDs from regular users and only renders adminClientCode when provided', () => {
  const clientCardPath = path.join(process.cwd(), 'src', 'components', 'clients', 'ClientCard.tsx');
  const source = fs.readFileSync(clientCardPath, 'utf8');

  assert.ok(!source.includes("client.id.split('-')"), 'ClientCard must not display random UUID prefixes');
  assert.ok(source.includes('{adminClientCode && ('), 'ClientCard must conditionally render adminClientCode');
});

test('ClientsTab gates adminClientCode strictly behind useAdminAuth isAdmin', () => {
  const clientsTabPath = path.join(process.cwd(), 'src', 'components', 'ClientsTab.tsx');
  const source = fs.readFileSync(clientsTabPath, 'utf8');

  assert.ok(source.includes('useAdminAuth(user)'), 'ClientsTab must resolve admin access via useAdminAuth');
  assert.ok(
    source.includes('adminClientCode={isAdmin ? adminClientCodes.get(client.id) : undefined}'),
    'ClientsTab must only pass adminClientCode for admin users',
  );
});
