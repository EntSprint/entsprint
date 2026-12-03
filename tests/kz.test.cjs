const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const {documentStore}=require('../server-kz/store.cjs');
const createService=require('../functions/service.cjs');
const {dataAction,version}=require('../server-kz/subject-data.cjs');
const {publicRanking,publicReview}=require('../server-kz/publication.cjs');
const {exportDatabase,restoreDatabase,digest}=require('../server-kz/backup.cjs');
const {prepareReview,importReview,sha}=require('../scripts/historical-publication.cjs');
const {open}=require('../scripts/migrate-worker-account.cjs');
async function database(){const pg=new PGlite();await pg.exec(fs.readFileSync(path.join(__dirname,'../server-kz/schema.sql'),'utf8'));const pool={query:(...a)=>pg.query(...a),connect:async()=>({query:(...a)=>pg.query(...a),release(){}})};return{pg,pool,db:documentStore(pool)};}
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
 const {pg,db}=await database();try{
 const identity={uid:'synthetic-student'};await db.runTransaction(async tx=>{tx.create(db.doc('users/'+identity.uid),{uid:identity.uid,status:'active'});tx.create(db.doc('publicProfiles/'+identity.uid),{uid:identity.uid});});
 await dataAction(db,identity,'consent',{operationId:'consent_optional_01',purpose:'leaderboard',version,accepted:true});
 await dataAction(db,identity,'withdrawConsent',{operationId:'withdraw_valid_01',purpose:'leaderboard'});
 assert.equal((await db.doc('publicProfiles/'+identity.uid).get()).exists,false);
 await dataAction(db,identity,'requestDeletion',{operationId:'delete_request_01'});
 assert.equal((await db.doc('users/'+identity.uid).get()).data().status,'suspended');
 }finally{await pg.close();}
});
