'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createTestDatabase}=require('../server-kz/test-database.cjs');
const {freshUser}=require('../functions/domain.cjs');

test('Keycloak administrator changes a student login without changing UID or progress',async()=>{
 const {createApi}=await import('../server-kz/server.mjs');
 const database=await createTestDatabase(),{pool,pg}=database;
 const issuer='http://127.0.0.1:8180/realms/synthetic',ownerUid='synthetic-owner',studentUid='synthetic-student';
 const now=Math.floor(Date.now()/1000);
 const owner=freshUser(ownerUid,Date.now()),student=freshUser(studentUid,Date.now());
 owner.username='synthetic-owner';student.username='synthetic-student';
 student.progress.learned=['synthetic-question-1'];student.wallet.coins=321;
 await pool.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2),($3,$4)',[
  `users/${ownerUid}`,JSON.stringify(owner),`users/${studentUid}`,JSON.stringify(student)
 ]);
 await pool.query('INSERT INTO gradeup_identities VALUES ($1,$2,$3,$4,$5),($1,$6,$7,$8,$9)',[
  issuer,'owner-subject',ownerUid,'owner','synthetic-proof-owner',
  'student-subject',studentUid,'student','synthetic-proof-student'
 ]);
 const sessions=new Map([
  ['owner-token',{role:'owner',decoded:{uid:ownerUid,sub:'owner-subject',iss:issuer,auth_time:now,email_verified:true,admin:true}}],
  ['manager-token',{role:'manager',decoded:{uid:ownerUid,sub:'owner-subject',iss:issuer,auth_time:now,email_verified:true,admin:true}}],
  ['student-token',{role:'student',decoded:{uid:studentUid,sub:'student-subject',iss:issuer,auth_time:now,email_verified:true,admin:false}}],
  ['stale-token',{role:'admin',decoded:{uid:ownerUid,sub:'owner-subject',iss:issuer,auth_time:now-600,email_verified:true,admin:true}}]
 ]);
 const verify=async request=>{
  const token=request.headers.authorization?.slice(7),session=sessions.get(token);
  if(!session)throw Error('Invalid synthetic token');
  return{token,...session};
 };
 let providerUsername='synthetic-student',providerReads=0,providerWrites=0,conflictNext=false;
 const keycloakAdmin={
  async getUser(requestIssuer,subject){providerReads++;assert.equal(requestIssuer,issuer);assert.equal(subject,'student-subject');return{id:subject,username:providerUsername};},
  async setUsername(requestIssuer,subject,username){providerWrites++;assert.equal(requestIssuer,issuer);assert.equal(subject,'student-subject');if(conflictNext){conflictNext=false;throw Object.assign(Error('Login conflict'),{code:'already-exists'});}providerUsername=username;}
 };
 const api=createApi({pool,verify,keycloakAdmin});
 await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${api.address().port}/api`;
 const operation={command:'renameLogin',operationId:'synthetic-op-0001',targetUid:studentUid,username:'  Synthetic.Renamed ',reason:'Correction requested by the student'};
 async function request(token,payload=operation,action='identityAdmin'){
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({action,payload})});
  return{status:response.status,body:await response.json()};
 }
 try{
  const first=await request('owner-token');
  assert.equal(first.status,200);
  assert.deepEqual(first.body.result,{uid:studentUid,username:'synthetic.renamed'});
  assert.equal(providerUsername,'synthetic.renamed');
  assert.equal(providerReads,1);assert.equal(providerWrites,1);

  const retry=await request('owner-token');
  assert.deepEqual(retry,first);
  assert.equal(providerReads,1,'idempotent retries do not call the identity provider again');
  assert.equal(providerWrites,1);

  const changed=await request('owner-token',{...operation,username:'different-login'});
  assert.equal(changed.status,409);
  conflictNext=true;
  const conflict=await request('owner-token',{...operation,operationId:'synthetic-op-0002',username:'already-taken'});
  assert.equal(conflict.status,409);
  assert.equal(providerUsername,'synthetic.renamed');
  const student=(await pool.query('SELECT value FROM gradeup_documents WHERE path=$1',[`users/${studentUid}`])).rows[0].value;
  assert.equal(student.uid,studentUid);
  assert.equal(student.username,'synthetic.renamed');
  assert.deepEqual(student.progress.learned,['synthetic-question-1']);
  assert.equal(student.wallet.coins,321);
  const audit=(await pool.query('SELECT value FROM gradeup_documents WHERE path=$1',[`adminAudit/${ownerUid}_${operation.operationId}`])).rows[0].value;
  assert.equal(audit.command,'renameLogin');
  assert.deepEqual(audit.change,{before:'synthetic-student',after:'synthetic.renamed'});
  assert.equal(JSON.stringify(audit).includes('password'),false);
  assert.equal((await pool.query('SELECT 1 FROM gradeup_documents WHERE path=$1',['adminAudit/'+ownerUid+'_synthetic-op-0002'])).rows.length,0);

  const invalidReason=await request('owner-token',{...operation,operationId:'synthetic-op-0003',reason:'Invalid\nreason that should not enter the audit'});
  assert.equal(invalidReason.status,400);
  assert.equal((await request('manager-token')).status,403);
  assert.equal((await request('student-token')).status,403);
  assert.equal((await request('stale-token')).status,403);
  const unconfigured=createApi({pool,verify});
  await new Promise(resolve=>unconfigured.listen(0,'127.0.0.1',resolve));
  const unconfiguredUrl=`http://127.0.0.1:${unconfigured.address().port}/api`;
  const missing=await fetch(unconfiguredUrl,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer owner-token'},body:JSON.stringify({action:'identityAdmin',payload:{...operation,operationId:'synthetic-op-0002'}})});
  assert.equal(missing.status,412);
  await new Promise(resolve=>unconfigured.close(resolve));
 }finally{
  await new Promise((resolve,reject)=>api.close(error=>error?reject(error):resolve()));
  await pg.close();
 }
});
