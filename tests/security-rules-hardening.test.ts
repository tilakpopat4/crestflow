import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { describe, test, before, after, beforeEach } from 'node:test';

let testEnv: RulesTestEnvironment;

const U_NORMAL = 'uid_normal_user';
const U_BLOCKED = 'uid_blocked_user';
const U_ADMIN = 'uid_admin_user';

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'crestflow-security-rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  const future = new Date(Date.now() + 10 * 86400 * 1000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection('admin_users').doc('admin@test.com').set({ role: 'admin' });
    await db.collection('blocked_users').doc(U_BLOCKED).set({ blocked: true });
    await db.collection('entitlements').doc(U_NORMAL).set({ userId: U_NORMAL, status: 'active', plan: 'pro_monthly', validUntil: future });
    await db.collection('entitlements').doc(U_BLOCKED).set({ userId: U_BLOCKED, status: 'active', plan: 'pro_monthly', validUntil: future });
    await db.collection('_connection_test').doc('ping').set({ ok: true });
  });
});

describe('Security Hardening Firestore & Storage Rules Suite', () => {
  test('1. admin_users: normal user cannot read; admin can', async () => {
    const normalDb = testEnv.authenticatedContext(U_NORMAL, { email: 'normal@test.com' }).firestore();
    await assertFails(normalDb.collection('admin_users').doc('admin@test.com').get());

    const adminDb = testEnv.authenticatedContext(U_ADMIN, { email: 'admin@test.com', email_verified: true, admin: true }).firestore();
    await assertSucceeds(adminDb.collection('admin_users').doc('admin@test.com').get());

    const unverifiedSuperDb = testEnv.authenticatedContext('uid_unv_super', { email: 'tilakpopat2007@gmail.com', email_verified: false }).firestore();
    await assertFails(unverifiedSuperDb.collection('admin_users').doc('admin@test.com').get());
  });

  test('2. blocked_users: blocked user is denied on isSignedIn() and entitled() paths', async () => {
    const blockedDb = testEnv.authenticatedContext(U_BLOCKED, { email: 'blocked@test.com' }).firestore();
    await assertFails(blockedDb.collection('_connection_test').doc('ping').get());
    await assertFails(blockedDb.collection('clients').doc('c1').set({ userId: U_BLOCKED, name: 'Test' }));
    await assertFails(blockedDb.collection('blocked_users').doc(U_BLOCKED).delete());
  });

  test('3. _connection_test: signed-in read-only; signed-out denied', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(anonDb.collection('_connection_test').doc('ping').get());

    const userDb = testEnv.authenticatedContext(U_NORMAL).firestore();
    await assertSucceeds(userDb.collection('_connection_test').doc('ping').get());
    await assertFails(userDb.collection('_connection_test').doc('ping').set({ ok: false }));
  });

  test('4. storage.rules: non-image or >2MB profilePictures upload is denied', async () => {
    const storage = testEnv.authenticatedContext(U_NORMAL).storage();
    const textRef = storage.ref(`profilePictures/${U_NORMAL}/bad.txt`);
    await assertFails(textRef.put(Buffer.from('hello'), { contentType: 'text/plain' }));

    const bigImgRef = storage.ref(`profilePictures/${U_NORMAL}/big.png`);
    await assertFails(bigImgRef.put(Buffer.alloc(2 * 1024 * 1024 + 10), { contentType: 'image/png' }));
  });

  test('5. profiles/{uid}/private/drive: denied for owner and other users (read and write)', async () => {
    const ownerDb = testEnv.authenticatedContext(U_NORMAL, { email: 'user@test.com', email_verified: true }).firestore();
    const otherDb = testEnv.authenticatedContext('user_other', { email: 'other@test.com', email_verified: true }).firestore();

    await assertFails(ownerDb.collection('profiles').doc(U_NORMAL).collection('private').doc('drive').get());
    await assertFails(ownerDb.collection('profiles').doc(U_NORMAL).collection('private').doc('drive').set({ refreshToken: 'leak' }));
    await assertFails(otherDb.collection('profiles').doc(U_NORMAL).collection('private').doc('drive').get());
    await assertFails(otherDb.collection('profiles').doc(U_NORMAL).collection('private').doc('drive').set({ refreshToken: 'leak' }));
  });
});
