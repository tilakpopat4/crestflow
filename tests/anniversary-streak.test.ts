import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStreakAndAccountStats, calculateWorkJourney } from '../src/lib/anniversary';

test('calculateWorkJourney returns positive remaining days for nextMilestone', () => {
  const now = new Date(2026, 11, 25); // 25 Dec 2026
  const journey = calculateWorkJourney('2026-02-15', now);
  assert.ok(journey);
  assert.equal(journey.workedDays, 313);
  assert.ok(journey.nextMilestone);
  assert.equal(journey.nextMilestone.id, '1_year');
  const daysLeft = Math.max(0, -journey.nextMilestone.diffDays);
  assert.equal(daysLeft, 52);
});

test('calculateStreakAndAccountStats enforces work-start, 6th-day expiry, account age, and achievements', () => {
  const now = new Date(2026, 11, 25); // 25 Dec 2026

  // 1. Must log work to start streak
  const notStarted = calculateStreakAndAccountStats({
    userId: 'u1',
    accountCreatedAt: '2026-02-15T00:00:00Z',
    workDates: [],
    now,
    persistVisit: false,
  });
  assert.equal(notStarted.streakStatus, 'not_started');
  assert.equal(notStarted.streakDays, 0);
  assert.equal(notStarted.accountAgeDays, 313);
  assert.equal(notStarted.achievements.find((a) => a.id === '3_months')?.unlocked, true);
  assert.equal(notStarted.achievements.find((a) => a.id === '6_months')?.unlocked, true);
  assert.equal(notStarted.achievements.find((a) => a.id === '1_year')?.unlocked, false);

  // 2. Active on day 5 of inactivity (20 Dec -> 25 Dec = 5 days)
  const activeDay5 = calculateStreakAndAccountStats({
    userId: 'u2',
    accountCreatedAt: '2026-02-15',
    workDates: ['2026-12-20'],
    now,
    persistVisit: false,
  });
  assert.equal(activeDay5.streakStatus, 'active');
  assert.equal(activeDay5.streakDays, 6);

  // 3. Expired on 6th day of inactivity (19 Dec -> 25 Dec = 6 days)
  const expiredDay6 = calculateStreakAndAccountStats({
    userId: 'u3',
    accountCreatedAt: '2026-02-15',
    workDates: ['2026-12-19'],
    now,
    persistVisit: false,
  });
  assert.equal(expiredDay6.streakStatus, 'expired');
  assert.equal(expiredDay6.streakDays, 0);
  assert.equal(expiredDay6.inactivityDays, 6);
});
