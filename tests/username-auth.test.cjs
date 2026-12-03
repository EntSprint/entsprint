const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, sign, verify } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
fs.mkdirSync(path.join(root, '.private/worker-build'), { recursive: true });
const output = path.join(root, '.private/worker-build/username-test.mjs');
require('esbuild').buildSync({ entryPoints: [path.join(root, 'worker/username-auth.js')], outfile: output,
  bundle: true, platform: 'node', format: 'esm', packages: 'external' });
const load = () => import(pathToFileURL(output).href);
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { USERNAME_AUTH_ENABLED:'true', CLERK_ISSUER:'https://synthetic.clerk.accounts.dev',
  CLERK_SECRET_KEY:'sk_test_synthetic', CLERK_JWT_PUBLIC_KEY:keys.publicKey.export({type:'spki',format:'pem'}),
  ALLOWED_ORIGINS:'http://127.0.0.1:4173', FIREBASE_PROJECT_ID:'demo-gradeup-security',
  FIREBASE_CUSTOM_AUTH_CREDENTIAL:JSON.stringify({project_id:'demo-gradeup-security',
    client_email:'synthetic@demo-gradeup-security.iam.gserviceaccount.com',private_key:keys.privateKey.export({type:'pkcs8',format:'pem'})}) };
const now = Math.floor(Date.now()/1000);
const claims = {iss:env.CLERK_ISSUER,sub:'user_synthetic',sid:'sess_synthetic',azp:env.ALLOWED_ORIGINS,iat:now,nbf:now-1,exp:now+300};
const token = changes => {
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const data = encode({alg:'RS256',typ:'JWT',kid:'synthetic',cat:'cl_B7d4PD111AAA'})+'.'+encode({...claims,...changes});
  return data+'.'+sign('RSA-SHA256',Buffer.from(data),keys.privateKey).toString('base64url');
};
const session = {id:claims.sid,userId:claims.sub,status:'active',createdAt:Date.now()-1000,expireAt:Date.now()+86400000,abandonAt:Date.now()+86400000};
const user = {id:claims.sub,username:'synthetic_student',passwordEnabled:true};
const provider = (s=session,u=user) => ({sessions:{getSession:async()=>s},users:{getUser:async()=>u}});

test('Username broker verifies a signed Clerk session and issues a bounded Firebase token without email or roles',async()=>{
  const {exchangeUsernameSession,usernameUid}=await load();
  const result=await exchangeUsernameSession(token(),env,{provider:provider()});
  const [header,payload,signature]=result.customToken.split('.');
  assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+payload),keys.publicKey,Buffer.from(signature,'base64url')));
  const value=JSON.parse(Buffer.from(payload,'base64url'));
  assert.equal(value.uid,usernameUid(env.CLERK_ISSUER,claims.sub));
  assert.equal(value.exp-value.iat,300);
  assert.deepEqual(value.claims,{gradeup_provider:'clerk',gradeup_sub:claims.sub,gradeup_sid:claims.sid});
  assert.ok(!('email' in value.claims)&&!('admin' in value.claims));
});
test('Username broker fails closed for forged, foreign, future, expired and revoked proofs',async()=>{
  const {exchangeUsernameSession}=await load();
  for(const changes of [{iss:'https://foreign.test'},{azp:'https://foreign.test'},{exp:now-20},{nbf:now+300},{sub:'user_other'},{sid:'sess_other'}])
    await assert.rejects(exchangeUsernameSession(token(changes),env,{provider:provider()}));
  await assert.rejects(exchangeUsernameSession(token().slice(0,-20)+'tampered',env,{provider:provider()}));
  for(const status of ['revoked','ended','expired','removed'])
    await assert.rejects(exchangeUsernameSession(token(),env,{provider:provider({...session,status})}));
  for(const flag of ['banned','locked','deprovisioned'])
    await assert.rejects(exchangeUsernameSession(token(),env,{provider:provider(session,{...user,[flag]:true})}));
  await assert.rejects(exchangeUsernameSession(token(),{...env,USERNAME_AUTH_ENABLED:'false'},{provider:provider()}));
});
test('Username identity is stable across login or email changes and cannot impersonate another Firebase UID',async()=>{
  const {usernameUid,currentUsernameSession}=await load();
  const identity={sub:usernameUid(env.CLERK_ISSUER,claims.sub),gradeup_provider:'clerk',gradeup_sub:claims.sub,gradeup_sid:claims.sid};
  await currentUsernameSession(identity,env,provider(session,{...user,username:'renamed',emailAddresses:[]}));
  await assert.rejects(currentUsernameSession({...identity,sub:'owner'},env,provider()));
  await assert.rejects(currentUsernameSession(identity,env,provider({...session,status:'revoked'})));
  assert.notEqual(usernameUid('https://other.clerk.accounts.dev',claims.sub),identity.sub);
});
