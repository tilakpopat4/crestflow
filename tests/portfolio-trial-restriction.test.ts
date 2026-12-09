import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveAccessFromSnapshot, normalizeEntitlementPayload } from '../src/lib/accessState';
import { resolvePortfolioTrialRedirect } from '../src/lib/authRedirect';
import { isPaidSubscriberRecord } from '../worker/entitlements';

const futureIso = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

describe('Strict 7-Day Trial Portfolio Restriction', () => {
  it('blocks 7-day trial users on client access state (isPaidSubscriber = false)', () => {
    const trialSnap = normalizeEntitlementPayload(
      {
        status: 'trialing',
        plan: 'pro_trial',
        billingCycle: 'trial',
        validUntil: futureIso(),
        trialStartedAt: new Date().toISOString(),
        trialUsed: true,
      },
      'trial-user-1',
    );
    const resolved = resolveAccessFromSnapshot(trialSnap);
    assert.equal(resolved.canWrite, true);
    assert.equal(resolved.state, 'trialing');
    assert.equal(resolved.isPaidSubscriber, false);
  });

  it('allows active paid and lifetime subscribers on client access state (isPaidSubscriber = true)', () => {
    const paidSnap = normalizeEntitlementPayload(
      {
        status: 'active',
        plan: 'pro_yearly',
        billingCycle: 'yearly',
        validUntil: futureIso(),
        trialUsed: true,
      },
      'paid-user-1',
    );
    const lifetimeSnap = normalizeEntitlementPayload(
      {
        status: 'active',
        plan: 'lifetime',
        billingCycle: 'lifetime',
        validUntil: null,
        trialUsed: true,
      },
      'lifetime-user-1',
    );
    assert.equal(resolveAccessFromSnapshot(paidSnap).isPaidSubscriber, true);
    assert.equal(resolveAccessFromSnapshot(lifetimeSnap).isPaidSubscriber, true);
  });

  it('blocks 7-day trial users in worker isPaidSubscriberRecord even if status were tampered to active with pro_trial plan', () => {
    assert.equal(
      isPaidSubscriberRecord({
        status: 'trialing',
        plan: 'pro_trial',
        billingCycle: 'trial',
        validUntil: futureIso(),
      }),
      false,
    );
    assert.equal(
      isPaidSubscriberRecord({
        status: 'active',
        plan: 'pro_trial',
        billingCycle: 'trial',
        validUntil: futureIso(),
      }),
      false,
    );
    assert.equal(
      isPaidSubscriberRecord({
        status: 'active',
        plan: 'pro_monthly',
        billingCycle: 'monthly',
        validUntil: futureIso(),
      }),
      true,
    );
  });

  it('enforces paidSubscriber() on publicProfiles, works, and portfolioStats in firestore.rules', () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert.match(rules, /function paidSubscriber\(uid\)/);
    assert.match(rules, /match \/publicProfiles\/\{username\}[\s\S]*paidSubscriber\(request\.auth\.uid\)/);
    assert.match(rules, /match \/works\/\{workId\}[\s\S]*paidSubscriber\(request\.auth\.uid\)/);
    assert.match(rules, /match \/portfolioStats\/\{userId\}[\s\S]*paidSubscriber\(userId\)/);
  });

  it('enforces requirePaidSubscription across worker portfolio owner & metadata endpoints', () => {
    const ownerCode = fs.readFileSync(path.resolve(process.cwd(), 'worker/routes/portfolioOwner.ts'), 'utf8');
    const publicCode = fs.readFileSync(path.resolve(process.cwd(), 'worker/routes/publicPortfolio.ts'), 'utf8');
    const statsCode = fs.readFileSync(path.resolve(process.cwd(), 'worker/routes/portfolioStats.ts'), 'utf8');
    assert.equal(ownerCode.includes('requireEntitlement('), false);
    assert.equal((ownerCode.match(/requirePaidSubscription\(/g) || []).length >= 4, true);
    assert.equal(((publicCode + '\n' + statsCode).match(/requirePaidSubscription\(/g) || []).length >= 2, true);
  });

  it('redirects 7-day trial and non-paid users on /portfolio or /onboarding to /pricing once loaded', () => {
    assert.equal(resolvePortfolioTrialRedirect('portfolio', false, false), 'pricing');
    assert.equal(resolvePortfolioTrialRedirect('onboarding', false, false), 'pricing');
    assert.equal(resolvePortfolioTrialRedirect('portfolio', false, true), null);
    assert.equal(resolvePortfolioTrialRedirect('portfolio', true, false), null);
    assert.equal(resolvePortfolioTrialRedirect('dashboard', false, false), null);
  });
});
