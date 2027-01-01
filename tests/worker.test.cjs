const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Miniflare}=require('miniflare');
const {createHash}=require('node:crypto');
const {defaults,prices}=require('../functions/catalog.cjs');
const {validatePaidBank}=require('../functions/paid-bank.cjs');
const root=path.resolve(__dirname,'..');
test('Paid bank rejects repeated, public and invalid questions',()=>{
 const pro=Array.from({length:10},(_,index)=>({id:`paid_demo_${index}`,q:`Synthetic exercise ${index}`,options:['A','B'],correct:0}));
 assert.deepEqual(validatePaidBank({pro}),{pro});
 assert.throws(()=>validatePaidBank({pro},[{q:'  SYNTHETIC EXERCISE 0 '}]),/public/);
 assert.throws(()=>validatePaidBank({pro:[...pro.slice(0,9),{...pro[0],id:'paid_duplicate'}]}),/Repeated/);
 assert.throws(()=>validatePaidBank({pro:[...pro.slice(0,9),{...pro[9],correct:2}]}),/Invalid question/);
});
test('Worker verifies signed identity, current revocation state and app identity',async()=>{
 const identityBuild=path.join(root,'.private/worker-build/identity-test.mjs');
 require('esbuild').buildSync({entryPoints:[path.join(root,'worker/identity.js')],outfile:identityBuild,bundle:true,platform:'node',format:'esm',packages:'external'});
 const {identity}=await import(require('node:url').pathToFileURL(identityBuild).href);
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const key={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'unit-key'};
 const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
 const now=Math.floor(Date.now()/1000),project='demo-gradeup',number='12345',appId='1:12345:web:unit';
 const sign=async claims=>{const input=encode({alg:'RS256',kid:key.kid,typ:'JWT'})+'.'+encode(claims);return input+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,Buffer.from(input))).toString('base64url');};
 const authClaims={iss:'https://securetoken.google.com/'+project,aud:project,sub:'alice',iat:now,exp:now+3600,auth_time:now,email_verified:true};
 const appClaims={iss:'https://firebaseappcheck.googleapis.com/'+number,aud:['projects/'+number],sub:appId,iat:now,exp:now+300};
 const token=await sign(authClaims),app=await sign(appClaims);
 const env={FIREBASE_PROJECT_ID:project,FIREBASE_PROJECT_NUMBER:number,FIREBASE_API_KEY:'demo-key',FIREBASE_APP_ID:appId};
 let account={localId:'alice',emailVerified:true,validSince:String(now-10)};
 const network=async url=>Response.json(String(url).includes('accounts:lookup')?{users:[account]}:{keys:[key]});
 const request=(idToken=token,appToken=app)=>new Request('https://local/api',{headers:{Authorization:'Bearer '+idToken,'X-Firebase-AppCheck':appToken}});
 const result=await identity(request(),env,network);assert.equal(result.decoded.uid,'alice');assert.equal(result.app.tokenHash.length,64);
 await assert.rejects(identity(request(await sign({...authClaims,aud:'wrong'})),env,network));
 await assert.rejects(identity(request(await sign({...authClaims,exp:now-1})),env,network));
 await assert.rejects(identity(request(await sign({...authClaims,nbf:now+300})),env,network));
 await assert.rejects(identity(request(),{...env,PILOT_UIDS:'another-approved-uid'},network));
 await assert.rejects(identity(request(await sign({...authClaims,email_verified:false})),env,network));
 await assert.rejects(identity(request(token,await sign({...appClaims,sub:'foreign-app'})),env,network));
 await assert.rejects(identity(request(token,app.slice(0,-10)+'tampered'),env,network));
 account={...account,disabled:true};await assert.rejects(identity(request(),env,network));
 account={...account,disabled:false,validSince:String(now+10)};await assert.rejects(identity(request(),env,network));
});
test('Private Durable Object preserves atomic purchases, ownership, receipts and projections',async()=>{
 const binding = { uid:'migrated', sourceId:'a'.repeat(64), recordSha256:'b'.repeat(64), evidenceId:'synthetic',
   legacyPreserved:{fullName:'Synthetic Owner',branch:'Test',examResults:[{score:85}],learned:['original-question'],
     subjects:{history:{learned:['historical-subject-question']}},questDay:{learned:1},questMilestones:{first:true},avatarGrants:['monkey']},
   wallet:{coins:183,ownedItems:Object.keys(prices).filter(item=>prices[item]===0),coinClaims:{},coinPurchases:{}},avatarConfig:defaults,
   subscriptions:{paid:{tier:'pro',issuedAt:1,expiresAt:null}} };
 const fingerprint = createHash('sha256').update(JSON.stringify(binding)).digest('hex');
 const {convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
 const runtime={modules:true,compatibilityDate:'2026-11-29',compatibilityFlags:['nodejs_compat']};
 const mf=new Miniflare(convertV4MiniflareOptions({log:new Log(LogLevel.ERROR),workers:[
   {...runtime,name:'gradeup-test',scriptPath:path.join(root,'.private/worker-build/index-test.mjs'),
     durableObjects:{GRADEUP_STORE:{className:'GradeUpStore',useSQLite:true}},bindings:{ARENA_UIDS:'alice,bob',ADMIN_UIDS:'operator',GRADEUP_OWNER_UID:'operator',
       EXCLUDED_PUBLIC_UIDS:'bob,operator,migrated',RESERVED_MIGRATION_UIDS:'pendingOwner',ALLOWED_ORIGINS:'https://gradeup-ent.me',MIGRATION_APPROVED_BINDING:fingerprint}},
   {...runtime,name:'operator-test',serviceBindings:{MIGRATION:{name:'gradeup-test',entrypoint:'MigrationOperator'}},
     script:`export default { async fetch(request, env) {
       const { binding, mode } = await request.json();
       try { return Response.json(await env.MIGRATION.migrate(binding, mode)); }
       catch { return new Response(null, { status: 409 }); }
     } };`}
 ]}));
 try{
  const ns=await mf.getDurableObjectNamespace('GRADEUP_STORE','gradeup-test'),stub=ns.get(ns.idFromName('gradeup-v1'));
  const operator=await mf.getWorker('operator-test');
  const migrate = async (binding, mode) => {
    const result=await operator.fetch('https://operator.test/',{method:'POST',body:JSON.stringify({binding,mode})});
    if (!result.ok) throw Error('Migration refused');
    return result.json();
  };
  let serial=0;const call=async(uid,action,payload={},overrides={})=>{
   const input={kind:'api',identity:{token:'internal-unit-token',decoded:{uid,sub:uid,email_verified:true,auth_time:Math.floor(Date.now()/1000),admin:uid==='operator'},account:{localId:uid,customAttributes:JSON.stringify({admin:uid==='operator'})},app:{tokenHash:'app-'+(++serial),expiresAt:Date.now()+300000}},data:{action,payload},...overrides};
   const response=await stub.fetch('https://internal/',{method:'POST',body:JSON.stringify(input)});return {status:response.status,...await response.json()};
  };
  assert.equal((await call('alice','bootstrap')).result.wallet.coins,50);
  assert.equal((await call('pendingOwner','bootstrap')).error.code,'failed-precondition');
  assert.equal((await call('pendingOwner','getState')).error.code,'permission-denied');
  assert.equal((await call('bob','bootstrap')).result.wallet.coins,50);
  assert.equal((await call('bob','startAttempt',{operationId:'paid_before_grant',kind:'exam',tier:'pro'})).error.code,'permission-denied');
  const arena=(uid,command,extra={})=>call(uid,'arena',{command,...extra});
  assert.equal((await arena('operator','join')).status,403);
  assert.equal((await arena('alice','join',{score:6})).status,400);
  assert.equal((await arena('alice','join')).result.phase,'waiting');
  assert.equal((await arena('alice','poll')).status,429);
  const rival=(await arena('bob','join')).result;
  assert.equal(rival.phase,'ready');
  assert.deepEqual(Object.keys(rival).sort(),['avatar','match','phase','remaining','scores']);
  await new Promise(r=>setTimeout(r,470));
  assert.equal((await arena('alice','poll')).result.match,rival.match);
  assert.equal((await arena('bob','answer',{match:rival.match,round:0,choice:0})).status,412);
  assert.equal((await arena('alice','leave')).result.phase,'closed');
  assert.equal((await arena('bob','poll')).result.phase,'closed');
  const purchase={operationId:'atomic_purchase_123',item:'shorts_charcoal'};
  const concurrent=await Promise.all(Array.from({length:6},()=>call('alice','purchase',purchase)));
  assert.ok(concurrent.every(x=>x.status===200));
  assert.equal((await call('alice','getState')).result.wallet.coins,10);
  assert.equal((await call('bob','getState')).result.wallet.coins,50);
  assert.equal((await call('alice','purchase',{...purchase,item:'crown'})).error.code,'already-exists');
  await new Promise(r=>setTimeout(r,520));
  assert.equal((await call('alice','purchase',{operationId:'insufficient_123',item:'crown'})).error.code,'failed-precondition');
  assert.equal((await call('alice','claim',{operationId:'forged_reward_123',quest:'dailyLearn'})).error.code,'failed-precondition');
  const attempt=(await call('alice','startAttempt',{operationId:'attempt_123',kind:'exam'})).result;
  assert.equal(attempt.questions.length,10);assert.ok(attempt.questions.every(q=>!('correct'in q)&&!('answer'in q)));
  const submission={operationId:'submission_123',attemptId:attempt.attemptId,answers:attempt.questions.map(q=>Number(q.id.split('_')[1])%4)};
  assert.equal((await call('bob','submitAttempt',submission)).error.code,'permission-denied');
  assert.equal((await call('alice','submitAttempt',submission)).error.code,'failed-precondition');
  assert.deepEqual(await migrate(binding,'dry-run'), {status:'ready'});
  assert.equal((await call('migrated','getState')).error.code,'permission-denied');
  await assert.rejects(migrate({...binding, uid:'bob'},'apply'));
  assert.deepEqual(await migrate(binding,'apply'),{status:'applied',intact:true});
  assert.deepEqual(await migrate(binding,'apply'),{status:'applied',intact:true});
  const migrated = (await call('migrated','getState')).result;
  assert.equal(migrated.wallet.coins,183);
  assert.deepEqual(migrated.legacyTraining.examResults,[{score:85}]);
  for (const key of ['subjects','questDay','questMilestones','avatarGrants']) assert.deepEqual(migrated.legacyTraining[key],binding.legacyPreserved[key]);
  assert.deepEqual(migrated.paidBanks,['pro']);
  assert.equal(migrated.progress.bestScore,0);
  assert.deepEqual(await migrate(binding,'rollback'),{status:'rolledBack'});
  assert.deepEqual(await migrate(binding,'verify'),{status:'rolledBack'});
  assert.equal((await call('migrated','getState')).error.code,'permission-denied');
  await migrate(binding,'apply');
  const startPaid = {operationId:'migrated_paid_test',kind:'exam',tier:'pro'};
  const paid = (await call('migrated','startAttempt',startPaid)).result;
  assert.equal(paid.questions.length,10);
  assert.ok(paid.questions.every(({id,...question})=>id.startsWith(paid.attemptId) && Object.keys(question).sort().join(',') === 'options,q'));
  assert.deepEqual((await call('migrated','startAttempt',startPaid)).result,paid);
  assert.equal((await call('migrated','startAttempt',{...startPaid,operationId:'other_paid_123'})).error.code,'failed-precondition');
  assert.equal((await call('migrated','startAttempt',{...startPaid,tier:'ultra'})).error.code,'permission-denied');
  await assert.rejects(migrate(binding,'rollback'));
  await new Promise(r=>setTimeout(r,10020));
  assert.equal((await call('alice','submitAttempt',submission)).result.score,100);
  assert.equal((await call('alice','submitAttempt',{...submission,operationId:'repeated_submission_123'})).result.score,100);
  const reward={operationId:'real_reward_123',quest:'dailyExam'};
  assert.equal((await call('alice','claim',reward)).result.wallet.coins,40);
  assert.equal((await call('alice','claim',reward)).result.wallet.coins,40);
  assert.equal((await call('alice','getState')).result.progress.exams,1);
  const paidSubmission = {operationId:'submit_migrated_paid',attemptId:paid.attemptId,
    answers:paid.questions.map(question => Number(question.q.split(' ').at(-1)) % 4)};
  assert.equal((await call('migrated','submitAttempt',paidSubmission)).result.score,100);
  assert.equal((await call('migrated','submitAttempt',paidSubmission)).result.score,100);
  assert.equal((await call('migrated','startAttempt',{...startPaid,operationId:'second_paid_123'})).status,200);
  assert.equal((await call('migrated','startAttempt',{...startPaid,operationId:'third_paid_123'})).error.code,'resource-exhausted');
  assert.equal((await call('alice','admin',{operationId:'admin_123',targetUid:'bob',command:'suspend',reason:'test permission rejection'})).error.code,'permission-denied');
  const reused={kind:'api',identity:{token:'internal-unit-token',decoded:{uid:'alice',email_verified:true,auth_time:Math.floor(Date.now()/1000)},account:{localId:'alice'},app:{tokenHash:'reused',expiresAt:Date.now()+300000}},data:{action:'getState',payload:{}}};
  assert.equal((await call('alice','getState',{},reused)).status,200);assert.equal((await call('alice','getState',{},reused)).status,403);
  assert.equal((await call('operator','bootstrap')).result.access.allAccess,true);
  assert.equal((await call('operator','admin',{command:'list'})).result.users.length,4);
  const gift={command:'subscription',operationId:'bulk_gift_test',targetUids:['alice','bob'],change:'grant',tier:'ultra',months:null,reason:'Worker subscription test'};
  assert.equal((await call('operator','admin',gift)).result.length,2);
  assert.equal((await call('bob','admin',{command:'audit'})).error.code,'permission-denied');
  const journal=(await call('operator','admin',{command:'audit'})).result.entries;
  assert.ok(journal.some(row=>row.command==='subscription' && !('result' in row)));
  assert.deepEqual((await call('operator','admin',{command:'audit',before:{at:journal[0].at,id:journal[0].id}})).result.entries,[]);
  assert.equal((await call('alice','getState')).result.access.tier,'ultra');
  assert.equal((await call('bob','getState')).result.access.sources.gift.expiresAt,null);
  const publicResponse=await mf.dispatchFetch('https://unit/publicProfiles');const profiles=(await publicResponse.json()).result;
  assert.equal(profiles.length,1);assert.equal(profiles[0].uid,'alice');assert.ok(profiles.every(x=>!('wallet'in x)&&!('email'in x)));
  assert.equal((await mf.dispatchFetch('https://unit/users/alice')).status,404);
  assert.equal((await mf.dispatchFetch('https://unit/migrate',{method:'POST',body:JSON.stringify(binding)})).status,404);
  assert.equal((await mf.dispatchFetch('https://unit/api',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,503);
  assert.equal((await mf.dispatchFetch('https://unit/publicProfiles',{headers:{Origin:'https://evil.invalid'}})).status,403);
 }finally{await mf.dispose();}
});
