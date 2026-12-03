import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{Pool}=require('pg'),{exportDatabase,restoreDatabase,digest}=require('./backup.cjs'),{open}=require('../scripts/migrate-worker-account.cjs');
const [mode,file]=process.argv.slice(2),privateRoot=path.resolve('.private'),target=path.resolve(file||'');
if(!['export','verify','restore'].includes(mode)||!target.startsWith(privateRoot+path.sep)||fs.lstatSync(path.dirname(target)).isSymbolicLink())throw Error('Use an existing private directory and export/verify/restore');
const realPrivate=fs.realpathSync(privateRoot),realParent=fs.realpathSync(path.dirname(target));
if((realParent!==realPrivate&&!realParent.startsWith(realPrivate+path.sep))||(fs.existsSync(target)&&fs.lstatSync(target).isSymbolicLink()))throw Error('Resolved backup path must remain private');
if(!/^[a-f0-9]{64}$/i.test(process.env.GRADEUP_KZ_BACKUP_KEY||''))throw Error('A separate encryption key is required');
const key=Buffer.from(process.env.GRADEUP_KZ_BACKUP_KEY,'hex');
if(mode==='verify'){
 const archive=open(fs.readFileSync(target,'utf8'),key);if(digest(archive.snapshot)!==archive.sha256)throw Error('Snapshot mismatch');console.log(JSON.stringify({verified:true,documents:archive.snapshot.documents.length}));
}else{
 const url=new URL(process.env.GRADEUP_KZ_DATABASE_URL||'');
 if(!['127.0.0.1','localhost'].includes(url.hostname))throw Error('This prototype operator is loopback-only');
 const pool=new Pool({connectionString:url.href});try{
  if(mode==='export'){const encrypted=await exportDatabase(pool,key);fs.writeFileSync(target,encrypted,{flag:'wx',mode:0o600});console.log(JSON.stringify({encrypted:true,verified:!!open(encrypted,key).snapshot}));}
  else console.log(JSON.stringify(await restoreDatabase(pool,fs.readFileSync(target,'utf8'),key,process.env.GRADEUP_KZ_APPROVED_SNAPSHOT)));
 }finally{await pool.end();}
}
