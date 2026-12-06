import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { serverTimestamp } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { describe, test, before, after, beforeEach } from 'node:test';

let testEnv: RulesTestEnvironment;

const SUPER_ADMIN_UID = 'uid_super_admin';
const SUPER_ADMIN_EMAIL = 'tilakpopat2007@gmail.com';
const NORMAL_UID = 'uid_normal_user';

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'crestflow-dirty-dozen-rules-test',
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection('admin_audit_logs').doc('audit_1').set({
      id: 'audit_1',
      action: 'whitelist_add',
      target: 'vip@example.com',
      details: 'Initial VIP grant',
      actorUid: SUPER_ADMIN_UID,
      actorEmail: SUPER_ADMIN_EMAIL,
      status: 'success',
      affectedCount: 1,
      createdAt: new Date(),
    });
    await db.collection('admin_tasks').doc('task_1').set({
      id: 'task_1',
      title: 'Review invoice query',
      notes: '',
      category: 'ops',
      priority: 'normal',
      status: 'pending',
      targetEmail: 'user@example.com',
      createdByUid: SUPER_ADMIN_UID,
      createdByEmail: SUPER_ADMIN_EMAIL,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await db.collection('profiles').doc(NORMAL_UID).set({
      userId: NORMAL_UID,
      name: 'Normal Editor',
      email: 'normal@example.com',
    });
  });
});

describe('Dirty Dozen Hardened Firestore Rules Suite', () => {
  test('1. Unverified admin email spoof is denied', async () => {
    const spoofDb = testEnv
      .authenticatedContext('uid_spoof', { email: SUPER_ADMIN_EMAIL, email_verified: false })
      .firestore();
    await assertFails(spoofDb.collection('admin_audit_logs').doc('audit_1').get());
  });

  test('2. Non-admin cannot read admin_audit_logs or admin_tasks', async () => {
    const normalDb = testEnv
      .authenticatedContext(NORMAL_UID, { email: 'normal@example.com', email_verified: true })
      .firestore();
    await assertFails(normalDb.collection('admin_audit_logs').doc('audit_1').get());
    await assertFails(normalDb.collection('admin_tasks').doc('task_1').get());
  });

  test('3. Admin cannot spoof actorUid in admin_audit_logs', async () => {
    const adminDb = testEnv
      .authenticatedContext(SUPER_ADMIN_UID, { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertFails(
      adminDb.collection('admin_audit_logs').doc('audit_spoof').set({
        id: 'audit_spoof',
        action: 'whitelist_add',
        target: 'x@example.com',
        details: 'Spoofed actor',
        actorUid: 'someone_else',
        actorEmail: SUPER_ADMIN_EMAIL,
        status: 'success',
        affectedCount: 1,
        createdAt: serverTimestamp(),
      }),
    );
  });

  test('4. Admin cannot forge client timestamp in admin_audit_logs', async () => {
    const adminDb = testEnv
      .authenticatedContext(SUPER_ADMIN_UID, { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertFails(
      adminDb.collection('admin_audit_logs').doc('audit_time').set({
        id: 'audit_time',
        action: 'whitelist_add',
        target: 'x@example.com',
        details: 'Forged time',
        actorUid: SUPER_ADMIN_UID,
        actorEmail: SUPER_ADMIN_EMAIL,
        status: 'success',
        affectedCount: 1,
        createdAt: new Date(2020, 0, 1),
      }),
    );
  });

  test('5 & 6. admin_audit_logs are strictly append-only (no update or delete)', async () => {
    const adminDb = testEnv
      .authenticatedContext(SUPER_ADMIN_UID, { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertFails(adminDb.collection('admin_audit_logs').doc('audit_1').update({ details: 'tampered' }));
    await assertFails(adminDb.collection('admin_audit_logs').doc('audit_1').delete());
  });

  test('7 & 8. Shadow fields and oversized strings are rejected on admin_tasks', async () => {
    const adminDb = testEnv
      .authenticatedContext(SUPER_ADMIN_UID, { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertFails(
      adminDb.collection('admin_tasks').doc('task_shadow').set({
        id: 'task_shadow',
        title: 'Valid title',
        notes: '',
        category: 'ops',
        priority: 'normal',
        status: 'pending',
        targetEmail: '',
        createdByUid: SUPER_ADMIN_UID,
        createdByEmail: SUPER_ADMIN_EMAIL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isSuperApproved: true,
      }),
    );
    await assertFails(
      adminDb.collection('admin_tasks').doc('task_big').set({
        id: 'task_big',
        title: 'a'.repeat(250),
        notes: '',
        category: 'ops',
        priority: 'normal',
        status: 'pending',
        targetEmail: '',
        createdByUid: SUPER_ADMIN_UID,
        createdByEmail: SUPER_ADMIN_EMAIL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  test('9 & 10. Immutable fields and invalid status enums are rejected on admin_tasks update', async () => {
    const adminDb = testEnv
      .authenticatedContext(SUPER_ADMIN_UID, { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertFails(
      adminDb.collection('admin_tasks').doc('task_1').update({
        createdByUid: 'hijacked_uid',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      adminDb.collection('admin_tasks').doc('task_1').update({
        status: 'bypassed',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      adminDb.collection('admin_tasks').doc('task_1').update({
        status: 'completed',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  test('11. Path ID poisoning is rejected', async () => {
    const adminDb = testEnv
      .authenticatedContext(SUPER_ADMIN_UID, { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertFails(
      adminDb.collection('admin_tasks').doc('bad..id$$').set({
        id: 'bad..id$$',
        title: 'Poisoned ID',
        notes: '',
        category: 'ops',
        priority: 'normal',
        status: 'pending',
        targetEmail: '',
        createdByUid: SUPER_ADMIN_UID,
        createdByEmail: SUPER_ADMIN_EMAIL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  test('12. Normal user cannot self-escalate admin privileges', async () => {
    const normalDb = testEnv
      .authenticatedContext(NORMAL_UID, { email: 'normal@example.com', email_verified: true })
      .firestore();
    await assertFails(normalDb.collection('profiles').doc(NORMAL_UID).update({ isAdmin: true }));
    await assertFails(
      normalDb.collection('admin_users').doc('normal@example.com').set({
        email: 'normal@example.com',
        role: 'admin',
      }),
    );
  });
});
