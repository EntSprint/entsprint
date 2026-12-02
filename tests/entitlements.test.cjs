const { test } = require('node:test');
const assert = require('node:assert/strict');
const { addCalendarMonths, subscriptionState } = require('../functions/entitlements.cjs');

test('calendar months preserve the local clock and clamp the day in Qyzylorda', () => {
  for (const [start, months, end] of [
    ['2026-01-31T23:15:10.123+05:00', 1, '2026-02-28T23:15:10.123+05:00'],
    ['2028-01-31T00:15:00+05:00', 1, '2028-02-29T00:15:00+05:00'],
    ['2026-08-31T01:00:00+05:00', 6, '2027-02-28T01:00:00+05:00'],
    ['2018-11-20T15:15:00+06:00', 3, '2019-02-20T15:15:00+05:00']
  ]) assert.equal(addCalendarMonths(Date.parse(start), months), Date.parse(end));
});

test('server time and source precedence preserve paid history and owner access', () => {
  const user = { subscriptions: { paid: { tier: 'pro', expiresAt: null }, gift: { tier: 'ultra', expiresAt: 500 } } };
  assert.equal(subscriptionState(user, 499, false).tier, 'ultra');
  assert.equal(subscriptionState(user, 500, false).tier, 'pro');
  assert.equal(subscriptionState({}, 500, true).allAccess, true);
  assert.equal(subscriptionState({}, 500, true).tier, 'ultra');
});
