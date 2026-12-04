'use strict';
// Full provider restore rehearsal, limited to this synthetic loopback cluster.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),{randomBytes,createHash}=require('node:crypto'),assert=require('node:assert/strict');
const {Pool}=require('pg'),{seal,open}=require('./migrate-worker-account.cjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'.private/native-postgres'),c=JSON.parse(fs.readFileSync(path.join(dir,'config.json'))),bin=path.join(root,'.tools/postgresql/pgsql/bin');
const source='gradeup_synthetic_auth',target='gradeup_synthetic_auth_restore',dump=path.join(dir,'auth.dump');
const sha=b=>createHash('sha256').update(b).digest('hex');
async function fingerprint(client){
 const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(r=>r.tablename);
 const hashes={};for(const table of tables){assert.match(table,/^[a-z0-9_]+$/);const rows=(await client.query('SELECT to_jsonb(t)::text AS value FROM public."'+table+'" t ORDER BY to_jsonb(t)::text')).rows;hashes[table]={count:rows.length,sha256:sha(Buffer.from(JSON.stringify(rows)))};}return hashes;
}
(async()=>{
 assert.equal(c.port,5433);assert.equal(c.operator,'synthetic_operator');if(fs.existsSync(dump))throw Error('Refusing to overwrite a restore rehearsal');
 const auth=new Pool({host:'127.0.0.1',port:c.port,user:'synthetic_auth',password:c.authPassword,database:source}),operator=new Pool({host:'127.0.0.1',port:c.port,user:c.operator,password:c.operatorPassword,database:'postgres'});
 let expected,client;
 try{
 client=await auth.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const snapshot=(await client.query('SELECT pg_export_snapshot() AS id')).rows[0].id;
 expected=await fingerprint(client);
 cp.execFileSync(path.join(bin,'pg_dump.exe'),['-h','127.0.0.1','-p',String(c.port),'-U','synthetic_auth','-d',source,'-Fc','--no-owner','--no-acl','--snapshot='+snapshot,'-f',dump],{env:{...process.env,PGPASSWORD:c.authPassword},stdio:['ignore','ignore','pipe']});
 await client.query('COMMIT');client.release();client=null;
 const bytes=fs.readFileSync(dump),key=randomBytes(32),archive=seal({schema:1,database:source,sha256:sha(bytes),dump:bytes.toString('base64'),expected},key);
 const restored=open(archive,key),restoredDump=path.join(dir,'auth-verified.dump');assert.equal(sha(Buffer.from(restored.dump,'base64')),restored.sha256);
 fs.writeFileSync(path.join(dir,'auth.aes.json'),archive,{flag:'wx',mode:0o600});
 const protect='Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))';
 const protectedKey=cp.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',protect],{input:key.toString('base64'),encoding:'utf8',stdio:['pipe','pipe','ignore']});fs.writeFileSync(path.join(dir,'auth-key.dpapi'),protectedKey,{flag:'wx',mode:0o600});
 fs.writeFileSync(restoredDump,Buffer.from(restored.dump,'base64'),{flag:'wx',mode:0o600});
 await operator.query('CREATE DATABASE '+target+' OWNER synthetic_auth');
 await operator.query('REVOKE CONNECT ON DATABASE '+target+' FROM PUBLIC');await operator.query('GRANT CONNECT ON DATABASE '+target+' TO synthetic_auth,synthetic_operator');
 cp.execFileSync(path.join(bin,'pg_restore.exe'),['-h','127.0.0.1','-p',String(c.port),'-U',c.operator,'-d',target,'--no-owner','--no-acl','--role=synthetic_auth','--single-transaction','--exit-on-error',restoredDump],{env:{...process.env,PGPASSWORD:c.operatorPassword},stdio:['ignore','ignore','pipe']});
 const targetPool=new Pool({host:'127.0.0.1',port:c.port,user:'synthetic_auth',password:c.authPassword,database:target});try{assert.deepEqual(await fingerprint(targetPool),expected);}finally{await targetPool.end();}
 const report={syntheticOnly:true,nativePostgresql:true,providerDatabaseRestored:true,encrypted:true,tables:Object.keys(expected).length,allTableChecksumsMatch:true,restoredIntoNewDatabase:true,offsite:false};fs.writeFileSync(path.join(dir,'provider-restore-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{if(client){await client.query('ROLLBACK');client.release();}await auth.end();await operator.end();}
})().catch(error=>{console.error('Synthetic provider restore failed: '+error.message.split('\n')[0]);process.exitCode=1;});
