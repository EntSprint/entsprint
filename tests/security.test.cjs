const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, generateKeyPairSync, sign } = require('node:crypto');
const { defaults, prices } = require('../functions/catalog.cjs');
const { rehearsal } = require('../scripts/migration-apply-demo.cjs');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, getDocs, collection, query, limit, setDoc, updateDoc } = require('firebase/firestore');
const backendRequire = require('node:module').createRequire(path.join(__dirname,'../functions/package.json'));
const { initializeApp } = backendRequire('firebase-admin/app');
const { getAuth } = backendRequire('firebase-admin/auth');
const { getFirestore } = backendRequire('firebase-admin/firestore');
const projectId = 'demo-gradeup-security';
assert.equal(process.env.GCLOUD_PROJECT || projectId, projectId);
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):18080$/);
assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):9099$/);
initializeApp({projectId}); const db = getFirestore(), auth = getAuth(); let env;
let serial = 0;
const operationId = () => `operation_${++serial}_${Date.now()}`;
async function api(token, action, payload = {}) {
  const response = await fetch(`http://127.0.0.1:5001/${projectId}/europe-west1/gradeupApi`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data: { action, payload } })
  });
  const data = await response.json();
  if (data.error) throw Object.assign(new Error(data.error.message), {code:data.error.status});
  return data.result;
}
async function account(name, verified = true, claims = {}) {
  const email = `${name}@gradeup.test`, password = 'Synthetic-test-password-123!';
  const user = await auth.createUser({email,password,emailVerified:verified});
  if (Object.keys(claims).length) await auth.setCustomUserClaims(user.uid,claims);
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  const {idToken} = await response.json(); assert.ok(idToken);
  return {uid:user.uid,token:idToken,email,password};
}
async function resetRate(user) { await db.doc(`users/${user.uid}`).update({lastMutationAt:0}); }
async function denied(promise, code) { await assert.rejects(promise, error => !code || error.code === code); }
const results=[];
test('GradeUp isolated Auth, Rules and callable security', async t => {
  env = await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:18080,rules:fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8')}});
  await env.clearFirestore();
  const alice = await account('alice'), bob = await account('bob'), unverified = await account('unverified',false), admin = await account('admin',true,{admin:true});
  await api(alice.token,'bootstrap'); await api(bob.token,'bootstrap'); await api(admin.token,'bootstrap');
  const own = env.authenticatedContext(alice.uid,{email_verified:true,auth_time:1}).firestore();
  const other = env.authenticatedContext(bob.uid,{email_verified:true,auth_time:1}).firestore();
  const guest = env.unauthenticatedContext().firestore();
  async function check(name,run) { await t.test(name,async()=>{await run();results.push(name);}); }
  await check('Auth: guest and forged token cannot bootstrap', async()=>{await denied(api(null,'bootstrap'),'UNAUTHENTICATED');await denied(api('forged-localStorage-session','bootstrap'),'UNAUTHENTICATED');});
  await check('Auth: unverified email is denied',()=>denied(api(unverified.token,'bootstrap'),'PERMISSION_DENIED'));
  await check('Auth: verified existing login returns same UID and state',async()=>{const state=await api(alice.token,'bootstrap');assert.equal(state.uid,alice.uid);assert.equal(state.wallet.coins,50);});
  await check('Rules: owner get permitted, guest and other UID denied',async()=>{await assertSucceeds(getDoc(doc(own,'users',alice.uid)));await assertFails(getDoc(doc(other,'users',alice.uid)));await assertFails(getDoc(doc(guest,'users',alice.uid)));});
  await check('Rules: account listing and legacy aggregate denied',async()=>{await assertFails(getDocs(collection(own,'users')));await assertFails(getDoc(doc(guest,'entsprint','accounts_v2')));await assertFails(setDoc(doc(own,'entsprint','accounts_v2'),{accounts:'[]'}));});
  await check('Rules: self promotion, balance, grants, inventory and entitlements denied',async()=>{for(const update of [{admin:true},{'wallet.coins':999999},{avatarGrants:['owl']},{'wallet.ownedItems':['owl']},{entitlements:{tier:'ultra',expiresAt:9999999999999}}])await assertFails(updateDoc(doc(own,'users',alice.uid),update));});
  await check('Rules: progress, results, receipts and admin logs cannot be forged',async()=>{for(const target of [`users/${alice.uid}/results/forged`,`users/${alice.uid}/operations/forged`,'publicProfiles/forged','adminAudit/forged','reviews/forged',`privateAttempts/${alice.uid}/items/forged`])await assertFails(setDoc(doc(own,target),{score:100,coins:99999}));});
  await check('Rules: public reads require bounded lists and expose no credentials',async()=>{await assertSucceeds(getDocs(query(collection(guest,'publicProfiles'),limit(100))));await assertFails(getDocs(collection(guest,'publicProfiles')));await assertFails(getDocs(query(collection(guest,'publicProfiles'),limit(101))));const value=(await getDoc(doc(guest,'publicProfiles',alice.uid))).data();for(const key of ['hash','salt','email','wallet','entitlements'])assert.ok(!Object.hasOwn(value,key));});
  await check('Rules: internal state and arena cannot be accessed directly',async()=>{
    for (const path of ['arenaQueue/newton','arenaSeats/'+alice.uid,'arenaRooms/'+alice.uid,'users/'+alice.uid+'/operations/example']) {
      await assertFails(getDoc(doc(own,path)));
      await assertFails(setDoc(doc(own,path),{score:100}));
    }
    await denied(api(alice.token,'arena',{command:'join'}),'PERMISSION_DENIED');
  });
  await check('Profile: allowlist fields and safe social links',async()=>{
    const state=await api(alice.token,'getState'); const profile={...state.profile,fullName:'Тестовый ученик',bio:'<img src=x onerror=alert(1)>',instagram:'@gradeup',tiktok:'https://www.tiktok.com/@gradeup'};
    const result=await api(alice.token,'updateProfile',{operationId:operationId(),profile});assert.equal(result.profile.instagram,'https://instagram.com/gradeup');
    await resetRate(alice); await denied(api(alice.token,'updateProfile',{operationId:operationId(),profile:{...profile,role:'admin'}}),'INVALID_ARGUMENT');
    for(const url of ['javascript:alert(1)','https://instagram.com.evil.test/a','http://instagram.com/a','https://instagram.com@evil.test/a','https://instagram.com/a?redirect=evil']){await resetRate(alice);await denied(api(alice.token,'updateProfile',{operationId:operationId(),profile:{...profile,instagram:url}}),'INVALID_ARGUMENT');}
    await resetRate(alice);await denied(api(alice.token,'updateProfile',{operationId:operationId(),profile:{...profile,avatarConfig:{...profile.avatarConfig,animal:'owl'}}}),'PERMISSION_DENIED');
    await resetRate(alice);await denied(api(alice.token,'updateProfile',{operationId:operationId(),profile:{...profile,fullName:'   '}}),'INVALID_ARGUMENT');
  });
  await check('Purchase: client price, target UID and arbitrary items rejected',async()=>{await denied(api(alice.token,'purchase',{operationId:operationId(),item:'owl',price:0}),'INVALID_ARGUMENT');await denied(api(alice.token,'purchase',{operationId:operationId(),item:'wolf',uid:bob.uid}),'INVALID_ARGUMENT');await denied(api(alice.token,'purchase',{operationId:operationId(),item:'__proto__'}),'INVALID_ARGUMENT');});
  await check('Purchase: insufficient funds leave wallet and inventory unchanged',async()=>{await resetRate(alice);await denied(api(alice.token,'purchase',{operationId:operationId(),item:'owl'}),'FAILED_PRECONDITION');assert.equal((await api(alice.token,'getState')).wallet.coins,50);});
  await check('Purchase: concurrent retries charge once and grant once',async()=>{await resetRate(alice);const op=operationId();const requests=Array.from({length:5},()=>api(alice.token,'purchase',{operationId:op,item:'shorts_charcoal'}));await Promise.all(requests);const state=await api(alice.token,'getState');assert.equal(state.wallet.coins,10);assert.equal(state.wallet.ownedItems.filter(i=>i==='shorts_charcoal').length,1);assert.equal(state.wallet.coinPurchases.shorts_charcoal.price,40);await resetRate(alice);await api(alice.token,'purchase',{operationId:operationId(),item:'shorts_charcoal'});assert.equal((await api(alice.token,'getState')).wallet.coins,10);await denied(api(alice.token,'purchase',{operationId:op,item:'wolf'}),'ALREADY_EXISTS');});
  await check('Inventory: acquired customization survives refresh and login',async()=>{await resetRate(alice);const state=await api(alice.token,'getState');state.profile.avatarConfig.pants='shorts_charcoal';await api(alice.token,'updateProfile',{operationId:operationId(),profile:state.profile});assert.equal((await api(alice.token,'getState')).profile.avatarConfig.pants,'shorts_charcoal');});
  await check('Purchase: concurrent different items cannot overspend',async()=>{const buyer=await account('concurrent-buyer');await api(buyer.token,'bootstrap');const outcomes=await Promise.allSettled(['shorts_charcoal','canvas_blue'].map(item=>api(buyer.token,'purchase',{operationId:operationId(),item})));assert.equal(outcomes.filter(result=>result.status==='fulfilled').length,1);const state=await api(buyer.token,'getState');assert.ok(state.wallet.coins>=0);assert.equal(state.wallet.ownedItems.filter(item=>['shorts_charcoal','canvas_blue'].includes(item)).length,1);});
  await check('Quests: fake completion, future day and double rewards denied',async()=>{await resetRate(bob);await denied(api(bob.token,'claim',{operationId:operationId(),quest:'dailyLearn'}),'FAILED_PRECONDITION');await denied(api(bob.token,'claim',{operationId:operationId(),quest:'dailyLearn',day:'2099-01-01'}),'INVALID_ARGUMENT');});
  let attempt;
  await check('Attempts: nonce, expiry, random selection and no answer disclosure',async()=>{await resetRate(bob);attempt=await api(bob.token,'startAttempt',{operationId:operationId(),kind:'exam'});assert.equal(attempt.questions.length,10);assert.equal(new Set(attempt.questions.map(q=>q.id)).size,10);assert.ok(attempt.expiresAt>Date.now());assert.ok(attempt.questions.every(q=>!Object.hasOwn(q,'correct')&&!Object.hasOwn(q,'answer')));await assertFails(getDoc(doc(other,`privateAttempts/${bob.uid}/items/${attempt.attemptId}`)));await resetRate(bob);await denied(api(bob.token,'startAttempt',{operationId:operationId(),kind:'exam'}),'FAILED_PRECONDITION');});
  await check('Attempts: foreign UID, fake score, malformed answers rejected',async()=>{await denied(api(alice.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers:Array(10).fill(0)}),'PERMISSION_DENIED');await denied(api(bob.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers:Array(10).fill(0),score:100}),'INVALID_ARGUMENT');await denied(api(bob.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers:[0]}),'INVALID_ARGUMENT');});
  await check('Attempts: premature and expired submissions rejected',async()=>{await denied(api(bob.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers:Array(10).fill(0)}),'FAILED_PRECONDITION');await db.doc(`privateAttempts/${bob.uid}/items/${attempt.attemptId}`).update({startedAt:Date.now()-20000,expiresAt:Date.now()-1});await denied(api(bob.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers:Array(10).fill(0)}),'DEADLINE_EXCEEDED');await db.doc(`privateAttempts/${bob.uid}/items/${attempt.attemptId}`).update({expiresAt:Date.now()+60000});});
  await check('Attempts: server scoring, replay, progress and public aggregates',async()=>{const answers=attempt.questions.map(q=>Number(q.id.split('_')[1])%4);const op=operationId();const result=await api(bob.token,'submitAttempt',{operationId:op,attemptId:attempt.attemptId,answers});assert.equal(result.score,100);await api(bob.token,'submitAttempt',{operationId:op,attemptId:attempt.attemptId,answers});await api(bob.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers});await denied(api(bob.token,'submitAttempt',{operationId:operationId(),attemptId:attempt.attemptId,answers:Array(10).fill(-1)}),'ALREADY_EXISTS');const state=await api(bob.token,'getState');assert.equal(state.progress.exams,1);assert.equal(state.progress.learned.length,10);assert.equal((await db.doc(`publicProfiles/${bob.uid}`).get()).data().learned,10);});
  await check('Quests: concurrent claim pays once using server evidence and day',async()=>{await resetRate(bob);const op=operationId();await Promise.all(Array.from({length:4},()=>api(bob.token,'claim',{operationId:op,quest:'dailyLearn'})));assert.equal((await api(bob.token,'getState')).wallet.coins,70);await resetRate(bob);await api(bob.token,'claim',{operationId:operationId(),quest:'dailyLearn'});assert.equal((await api(bob.token,'getState')).wallet.coins,70);await resetRate(bob);await api(bob.token,'claim',{operationId:operationId(),quest:'dailyExam'});assert.equal((await api(bob.token,'getState')).wallet.coins,100);});
  await check('Reviews: rating and size enforced with UID ownership',async()=>{await resetRate(bob);for(const rating of [-1,0,6,1e9,1.5,'5'])await denied(api(bob.token,'review',{operationId:operationId(),rating,text:'test'}),'INVALID_ARGUMENT');await denied(api(bob.token,'review',{operationId:operationId(),rating:5,text:'x'.repeat(2001)}),'INVALID_ARGUMENT');await api(bob.token,'review',{operationId:operationId(),rating:5,text:'<svg onload=alert(1)>Тест'});assert.ok((await db.doc(`reviews/${bob.uid}`).get()).exists);await denied(api(bob.token,'review',{operationId:operationId(),rating:5,text:'changed'}),'RESOURCE_EXHAUSTED');await denied(api(alice.token,'review',{operationId:operationId(),rating:5,text:'test',uid:bob.uid}),'INVALID_ARGUMENT');});
  await check('Reactions: UID, allowlist, idempotency and rate limit',async()=>{await resetRate(alice);const op=operationId();await api(alice.token,'react',{operationId:op,reviewUid:bob.uid,reaction:'👍',enabled:true});await api(alice.token,'react',{operationId:op,reviewUid:bob.uid,reaction:'👍',enabled:true});assert.equal((await db.collection(`reviews/${bob.uid}/reactions`).get()).size,1);await denied(api(alice.token,'react',{operationId:operationId(),reviewUid:bob.uid,reaction:'🔥',enabled:true}),'RESOURCE_EXHAUSTED');await denied(api(alice.token,'react',{operationId:operationId(),reviewUid:bob.uid,reaction:'other',enabled:true}),'INVALID_ARGUMENT');});
  await check('Admin: ordinary UID, stale role in user data, client role rejected',async()=>{await db.doc(`users/${alice.uid}`).update({admin:true});await denied(api(alice.token,'admin',{operationId:operationId(),command:'inspect',targetUid:bob.uid,reason:'Synthetic authorization test'}),'PERMISSION_DENIED');await assertFails(updateDoc(doc(own,'users',alice.uid),{role:'admin'}));});
  await check('Admin: trusted custom claim, audit, idempotency and no deletion',async()=>{const op=operationId(),payload={operationId:op,command:'suspend',targetUid:alice.uid,reason:'Synthetic suspension test'};await api(admin.token,'admin',payload);await api(admin.token,'admin',payload);assert.ok((await db.doc(`adminAudit/${admin.uid}_${op}`).get()).exists);await denied(api(alice.token,'purchase',{operationId:operationId(),item:'canvas_blue'}),'PERMISSION_DENIED');await assertFails(getDoc(doc(own,'users',alice.uid)));assert.ok((await db.doc(`users/${alice.uid}`).get()).exists);await denied(api(admin.token,'admin',{operationId:operationId(),command:'delete',targetUid:alice.uid,reason:'Deletion must be unsupported'}),'INVALID_ARGUMENT');await api(admin.token,'admin',{operationId:operationId(),command:'restore',targetUid:alice.uid,reason:'Restore synthetic test account'});});
  await check('Admin: only recent verified admin can list students and change names', async () => {
    await denied(api(bob.token, 'admin', { command: 'list' }), 'PERMISSION_DENIED');
    const { users } = await api(admin.token, 'admin', { command: 'list' });
    assert.ok(users.some(user => user.uid === bob.uid && !Object.hasOwn(user, 'wallet') && !Object.hasOwn(user, 'email')));
    const result = await api(admin.token, 'admin', { operationId: operationId(), command: 'rename', targetUid: bob.uid,
      fullName: 'Проверка имени', reason: 'Synthetic name correction' });
    assert.equal(result.fullName, 'Проверка имени');
  });
  await check('Admin: profile details and journal use authorized, minimal views', async () => {
    await denied(api(bob.token, 'admin', { command:'audit' }), 'PERMISSION_DENIED');
    const operation = operationId();
    const inspected = await api(admin.token, 'admin', { command:'inspect', operationId:operation, targetUid:bob.uid,
      reason:'Synthetic profile inspection' });
    assert.deepEqual(Object.keys(inspected.details).sort(), ['bestScore','coins','exams','items','learned']);
    assert.ok(!Object.hasOwn(inspected,'email') && !Object.hasOwn(inspected,'wallet'));
    const { entries } = await api(admin.token, 'admin', { command:'audit' });
    assert.ok(entries.some(entry => entry.id === `${admin.uid}_${operation}` && entry.command === 'inspect'));
    assert.ok(entries.every(entry => !Object.hasOwn(entry,'fingerprint') && !Object.hasOwn(entry,'result')));
  });
  await check('Entitlements: bulk grants, server durations, atomicity, retries and revocation', async () => {
    const student = await account('subscription-student');
    await api(student.token, 'bootstrap');
    await db.doc(`users/${bob.uid}`).update({ 'subscriptions.paid': { tier: 'pro', issuedAt: Date.now(), expiresAt: null } });
    const input = { command: 'subscription', reason: 'Synthetic subscription validation',
      targetUids: [bob.uid, student.uid], tier: 'ultra', months: 1, change: 'grant', operationId: operationId() };
    await denied(api(bob.token, 'admin', input), 'PERMISSION_DENIED');
    await denied(api(admin.token, 'admin', { ...input, targetUids: [bob.uid, 'missing-user'] }), 'NOT_FOUND');
    assert.equal((await api(bob.token, 'getState')).access.tier, 'pro');
    const granted = await api(admin.token, 'admin', input);
    assert.deepEqual(await api(admin.token, 'admin', input), granted);
    await denied(api(admin.token, 'admin', { ...input, months: 3 }), 'ALREADY_EXISTS');
    assert.equal(granted.length, 2);
    assert.equal(granted[0].access.tier, 'ultra');
    await denied(api(bob.token, 'protectedContent', { tier: 'pro' }), 'FAILED_PRECONDITION');
    for (const months of [3, 6, null]) {
      const [row] = await api(admin.token, 'admin', { ...input, change: 'extend', targetUids: [bob.uid], months, operationId: operationId() });
      if (months === null) assert.equal(row.access.sources.gift.expiresAt, null);
      else assert.ok(row.access.sources.gift.expiresAt > granted[0].access.sources.gift.expiresAt);
    }
    const audit = (await db.doc(`adminAudit/${admin.uid}_${input.operationId}`).get()).data();
    assert.deepEqual(audit.targets, input.targetUids);
    assert.equal(audit.change.months, 1);
    await db.doc(`users/${student.uid}`).update({ 'subscriptions.gift.expiresAt': Date.now() - 1 });
    await denied(api(student.token, 'protectedContent', { tier: 'pro' }), 'PERMISSION_DENIED');
    const [revoked] = await api(admin.token, 'admin', { command: 'subscription', targetUids: [bob.uid],
      operationId: operationId(), change: 'revoke', reason: 'Revoke synthetic gift' });
    assert.equal(revoked.access.tier, 'pro');
    assert.equal(revoked.access.sources.gift, null);
    await denied(api(bob.token, 'protectedContent', { tier: 'ultra' }), 'PERMISSION_DENIED');
    await api(admin.token, 'admin', { command: 'endSessions', targetUid: student.uid,
      operationId: operationId(), reason: 'End synthetic sessions' });
    await denied(api(student.token, 'getState'), 'PERMISSION_DENIED');
  });
  await check('Auth: disabled users cannot use previously issued tokens',async()=>{await auth.updateUser(alice.uid,{disabled:true});await denied(api(alice.token,'getState'),'UNAUTHENTICATED');});
  await check('Admin: revoked current custom claim rejects an older admin token',async()=>{await auth.setCustomUserClaims(admin.uid,{admin:false});await denied(api(admin.token,'admin',{operationId:operationId(),command:'inspect',targetUid:bob.uid,reason:'Verify current claim revocation'}),'PERMISSION_DENIED');});
  await check('Migration: new UID never inherits a legacy account by name',async()=>{await db.doc('entsprint/accounts_v2').set({accounts:JSON.stringify([{fullName:'Ученик',coins:99999,avatarGrants:['owl'],learned:['old']}])});const newcomer=await account('newcomer');const state=await api(newcomer.token,'bootstrap');assert.equal(state.wallet.coins,50);assert.ok(!state.wallet.ownedItems.includes('owl'));assert.deepEqual(state.progress.learned,[]);assert.ok((await db.doc('entsprint/accounts_v2').get()).exists);});
  await check('Migration: verified binding, idempotent apply and rollback', async () => {
    const recovered = await account('recovered');
    const wallet = { coins: 123, ownedItems: [...Object.keys(prices).filter(key => prices[key] === 0), 'wolf'], coinClaims: {}, coinPurchases: {} };
    const source = { fullName: 'Тестовый старый профиль', branch: 'Тестовый филиал', ...wallet,
      avatarConfig: { ...defaults, animal: 'wolf' }, learned: ['old-item'], examResults: [{ score: 80 }],
      salt: 'synthetic', hash: 'synthetic' };
    const snapshot = Buffer.from(JSON.stringify([source]));
    const sha = value => createHash('sha256').update(value).digest('hex');
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    function review(email) {
      const review = { source: 'owner-admin-export', snapshotSha256: sha(snapshot),
        mappings: [{ index: 0, uid: recovered.uid, verifiedEmail: email, recordSha256: sha(JSON.stringify(source)),
          method: 'independent-owner-verification', evidenceId: 'SYNTHETIC-TEST', approved: true, reconciledWallet: wallet }] };
      return { review, signature: sign(null, Buffer.from(JSON.stringify(review)), privateKey).toString('base64') };
    }
    const original = (await db.doc('entsprint/accounts_v2').get()).data();
    const input = { snapshot, signedReview: review(recovered.email), publicKey, uid: recovered.uid, mode: 'apply' };
    await assert.rejects(rehearsal({ ...input, uid: alice.uid }), /absent/);
    await assert.rejects(rehearsal({ ...input, signedReview: review(bob.email) }), /mismatch/);
    assert.deepEqual(await rehearsal(input), { status: 'applied' });
    assert.deepEqual(await rehearsal(input), { status: 'applied' });
    const state = await api(recovered.token, 'bootstrap');
    assert.deepEqual(state.wallet, wallet);
    assert.deepEqual(state.legacyTraining.learned, source.learned);
    assert.deepEqual(state.progress.learned, []);
    assert.equal(state.profile.avatarConfig.animal, 'wolf');
    assert.ok(!Object.hasOwn(state, 'hash'));
    assert.deepEqual(await rehearsal({ ...input, mode: 'rollback' }), { status: 'rolledBack' });
    assert.deepEqual(await rehearsal({ ...input, mode: 'rollback' }), { status: 'rolledBack' });
    assert.equal((await db.doc(`users/${recovered.uid}`).get()).exists, false);
    assert.deepEqual((await db.doc('entsprint/accounts_v2').get()).data(), original);
  });
  await check('Browser: UID login, purchases, customization, scoring, rewards, XSS and preservation',async()=>{await require('../scripts/review-security.cjs')();});
});
after(async()=>{if(env)await env.cleanup();fs.writeFileSync(path.join(__dirname,'../docs/security-test-results.json'),JSON.stringify({environment:projectId,date:new Date().toISOString(),passed:results.length,checks:results},null,2)+'\n');});
