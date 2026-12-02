const { fail } = require('./domain.cjs');

const tierRank = { free: 0, pro: 1, ultra: 2 };
const timeZone = 'Asia/Qyzylorda';
const calendar = new Intl.DateTimeFormat('en-GB', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});

function wallTime(timestamp) {
  const parts = Object.fromEntries(calendar.formatToParts(timestamp).map(({ type, value }) => [type, Number(value)]));
  return [parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, timestamp % 1000];
}

function addCalendarMonths(timestamp, months) {
  const [year, month, day, ...clock] = wallTime(timestamp);
  const lastDay = new Date(Date.UTC(year, month + months + 1, 0)).getUTCDate();
  const target = Date.UTC(year, month + months, Math.min(day, lastDay), ...clock);
  const offset = instant => Date.UTC(...wallTime(instant)) - instant;
  return target - offset(target - offset(target));
}

function subscriptionState(user, now, owner) {
  const { paid, gift } = user.subscriptions || {};
  const sources = {
    paid: paid || null,
    gift: gift || null,
    legacy: user.entitlements?.tier && user.entitlements.tier !== 'free' ? user.entitlements : null
  };
  let tier = 'free';
  for (const grant of Object.values(sources)) {
    if (grant && (grant.expiresAt === null || grant.expiresAt > now) && tierRank[grant.tier] > tierRank[tier]) tier = grant.tier;
  }
  return { tier: owner ? 'ultra' : tier, allAccess: owner, sources, evaluatedAt: now };
}

function validateGift(data) {
  if (data.change === 'revoke' && !Object.hasOwn(data, 'tier') && !Object.hasOwn(data, 'months')) return;
  if (!['grant', 'extend'].includes(data.change) || !Object.hasOwn(tierRank, data.tier) || data.tier === 'free'
      || ![1, 3, 6, null].includes(data.months)) fail('invalid-argument', 'Invalid subscription change');
}

function changeGift(user, data, now) {
  user.subscriptions ??= {};
  const previous = user.subscriptions.gift || null;
  if (data.change === 'revoke') {
    delete user.subscriptions.gift;
    return;
  }
  const extending = data.change === 'extend';
  if (extending && (!previous || previous.tier !== data.tier)) fail('failed-precondition', 'Only a matching gift can be extended');
  const permanent = data.months === null || (extending && previous.expiresAt === null);
  const from = extending && previous.expiresAt > now ? previous.expiresAt : now;
  user.subscriptions.gift = {
    tier: data.tier, issuedAt: extending ? previous.issuedAt : now, updatedAt: now,
    expiresAt: permanent ? null : addCalendarMonths(from, data.months)
  };
}

module.exports = { tierRank, addCalendarMonths, subscriptionState, validateGift, changeGift };
