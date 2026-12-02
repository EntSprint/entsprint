const { HttpsError } = require('firebase-functions/v2/https');
const { categories, defaults, prices } = require('./catalog.cjs');
function fail(code, message) { throw new HttpsError(code, message); }
function fields(value, allowed, required = allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).some(key => !allowed.includes(key))
      || required.some(key => !Object.hasOwn(value, key))) fail('invalid-argument', 'Unexpected fields');
}
function string(value, max = 100, min = 0) {
  if (typeof value !== 'string' || value.length > max || /[\x00-\x1f\x7f]/.test(value) || value.trim().length < min) fail('invalid-argument', 'Invalid text');
  return value.trim();
}
function id(value) { if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(value)) fail('invalid-argument', 'Invalid operation ID'); return value; }
function social(value, platform) {
  string(value, 200);
  if (!value) return '';
  const host = platform === 'instagram' ? 'instagram.com' : 'tiktok.com';
  const username = value.replace(/^@/, '');
  if (/^[a-zA-Z0-9._]{1,40}$/.test(username)) return `https://${host}/${platform === 'tiktok' ? '@' : ''}${username}`;
  let url; try { url = new URL(value); } catch { fail('invalid-argument', 'Invalid social URL'); }
  if (url.protocol !== 'https:' || ![host, `www.${host}`].includes(url.hostname) || url.username || url.password || url.port || url.search || url.hash || !/^\/@?[a-zA-Z0-9._]{1,40}\/?$/.test(url.pathname)) fail('invalid-argument', 'Invalid social URL');
  return url.href;
}
function profile(value, ownedItems) {
  fields(value, ['fullName', 'branch', 'bio', 'combination', 'instagram', 'tiktok', 'avatarConfig']);
  const result = { fullName: string(value.fullName, 100, 3), branch: string(value.branch, 120, 1), bio: string(value.bio, 500), combination: string(value.combination, 100), instagram: social(value.instagram, 'instagram'), tiktok: social(value.tiktok, 'tiktok') };
  fields(value.avatarConfig, Object.keys(defaults));
  result.avatarConfig = {};
  for (const [category, item] of Object.entries(value.avatarConfig)) {
    if (!Object.hasOwn(categories[category], item) || !ownedItems.includes(item)) fail('permission-denied', 'Item is not owned');
    result.avatarConfig[category] = item;
  }
  return result;
}
function freshUser(uid, now) {
  return { uid, status: 'active', createdAt: now, updatedAt: now,
    profile: { fullName: 'Ученик', branch: 'GradeUp', bio: '', combination: '', instagram: '', tiktok: '', avatarConfig: { ...defaults } },
    wallet: { coins: 50, ownedItems: Object.keys(prices).filter(key => prices[key] === 0), coinClaims: {}, coinPurchases: {} },
    progress: { learned: [], bestStreak: 0, bestScore: 0, exams: 0, timeSeconds: 0, errors: 0 },
    day: { date: day(now), learned: [], bestStreak: 0, exams: 0, starts: 0 },
    entitlements: { tier: 'free', expiresAt: 0 }, activeAttempt: null, lastMutationAt: 0 };
}
function day(now) { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Qyzylorda', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); }
function currentDay(user, now) { return user.day.date === day(now) ? user.day : { date: day(now), learned: [], bestStreak: 0, exams: 0, starts: 0 }; }
function publicProfile(user, owner = false) {
  return { uid: user.uid, fullName: user.profile.fullName, branch: user.profile.branch, avatarConfig: user.profile.avatarConfig,
    learned: user.progress.learned.length, errors: user.progress.errors, timeSeconds: user.progress.timeSeconds,
    examResults: [{ lesson: 'verified', score: user.progress.bestScore }], verified: true, owner };
}
module.exports = { fail, fields, string, id, social, profile, freshUser, day, currentDay, publicProfile };
