'use strict';
const { randomBytes, randomInt, createHash } = require('node:crypto');
const { prices:catalogPrices, quests } = require('./catalog.cjs');
const { fail, fields, string, id, profile, freshUser, currentDay, publicProfile } = require('./domain.cjs');
const { tierRank, subscriptionState, validateGift, changeGift } = require('./entitlements.cjs');
const { paidTiers, attemptSize } = require('./paid-bank.cjs');
module.exports = function createService({ db, auth, prices=catalogPrices, readBank, paidBank = {}, listUsers, searchUsers, listAudit, ownerUid, adminUids = [], reservedMigrationUids = [], privacyMode = false }) {
const getAuth = () => auth;
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const projection = user => ({...publicProfile(user, user.uid === ownerUid), ...(privacyMode ? {publication:user.publication||{}} : {})});
const state = (user, now) => ({ ...user, access: subscriptionState(user, now, user.uid === ownerUid),
  paidBanks: paidTiers.filter(tier => paidBank[tier] && hasTier(user, now, tier)) });
const summary = (user, now) => ({
  uid: user.uid, fullName: user.profile.fullName, branch: user.profile.branch,
  username: user.username || '', status: user.status, access: subscriptionState(user, now, user.uid === ownerUid)
});
const studentDetails = user => ({ coins: user.wallet.coins, items: user.wallet.ownedItems.length,
  learned: user.progress.learned.length, exams: user.progress.exams, bestScore: user.progress.bestScore });
function bank() {
  const list = readBank();
  if (!Array.isArray(list) || list.length < 10 || list.length > 5000 || new Set(list.map(q => q.id)).size !== list.length || list.some(q => typeof q.id !== 'string' || q.id.length > 80 || typeof q.q !== 'string' || q.q.length > 5000 || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 10 || q.options.some(option => typeof option !== 'string' || option.length > 2000) || !Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length)) fail('failed-precondition', 'Invalid private bank');
  return list;
}
async function identity(request) {
  if (!request.auth) fail('unauthenticated', 'Sign in with Firebase Authentication');
  const header = request.rawRequest.headers.authorization || '';
  if (!header.startsWith('Bearer ')) fail('unauthenticated', 'ID token required');
  let decoded; try { decoded = await getAuth().verifyIdToken(header.slice(7), true); } catch { fail('unauthenticated', 'Invalid or revoked ID token'); }
  if (decoded.uid !== request.auth.uid || !/^[-a-zA-Z0-9_]{1,128}$/.test(decoded.uid) ||
      (decoded.email_verified !== true && decoded.gradeup_username_verified !== true) || !Number.isInteger(decoded.auth_time)) fail('permission-denied', 'Verify your identity');
  const record = (await db.doc(`users/${decoded.uid}`).get()).data();
  if (record && (record.status !== 'active' || decoded.auth_time <= (record.sessionCutoff || 0))) fail('permission-denied', 'Sign in again');
  return decoded;
}
function active(user) { if (!user || user.status !== 'active') fail('permission-denied', 'Account unavailable'); }
function hasTier(user, now, tier) {
  const access = subscriptionState(user, now, user.uid === ownerUid);
  return access.allAccess || tierRank[access.tier] >= tierRank[tier];
}
function rate(user, now, interval = 500) { if (now - (user.lastMutationAt || 0) < interval) fail('resource-exhausted', 'Please retry later'); user.lastMutationAt = now; }
async function operation(uid, operationId, payload, authTime, execute, authorize = () => {}) {
  const ref = db.doc(`users/${uid}`), receipt = ref.collection('operations').doc(id(operationId));
  return db.runTransaction(async tx => {
    const [snap, previous] = await Promise.all([tx.get(ref), tx.get(receipt)]);
    const user = snap.data(); active(user);
    if (authTime <= (user.sessionCutoff || 0)) fail('permission-denied', 'Sign in again');
    const now = Date.now();
    authorize(user, now);
    const fingerprint = hash(payload);
    if (previous.exists) {
      if (previous.data().fingerprint !== fingerprint) fail('already-exists', 'Operation ID already used');
      return previous.data().result;
    }
    const result = await execute(tx, user, now);
    user.updatedAt = now;
    tx.set(ref, user); tx.set(db.doc(`publicProfiles/${uid}`), projection(user));
    tx.create(receipt, { fingerprint, result, createdAt: now });
    return result;
  });
}
const actions = {
  async endOwnSessions(uid, data, token) {
    fields(data, ['operationId']);
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      user.sessionCutoff = Math.floor(now / 1000);
      return { signedOut: true };
    });
  },
  async bootstrap(uid, data, token) {
    fields(data, []);
    return db.runTransaction(async tx => {
      const ref = db.doc(`users/${uid}`), snap = await tx.get(ref);
      const now = Date.now();
      if (snap.exists) {
        const existing=snap.data();active(existing);
        if(token.gradeup_username_verified===true && token.gradeup_provider==='keycloak' && existing.identityProvider?.provider==='keycloak' && existing.identityProvider.subject===token.gradeup_sub){
          existing.username=string(token.gradeup_username,64,1);tx.set(ref,existing);
        }
        return state(existing, now);
      }
      if (reservedMigrationUids.includes(uid)) fail('failed-precondition', 'Account recovery is pending; do not create a duplicate profile');
      const user = freshUser(uid, now);
      if (token.gradeup_username_verified === true) {
        user.username = string(token.gradeup_username, 64, 1);
        user.identityProvider = { provider:token.gradeup_provider||'clerk', subject:token.gradeup_sub };
      }
      tx.create(ref, user); tx.create(db.doc(`publicProfiles/${uid}`), projection(user));
      return state(user, now);
    });
  },
  async getState(uid, data) { fields(data, []); const user = (await db.doc(`users/${uid}`).get()).data(); active(user); return state(user, Date.now()); },
  async updateProfile(uid, data, token) {
    fields(data, ['operationId', 'profile']);
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      rate(user, now); user.profile = profile(data.profile, user.wallet.ownedItems); return user;
    });
  },
  async purchase(uid, data, token) {
    fields(data, ['operationId', 'item']); string(data.item, 60, 1);
    if (!Object.hasOwn(prices, data.item)) fail('invalid-argument', 'Unknown item');
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      // Ownership is the durable idempotency key even with different operation IDs.
      rate(user, now);
      if (user.wallet.ownedItems.includes(data.item)) return { wallet: user.wallet };
      const price = prices[data.item];
      if (user.wallet.coins < price) fail('failed-precondition', 'Insufficient GradeCoins');
      user.wallet.coins -= price; user.wallet.ownedItems.push(data.item);
      user.wallet.coinPurchases[data.item] = { price, at: now };
      return { wallet: user.wallet };
    });
  },
  async claim(uid, data, token) {
    fields(data, ['operationId', 'quest']);
    if (!Object.hasOwn(quests, data.quest)) fail('invalid-argument', 'Unknown quest');
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      const quest = quests[data.quest], today = currentDay(user, now);
      const key = data.quest + (quest.daily ? `:${today.date}` : '');
      rate(user, now);
      if (Object.hasOwn(user.wallet.coinClaims, key)) return { wallet: user.wallet };
      const values = { dailyLearn: today.learned.length, dailyStreak: today.bestStreak, dailyExam: today.exams,
        learned25: user.progress.learned.length, learned100: user.progress.learned.length,
        lesson2: Number(user.progress.learned.length >= 25), exam80: user.progress.bestScore };
      if (values[data.quest] < quest.target) fail('failed-precondition', 'Quest is not complete');
      user.day = today;
      user.wallet.coins += quest.reward; user.wallet.coinClaims[key] = now;
      return { wallet: user.wallet };
    });
  },
  async startAttempt(uid, data, token) {
    fields(data, ['operationId', 'kind', 'tier'], ['operationId', 'kind']);
    if (!['learn', 'exam'].includes(data.kind)) fail('invalid-argument', 'Invalid attempt kind');
    const tier = data.tier;
    if (tier !== undefined && !paidTiers.includes(tier)) fail('invalid-argument', 'Invalid bank tier');
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      const today = currentDay(user, now);
      if (today.starts >= 30) fail('resource-exhausted', 'Daily attempt limit');
      if (tier && (today.paidStarts || 0) >= 2) fail('resource-exhausted', 'Daily paid attempt limit');
      if (user.activeAttempt && user.activeAttempt.expiresAt > now) fail('failed-precondition', 'Finish the active attempt first');
      const source = tier ? paidBank[tier] : bank();
      if (!source) fail('failed-precondition', 'Paid content has not been provisioned');
      rate(user, now);
      const pool = [...source];
      for (let i = 0; i < attemptSize; i++) {
        const j = randomInt(i, pool.length);
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const selected = pool.slice(0, attemptSize), attemptId = randomBytes(24).toString('hex');
      const attempt = { uid, kind: data.kind, status: 'open', startedAt: now, expiresAt: now + 30 * 60 * 1000,
        questions: selected.map(q => ({ id: q.id, correct: q.correct, choices: q.options.length })), ...(tier ? { tier } : {}) };
      tx.create(db.doc(`privateAttempts/${uid}/items/${attemptId}`), attempt);
      user.day = { ...today, starts: today.starts + 1 }; user.activeAttempt = { id: attemptId, expiresAt: attempt.expiresAt };
      if (tier) user.day.paidStarts = (today.paidStarts || 0) + 1;
      return { attemptId, expiresAt: attempt.expiresAt, questions: selected.map(({ id: questionId, q, options }, index) => ({
        id: tier ? `${attemptId}_${index}` : questionId, q, options
      })) };
    }, (user, now) => {
      if (tier && !hasTier(user, now, tier)) fail('permission-denied', 'Subscription required');
    });
  },
  async submitAttempt(uid, data, token) {
    fields(data, ['operationId', 'attemptId', 'answers']); id(data.attemptId);
    if (!Array.isArray(data.answers) || data.answers.length !== 10 || data.answers.some(a => !Number.isInteger(a) || a < -1 || a > 9)) fail('invalid-argument', 'Invalid answers');
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      const ref = db.doc(`privateAttempts/${uid}/items/${data.attemptId}`), snap = await tx.get(ref), attempt = snap.data();
      if (!attempt || attempt.uid !== uid) fail('permission-denied', 'Attempt not owned');
      if (attempt.status === 'submitted') {
        if (attempt.answerHash !== hash(data.answers)) fail('already-exists', 'Attempt already submitted');
        return attempt.result;
      }
      if (attempt.tier && !hasTier(user, now, attempt.tier)) fail('permission-denied', 'Subscription required');
      if (attempt.expiresAt < now) fail('deadline-exceeded', 'Attempt expired');
      if (now - attempt.startedAt < 10000) fail('failed-precondition', 'Attempt submitted too quickly');
      if (data.answers.some((a, i) => a >= attempt.questions[i].choices)) fail('invalid-argument', 'Invalid option');
      const correctIds = [], today = currentDay(user, now); let streak = 0, best = 0;
      attempt.questions.forEach((q, i) => { if (data.answers[i] === q.correct) { correctIds.push(q.id); best = Math.max(best, ++streak); } else streak = 0; });
      const score = Math.round(correctIds.length * 100 / attempt.questions.length);
      const seconds = Math.min(1800, Math.floor((now - attempt.startedAt) / 1000));
      user.progress.learned = [...new Set([...user.progress.learned, ...correctIds])];
      user.progress.bestStreak = Math.max(user.progress.bestStreak, best);
      user.progress.timeSeconds += seconds; user.progress.errors += 10 - correctIds.length;
      if (attempt.kind === 'exam') { user.progress.bestScore = Math.max(user.progress.bestScore, score); user.progress.exams++; }
      user.day = { ...today, learned: [...new Set([...today.learned, ...correctIds])], bestStreak: Math.max(today.bestStreak, best), exams: today.exams + Number(attempt.kind === 'exam') };
      user.activeAttempt = null;
      const result = { score, correct: correctIds.length, total: 10, seconds, verified: true };
      tx.update(ref, { status: 'submitted', answerHash: hash(data.answers), result, submittedAt: now });
      tx.create(db.doc(`users/${uid}/results/${data.attemptId}`), { ...result, kind: attempt.kind, at: now });
      return result;
    });
  },
  async review(uid, data, token) {
    fields(data, ['operationId', 'rating', 'text']);
    if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5) fail('invalid-argument', 'Rating must be 1..5');
    string(data.text, 2000);
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      const ref = db.doc(`reviews/${uid}`), previous = await tx.get(ref);
      if (previous.exists && now - previous.data().updatedAt < 60000) fail('resource-exhausted', 'Review limit');
      rate(user, now);
      tx.set(ref, { key: uid, rating: data.rating, text: data.text.trim(), name: user.profile.fullName, branch: user.profile.branch, date: previous.data()?.date || new Date(now).toISOString(), updatedAt: now,
        ...(privacyMode ? {moderation:'pending',publication:user.publication||{}} : {}) });
      return { saved: true };
    });
  },
  async react(uid, data, token) {
    fields(data, ['operationId', 'reviewUid', 'reaction', 'enabled']); string(data.reviewUid, 128, 1);
    if (data.reviewUid.includes('/') || !['❤️', '🔥', '👍', '😂', '😡'].includes(data.reaction) || typeof data.enabled !== 'boolean') fail('invalid-argument', 'Invalid reaction');
    return operation(uid, data.operationId, data, token.auth_time, async (tx, user, now) => {
      const reviewRef = db.doc(`reviews/${data.reviewUid}`), review = await tx.get(reviewRef);
      if (!review.exists) fail('not-found', 'Review not found');
      rate(user, now, 1000);
      const ref = reviewRef.collection('reactions').doc(`${uid}_${hash(data.reaction).slice(0, 8)}`);
      if (data.enabled) tx.set(ref, { feedbackKey: data.reviewUid, userKey: uid, reactionType: data.reaction, date: new Date(now).toISOString() }); else tx.delete(ref);
      return { saved: true };
    });
  },
  async protectedContent(uid, data) {
    fields(data, ['tier']);
    if (!Object.hasOwn(tierRank, data.tier) || data.tier === 'free') fail('invalid-argument', 'Invalid tier');
    const user = (await db.doc(`users/${uid}`).get()).data(); active(user);
    if (!hasTier(user, Date.now(), data.tier)) fail('permission-denied', 'Subscription required');
    if (!paidBank[data.tier]) fail('failed-precondition', 'Paid content has not been provisioned');
    return { tier: data.tier, available: true };
  }
};
async function admin(uid, data, token) {
  if (token.email_verified !== true || token.admin !== true || !Number.isInteger(token.auth_time) || Date.now() / 1000 - token.auth_time > 300) fail('permission-denied', 'Recent administrator authentication with verified email required');
  if ((await getAuth().getUser(uid)).customClaims?.admin !== true) fail('permission-denied', 'Administrator role was revoked');
  const operator = (await db.doc(`users/${uid}`).get()).data(); active(operator);
  if (data?.command === 'list') {
    fields(data, searchUsers ? ['command', 'after', 'search'] : ['command', 'after'], ['command']);
    if (data.after !== undefined && (string(data.after, 128, 1).includes('/') || data.after === '.' || data.after === '..')) fail('invalid-argument', 'Invalid cursor');
    const users = data.search === undefined ? await listUsers(data.after) : await searchUsers(string(data.search, 100, 1), data.after);
    return { users: users.map(user => ({ ...summary(user, Date.now()), managed: !adminUids.includes(user.uid) })),
      next: users.length === 50 ? users.at(-1).uid : null };
  }
  if (data?.command === 'audit') {
    fields(data, ['command', 'before'], ['command']);
    if (data.before !== undefined) {
      fields(data.before, ['at', 'id']);
      if (!Number.isSafeInteger(data.before.at) || data.before.at < 0 || !/^[-a-zA-Z0-9_]{1,229}$/.test(data.before.id)) {
        fail('invalid-argument', 'Invalid audit cursor');
      }
    }
    const rows = await listAudit(data.before);
    const entries = rows.map(({ id, at, actor, targets, command, reason }) => ({ id, at, actor, targets, command, reason }));
    const last = entries.at(-1);
    return { entries, next: entries.length === 25 ? { at: last.at, id: last.id } : null };
  }
  const baseFields = ['operationId', 'command', 'reason'];
  const subscription = data?.command === 'subscription';
  const renaming = data?.command === 'rename';
  const targetField = subscription ? 'targetUids' : 'targetUid';
  fields(data, [...baseFields, targetField, ...(subscription ? ['change', 'tier', 'months'] : renaming ? ['fullName'] : [])], [...baseFields, targetField]);
  id(data.operationId); string(data.reason, 500, 10);
  if (!['inspect', 'suspend', 'restore', 'rename', 'endSessions', 'subscription'].includes(data.command)) fail('invalid-argument', 'Unsupported administration command');
  if (subscription) validateGift(data);
  const fullName = renaming ? string(data.fullName, 100, 3) : null;
  const targets = subscription ? data.targetUids : [data.targetUid];
  if (!Array.isArray(targets) || !targets.length || targets.length > 25 || new Set(targets).size !== targets.length
      || targets.some(target => typeof target !== 'string' || !/^[-a-zA-Z0-9_]{1,128}$/.test(target) ||
        target === uid || target === ownerUid || adminUids.includes(target)))
    fail('invalid-argument', 'Invalid targets');
  const refs = targets.map(target => db.doc(`users/${target}`));
  const receipt = db.doc(`adminAudit/${uid}_${data.operationId}`);
  return db.runTransaction(async tx => {
    const [old, actor, ...snapshots] = await Promise.all([tx.get(receipt), tx.get(db.doc(`users/${uid}`)), ...refs.map(ref => tx.get(ref))]);
    active(actor.data());
    if (token.auth_time <= (actor.data().sessionCutoff || 0)) fail('permission-denied', 'Sign in again');
    if (old.exists) { if (old.data().fingerprint !== hash(data)) fail('already-exists', 'Operation ID used'); return old.data().result; }
    if (snapshots.some(snap => !snap.exists)) fail('not-found', 'Account not found');
    const now = Date.now();
    const users = snapshots.map(snap => snap.data());
    const before = subscription ? users.map(user => subscriptionState(user, now, false).sources.gift) : null;
    users.forEach((user, index) => {
      if (data.command === 'suspend') user.status = 'suspended';
      if (data.command === 'restore') user.status = 'active';
      if (data.command === 'suspend' || data.command === 'endSessions') user.sessionCutoff = Math.floor(now / 1000);
      if (renaming) user.profile.fullName = fullName;
      if (subscription) changeGift(user, data, now);
      if (data.command !== 'inspect') {
        user.updatedAt = now;
        tx.set(refs[index], user);
        const publicRef = db.doc(`publicProfiles/${user.uid}`);
        if (user.status === 'active') tx.set(publicRef, projection(user)); else tx.delete(publicRef);
      }
    });
    const rows = users.map(user => summary(user, now));
    const result = subscription ? rows : data.command === 'inspect' ? { ...rows[0], details: studentDetails(users[0]) } : rows[0];
    const change = subscription ? { change: data.change, tier: data.tier || null, months: data.months ?? null, before } : null;
    tx.create(receipt, { actor: uid, targets, command: data.command, change, reason: data.reason, fingerprint: hash(data), at: now, result });
    return result;
  });
}

return async request => {
  if (request.app?.alreadyConsumed) fail('permission-denied', 'App Check token already consumed');
  const token = await identity(request);
  fields(request.data, ['action', 'payload']);
  const { action, payload } = request.data;
  if (action === 'admin') return admin(token.uid, payload, token);
  if (action === 'adminAccess') {
    fields(payload, []);
    const current = token.email_verified === true && token.admin === true && (await getAuth().getUser(token.uid)).customClaims?.admin === true;
    return { enabled: current, recent: current && Date.now() / 1000 - token.auth_time <= 300 };
  }
  if (!Object.hasOwn(actions, action)) fail('invalid-argument', 'Unknown action');
  return actions[action](token.uid, payload, token);
};
};
