const {test}=require('node:test'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const path=require('node:path'),fs=require('node:fs');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const root=path.resolve(__dirname,'..');
const snapshot={version:1,documents:[{path:'users/synthetic',value:JSON.stringify({uid:'synthetic',wallet:{coins:157},subjects:{history:{learned:['q1']}}})}],attestations:[{hash:'a'.repeat(64),expires:123456789}]};
const sha256=createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
test('SQLite backup restore checks exact checksum, preserves all rows, retries safely and refuses nonempty targets',async()=>{
 const file=path.join(root,'.private/worker-build/backup-test.mjs');fs.mkdirSync(path.dirname(file),{recursive:true});
 require('esbuild').buildSync({stdin:{contents:`import {DurableObject} from 'cloudflare:workers';import {exportStore,restoreStore} from './worker/backup.js';
 export class Store extends DurableObject {constructor(ctx,env){super(ctx,env);ctx.storage.sql.exec('CREATE TABLE documents(path TEXT PRIMARY KEY,value TEXT NOT NULL)');ctx.storage.sql.exec('CREATE TABLE attestations(hash TEXT PRIMARY KEY,expires INTEGER NOT NULL)');}
 async fetch(request){const data=await request.json();if(data.mode==='seed'){this.ctx.storage.sql.exec("INSERT INTO documents VALUES ('users/existing','{}')");return Response.json({seeded:true});}try{return Response.json(data.mode==='export'?exportStore(this.ctx.storage):restoreStore(this.ctx.storage,data.backup,this.env.APPROVED));}catch{return new Response(null,{status:409});}}}
 export default {fetch(request,env){return env.STORE.get(env.STORE.idFromName(new URL(request.url).pathname)).fetch(request)}};`,resolveDir:root},outfile:file,bundle:true,format:'esm',platform:'node',external:['cloudflare:workers','node:crypto']});
 const mf=new Miniflare(convertV4MiniflareOptions({log:new Log(LogLevel.ERROR),modules:true,compatibilityDate:'2026-12-01',compatibilityFlags:['nodejs_compat'],scriptPath:file,durableObjects:{STORE:{className:'Store',useSQLite:true}},bindings:{APPROVED:sha256}}));
 try{
  const call=async (body,target='/')=>mf.dispatchFetch('http://local'+target,{method:'POST',body:JSON.stringify(body)});
  await call({mode:'seed'},'/nonempty');
  assert.equal((await call({mode:'restore',backup:{snapshot,sha256}},'/nonempty')).status,409);
  assert.equal((await call({mode:'restore',backup:{snapshot,sha256:'f'.repeat(64)}})).status,409);
  assert.equal((await (await call({mode:'restore',backup:{snapshot,sha256}})).json()).status,'restored');
  assert.deepEqual(await (await call({mode:'export'})).json(),{snapshot,sha256});
  assert.equal((await (await call({mode:'restore',backup:{snapshot,sha256}})).json()).status,'alreadyRestored');
  const changed=structuredClone(snapshot);changed.documents[0].value='{}';
  assert.equal((await call({mode:'restore',backup:{snapshot:changed,sha256}})).status,409);
 }finally{await mf.dispose();}
});
