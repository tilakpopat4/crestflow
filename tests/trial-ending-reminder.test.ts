import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isTrialEndingWithinOneDay,
  buildTrialEndingCycleKey,
  formatTrialExpiryLabel,
  ONE_DAY_MS,
} from '../src/lib/trialReminder';
import { isEligibleForOneDayTrialEmail } from '../worker/routes/trialEndingRoute';
import { renderTrialEndingSoonTemplate } from '../worker/emailTemplates';

const ROOT = process.cwd();

describe('Trial Days-Left Placement & 1-Day-Before-Expiry Alerts', () => {
  const nowMs = new Date('2026-12-06T12:00:00.000Z').getTime();

  it('1. isTrialEndingWithinOneDay triggers strictly when 0 < remaining <= 24 hours', () => {
    const in12h = new Date(nowMs + 12 * 3600 * 1000).toISOString();
    const in24h = new Date(nowMs + ONE_DAY_MS).toISOString();
    const in25h = new Date(nowMs + 25 * 3600 * 1000).toISOString();
    const expired = new Date(nowMs - 60 * 1000).toISOString();

    assert.equal(isTrialEndingWithinOneDay('trialing', in12h, nowMs), true);
    assert.equal(isTrialEndingWithinOneDay('trialing', in24h, nowMs), true);
    assert.equal(isTrialEndingWithinOneDay('trialing', in25h, nowMs), false);
    assert.equal(isTrialEndingWithinOneDay('trialing', expired, nowMs), false);
    assert.equal(isTrialEndingWithinOneDay('active', in12h, nowMs), false);
    assert.equal(isTrialEndingWithinOneDay('none', in12h, nowMs), false);
    assert.equal(buildTrialEndingCycleKey('u_123', in12h), 'trial_ending_1d_u_123_2026-12-07');
    assert.equal(formatTrialExpiryLabel(in24h, nowMs), '1 day left');
    assert.equal(formatTrialExpiryLabel(in12h, nowMs), '12h left');
  });

  it('2. Server eligibility check enforces 24-hour window and deduplication flags', () => {
    const in18h = new Date(nowMs + 18 * 3600 * 1000).toISOString();
    const in36h = new Date(nowMs + 36 * 3600 * 1000).toISOString();

    assert.equal(
      isEligibleForOneDayTrialEmail({ status: 'trialing', validUntil: in18h }, nowMs),
      true,
    );
    assert.equal(
      isEligibleForOneDayTrialEmail({ status: 'trialing', validUntil: in36h }, nowMs),
      false,
    );
    assert.equal(
      isEligibleForOneDayTrialEmail({ status: 'trialing', validUntil: in18h, notifiedTrialEndingSoon: true }, nowMs),
      false,
    );
    assert.equal(
      isEligibleForOneDayTrialEmail({ status: 'trialing', validUntil: in18h, notifiedTrialDay5: true }, nowMs),
      false,
    );
    assert.equal(
      isEligibleForOneDayTrialEmail({ status: 'active', validUntil: in18h }, nowMs),
      false,
    );
  });

  it('3. 1-day-left automated email template escapes user input and links to /pricing', () => {
    const rendered = renderTrialEndingSoonTemplate({
      name: 'Tilak <script>alert(1)</script>',
      validUntilFormatted: '7 Dec 2026',
      pricingUrl: 'https://crestflow.space/pricing',
    });

    assert.equal(rendered.subject, '1 day left on your CrestFlow trial');
    assert.ok(rendered.html.includes('https://crestflow.space/pricing'));
    assert.ok(rendered.html.includes('&lt;script&gt;'));
    assert.ok(!rendered.html.includes('<script>'));
    assert.ok(rendered.text.includes('1 day remaining'));
  });

  it('4. TrialProgressCard is removed from DashboardTab and embedded inside ProfileSubscriptionSection', () => {
    const dashboardSrc = fs.readFileSync(path.join(ROOT, 'src/components/DashboardTab.tsx'), 'utf8');
    const profileSubSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/profile/ProfileSubscriptionSection.tsx'),
      'utf8',
    );
    assert.ok(!dashboardSrc.includes('TrialProgressCard'), 'DashboardTab must not render TrialProgressCard');
    assert.ok(profileSubSrc.includes('TrialProgressCard'), 'ProfileSubscriptionSection must embed TrialProgressCard');
  });
});
