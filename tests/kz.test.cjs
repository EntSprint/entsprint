const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const {documentStore}=require('../server-kz/store.cjs');
const createService=require('../functions/service.cjs');
const {dataAction,version}=require('../server-kz/subject-data.cjs');
const {publicRanking,publicReview}=require('../server-kz/publication.cjs');
const {exportDatabase,restoreDatabase,digest}=require('../server-kz/backup.cjs');
const {prepareReview,importReview,sha}=require('../scripts/historical-publication.cjs');
const {open}=require('../scripts/migrate-worker-account.cjs');
const {freshUser}=require('../functions/domain.cjs');
const {addCalendarMonths}=require('../functions/entitlements.cjs');
async function database(){const {pg,pool}=await require('../server-kz/test-database.cjs').createTestDatabase();return{pg,pool,db:documentStore(pool)};}
test('PostgreSQL engine: preserved economy, isolation, role checks, subscriptions and session revocation',async()=>{
 const {pg,pool,db}=await database();
 try{
  let actor={uid:'synthetic-owner',auth_time:Math.floor(Date.now()/1000)-10,email_verified:true,admin:true};
  const token='synthetic-token';const auth={verifyIdToken:async()=>actor,getUser:async()=>({customClaims:{admin:actor.admin===true}})};
  const service=createService({db,auth,listUsers:db.listUsers,listAudit:db.listAudit,ownerUid:'synthetic-owner',privacyMode:true,readBank:()=>[]});
  const api=(action,payload={})=>service({auth:{uid:actor.uid},rawRequest:{headers:{authorization:'Bearer '+token}},data:{action,payload}});
  assert.equal((await api('bootstrap')).access.allAccess,true);
  actor={...actor,uid:'synthetic-student',admin:false};await api('bootstrap');
  await assert.rejects(api('admin',{command:'list'}),e=>e.code==='permission-denied');
  await assert.rejects(api('updateProfile',{operationId:'forged_profile',profile:{uid:'synthetic-owner'}}));
  await api('review',{operationId:'review_valid_01',rating:5,text:'Synthetic review'});
  const review=(await db.doc('reviews/'+actor.uid).get()).data();assert.equal(review.moderation,'pending');assert.equal(publicReview(review),null);
  await dataAction(db,actor,'consent',{operationId:'consent_valid_01',purpose:'personal-data',version,accepted:true});
  await assert.rejects(dataAction(db,actor,'consent',{operationId:'consent_valid_02',purpose:'terms',version,accepted:false}));
  assert.equal((await dataAction(db,actor,'exportData',{})).user.wallet.coins,50);
  actor={...actor,uid:'synthetic-owner',admin:true};
  await api('admin',{operationId:'gift_valid_001',command:'subscription',reason:'Synthetic test gift',targetUids:['synthetic-student'],change:'grant',tier:'ultra',months:1});
  assert.equal((await db.doc('users/synthetic-student').get()).data().subscriptions.gift.tier,'ultra');
  assert.equal((await db.listAudit()).length,1);
  const before=await api('getState');await api('endOwnSessions',{operationId:'end_sessions_001'});
  await assert.rejects(api('getState'),e=>e.code==='permission-denied');
  const after=(await db.doc('users/synthetic-owner').get()).data();assert.deepEqual(after.wallet,before.wallet);assert.deepEqual(after.progress,before.progress);
 }finally{await pg.close();}
});
test('PostgreSQL admin traverses student and audit pages and grants multiple gift terms without changing paid access', async () => {
 const {pg,db} = await database();
 try {
  const now = Date.now(), uid = 'synthetic-owner', token = 'synthetic-admin-test';
  const students = Array.from({length: 51}, (_, i) => 'synthetic-student-' + String(i).padStart(2, '0'));
  const targets = students.slice(-2);
  const operator = { uid, auth_time: Math.floor(now / 1000), email_verified: true, admin: true };
  await db.runTransaction(async tx => {
   tx.create(db.doc('users/' + uid), freshUser(uid, now));
   for (const student of students) {
    const record = freshUser(student, now);
    if (student === targets[1]) record.profile.fullName = 'Синтетический Қатысушы';
    if (targets.includes(student)) record.subscriptions = { paid: {tier: 'pro', expiresAt: null} };
    tx.create(db.doc('users/' + student), record);
   }
   for (let i = 0; i < 25; i++) {
    tx.create(db.doc('adminAudit/synthetic-test-' + String(i).padStart(2, '0')), {
     at: now - 1000, actor: uid, command: 'inspect', targets, reason: 'Synthetic inspection'
    });
   }
  });
  const auth = { verifyIdToken: async () => operator, getUser: async () => ({ customClaims: {admin: true} }) };
  const service = createService({db,auth,listUsers:db.listUsers,searchUsers:db.searchUsers,listAudit:db.listAudit,ownerUid:uid,privacyMode:true,readBank:()=>[]});
  const admin = payload => service({ auth: {uid}, rawRequest: {headers: {authorization: 'Bearer ' + token}}, data: {action: 'admin', payload} });
  const first = await admin({command: 'list'});
  assert.equal(first.users.length, 50);
  const last = await admin({command: 'list', after: first.next});
  assert.equal(last.next, null);
  assert.deepEqual([...first.users, ...last.users].map(user => user.uid), [uid, ...students]);
  const search = await admin({command: 'list', search: 'қатысушы'});
  assert.deepEqual(search.users.map(user => user.uid), [targets[1]]);

  const grant = (operationId, change, tier, months) => admin({
   command: 'subscription', operationId, reason: 'Synthetic subscription check', targetUids: targets, change,
   ...(change === 'revoke' ? {} : {tier, months})
  });
  const [initial] = await grant('gift_term_initial', 'grant', 'pro', 1);
  const gift = initial.access.sources.gift;
  assert.equal(gift.expiresAt, addCalendarMonths(gift.issuedAt, 1));
  const [extended] = await grant('gift_term_extend', 'extend', 'pro', 3);
  assert.equal(extended.access.sources.gift.expiresAt, addCalendarMonths(gift.expiresAt, 3));
  const [upgraded] = await grant('gift_term_upgrade', 'grant', 'ultra', 6);
  assert.equal(upgraded.access.tier, 'ultra');
  assert.equal(upgraded.access.sources.gift.expiresAt, addCalendarMonths(upgraded.access.sources.gift.issuedAt, 6));
  const permanent = await grant('gift_term_permanent', 'grant', 'ultra', null);
  assert.ok(permanent.every(student => student.access.sources.gift.expiresAt === null));
  const revoked = await grant('gift_term_revoke', 'revoke');
  assert.ok(revoked.every(student => student.access.sources.gift === null && student.access.tier === 'pro'));
  for (const student of targets) {
   const {wallet,progress} = (await db.doc('users/' + student).get()).data();
   assert.deepEqual(wallet, freshUser(student, now).wallet);
   assert.deepEqual(progress, freshUser(student, now).progress);
  }
  const latest = await admin({command: 'audit'});
  const older = await admin({command: 'audit', before: latest.next});
  assert.equal(older.next, null);
  assert.equal(new Set([...latest.entries,...older.entries].map(entry => entry.id)).size, 30);
 } finally { await pg.close(); }
});
test('PostgreSQL encrypted snapshot restores to an empty database and refuses overwrites or tampering',async()=>{
 const a=await database(),b=await database(),key=require('node:crypto').randomBytes(32);
 try{await a.db.runTransaction(async tx=>tx.create(a.db.doc('users/synthetic'),{uid:'synthetic',wallet:{coins:50}}));
  await a.pool.query('INSERT INTO gradeup_identities VALUES ($1,$2,$3,$4,$5)',['local','synthetic','synthetic','student','test']);
  const encrypted=await exportDatabase(a.pool,key),archive=open(encrypted,key);
  assert.equal(archive.sha256,digest(archive.snapshot));
  assert.equal((await restoreDatabase(b.pool,encrypted,key,archive.sha256)).intact,true);
  await assert.rejects(restoreDatabase(b.pool,encrypted,key,archive.sha256),/empty/);
  await assert.rejects(restoreDatabase(b.pool,encrypted,key,'wrong'),/Approved/);
  await assert.rejects(restoreDatabase(b.pool,encrypted,require('node:crypto').randomBytes(32),archive.sha256));
 }finally{await a.pg.close();await b.pg.close();}
});
test('Historical review keeps exact text, rating and date, imports once and stays private',async()=>{
 const {pg,db}=await database();try{
 const record={text:'  Synthetic original text  ',rating:4,date:'2026-11-20T10:00:00Z',name:'Not for publication',branch:'Private'};
 const prepared=prepareReview({sourcePath:'feedback_v2/synthetic',record,sourceSha256:sha(record),evidenceId:'read-only-test'});
 assert.equal(prepared.value.text,record.text);assert.equal(prepared.value.date,record.date);assert.equal(prepared.value.rating,record.rating);
 assert.equal(JSON.stringify(prepared).includes('Not for publication'),false);
 assert.equal((await importReview(db,prepared)).status,'prepared');assert.equal((await importReview(db,prepared)).status,'already-present');
 assert.equal(publicReview(prepared.value),null);assert.equal(publicRanking({uid:'synthetic',fullName:'Private'}),null);
 const publicRow=publicRanking({uid:'synthetic',fullName:'Private',branch:'Private',publication:{leaderboard:true,alias:'Участник 01'}});assert.equal(publicRow.fullName,'Участник 01');assert.equal(publicRow.branch,'');
 }finally{await pg.close();}
});
test('Separate consent withdrawal and deletion request remove public projections and preserve the pending private record',async()=>{
 const {pg,pool,db}=await database();try{
 const identity={uid:'synthetic-student'};await db.runTransaction(async tx=>{tx.create(db.doc('users/'+identity.uid),{uid:identity.uid,status:'active'});tx.create(db.doc('publicProfiles/'+identity.uid),{uid:identity.uid});});
 await dataAction(db,identity,'consent',{operationId:'consent_optional_01',purpose:'leaderboard',version,accepted:true});
 await dataAction(db,identity,'withdrawConsent',{operationId:'withdraw_valid_01',purpose:'leaderboard'});
 assert.equal((await db.doc('publicProfiles/'+identity.uid).get()).exists,false);
 assert.equal((await db.doc('users/'+identity.uid).get()).data().publication.leaderboard,false);
 await dataAction(db,identity,'requestDeletion',{operationId:'delete_request_01'});
 assert.equal((await db.doc('users/'+identity.uid).get()).data().status,'suspended');
 const {purgeSynthetic}=require('../server-kz/purge-synthetic.cjs');
 await assert.rejects(purgeSynthetic({connect:()=>assert.fail()},'real-user',true),/Synthetic/);
 await purgeSynthetic(pool,identity.uid,true);
 assert.equal((await db.doc('users/'+identity.uid).get()).exists,false);
 }finally{await pg.close();}
});
test('KZ migration pins ownership, preserves UID and wallet, suppresses publication and refuses rollback after new data',async()=>{
 const {planMigration,migrate,digest}=require('../server-kz/migration.cjs'),{pg,pool,db}=await database();
 try{
 const snapshot={schema:1,documents:[{path:'users/synthetic',value:{uid:'synthetic',wallet:{coins:50,ownedItems:['monkey']}}},{path:'publicProfiles/synthetic',value:{fullName:'Private'}}]};
 const approval={snapshotSha256:digest(snapshot),approved:true,evidenceId:'independent-test',mappings:[{uid:'synthetic',subject:'stable-provider-id',issuer:'http://127.0.0.1:8180/realms/gradeup-local',role:'student',ownershipVerified:true,evidenceId:'synthetic-proof'}]};
 assert.throws(()=>planMigration(snapshot,{...approval,mappings:[]}),/mapping/);
 const plan=planMigration(snapshot,approval);
 assert.equal((await migrate(pool,plan,'dry-run',plan.planSha256)).status,'ready');
 assert.equal((await migrate(pool,plan,'apply',plan.planSha256)).status,'applied');
 assert.equal((await migrate(pool,plan,'apply',plan.planSha256)).status,'already-applied');
 assert.equal((await migrate(pool,plan,'verify',plan.planSha256)).status,'intact');
 assert.equal((await db.doc('publicProfiles/synthetic').get()).exists,false);
 assert.equal((await migrate(pool,plan,'rollback',plan.planSha256)).status,'rolled-back');
 await migrate(pool,plan,'apply',plan.planSha256);
 await db.runTransaction(async tx=>tx.create(db.doc('users/synthetic/operations/new'),{new:true}));
 await assert.rejects(migrate(pool,plan,'rollback',plan.planSha256),/data|descendants/);
 assert.equal((await db.doc('users/synthetic').get()).data().wallet.coins,50);
 }finally{await pg.close();}
});
test('Publication is private by default, requires separate consent, strips names and supports moderation and deletion',async()=>{
 const {pg,db}=await database(),{publicationAction}=require('../server-kz/publication-controls.cjs'),{freshUser}=require('../functions/domain.cjs');
 const uid='synthetic-publication',identity={uid,auth_time:Math.floor(Date.now()/1000),email_verified:true,admin:false};
 try{
 await db.runTransaction(async tx=>{tx.create(db.doc('users/'+uid),freshUser(uid,Date.now()));tx.create(db.doc('reviews/'+uid),{key:uid,text:'Synthetic',rating:5,date:'2026-12-03T00:00:00Z',moderation:'pending',publication:{}});});
 const request={operationId:'publication_001',purpose:'leaderboard',enabled:true,alias:'Участник 01'};
 await assert.rejects(publicationAction(db,identity,'setPublication',request,{syntheticMode:true}),e=>e.code==='failed-precondition');
 await dataAction(db,identity,'consent',{operationId:'consent_public_01',purpose:'leaderboard',version,accepted:true});
 await assert.rejects(publicationAction(db,identity,'setPublication',request),e=>e.code==='failed-precondition','Draft cannot authorize real publication');
 await publicationAction(db,identity,'setPublication',request,{syntheticMode:true});
 assert.equal(publicRanking((await db.doc('publicProfiles/'+uid).get()).data()).fullName,'Участник 01');
 await assert.rejects(publicationAction(db,identity,'moderateReview',{operationId:'moderate_deny_01',targetUid:uid,decision:'approved',reason:'Synthetic review check'}),e=>e.code==='permission-denied');
 await dataAction(db,identity,'consent',{operationId:'consent_review_01',purpose:'review',version,accepted:true});
 await publicationAction(db,identity,'setPublication',{...request,operationId:'publication_002',purpose:'review'},{syntheticMode:true});
 await publicationAction(db,{...identity,admin:true},'moderateReview',{operationId:'moderate_allow_01',targetUid:uid,decision:'approved',reason:'Synthetic review check'},{syntheticMode:true});
 assert.equal(publicReview((await db.doc('reviews/'+uid).get()).data()).name,'Участник 01');
 await publicationAction(db,identity,'deleteReview',{operationId:'delete_review_01'});
 assert.equal((await db.doc('reviews/'+uid).get()).exists,false);
 await dataAction(db,identity,'withdrawConsent',{operationId:'withdraw_public_01',purpose:'leaderboard'});
 const service=createService({db,auth:{verifyIdToken:async()=>identity,getUser:async()=>({customClaims:{}})},listUsers:db.listUsers,listAudit:db.listAudit,privacyMode:true,readBank:()=>[]});
 await service({auth:{uid},rawRequest:{headers:{authorization:'Bearer synthetic'}},data:{action:'updateProfile',payload:{operationId:'update_after_withdraw',profile:(await db.doc('users/'+uid).get()).data().profile}}});
 assert.equal(publicRanking((await db.doc('publicProfiles/'+uid).get()).data()),null,'A later profile update must not republish a withdrawn entry');
 }finally{await pg.close();}
});
test('Data rights isolate underscore UIDs and export attempt IDs without closed answer keys',async()=>{
 const {pg,pool,db}=await database(),{purgeSynthetic}=require('../server-kz/purge-synthetic.cjs');
 try{await db.runTransaction(async tx=>{
 tx.create(db.doc('users/synthetic_A'),{uid:'synthetic_A'});tx.create(db.doc('users/synthetic_A/attempts/one'),{questions:[{id:'closed-source',correct:1}],answers:[0],status:'submitted'});
 tx.create(db.doc('users/synthetic-A'),{uid:'synthetic-A'});tx.create(db.doc('users/synthetic-A/operations/one'),{otherPrivate:true});
 });
 const rows=await db.exportSubject('synthetic_A');assert.equal(rows.length,2);assert.equal(JSON.stringify(rows).includes('otherPrivate'),false);assert.equal(JSON.stringify(rows).includes('"correct"'),false);assert.deepEqual(rows.find(r=>r.path.includes('/attempts/')).value.questionIds,['closed-source']);
 await purgeSynthetic(pool,'synthetic_A',true);assert.equal((await db.doc('users/synthetic-A/operations/one').get()).exists,true);
 }finally{await pg.close();}
});
test('Concurrent purchase receipts charge once and reject a reused operation with another payload',async()=>{
 const {pg,db}=await database(),{freshUser}=require('../functions/domain.cjs'),{prices}=require('../functions/catalog.cjs');
 const identity={uid:'synthetic-concurrency',auth_time:Math.floor(Date.now()/1000),email_verified:true};
 try{
 const user=freshUser(identity.uid,Date.now());user.wallet.coins=10000;await db.runTransaction(async tx=>tx.create(db.doc('users/'+identity.uid),user));
 const item=Object.keys(prices).find(i=>prices[i]>0),service=createService({db,auth:{verifyIdToken:async()=>identity,getUser:async()=>({customClaims:{}})},readBank:()=>[],listUsers:db.listUsers,listAudit:db.listAudit});
 const api=payload=>service({auth:{uid:identity.uid},rawRequest:{headers:{authorization:'Bearer synthetic'}},data:{action:'purchase',payload}});
 const results=await Promise.all(Array.from({length:10},()=>api({operationId:'parallel_purchase_01',item})));
 assert.equal(results.length,10);const saved=(await db.doc('users/'+identity.uid).get()).data();assert.equal(saved.wallet.coins,10000-prices[item]);assert.equal(saved.wallet.ownedItems.filter(x=>x===item).length,1);
 await assert.rejects(api({operationId:'parallel_purchase_01',item:Object.keys(prices).find(i=>i!==item)}),e=>e.code==='already-exists');
 }finally{await pg.close();}
});
