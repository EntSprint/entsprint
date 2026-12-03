import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { createApi } from '../server-kz/server.mjs';
const require=createRequire(import.meta.url),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {documentStore}=require('../server-kz/store.cjs'),{freshUser}=require('../functions/domain.cjs');
export async function createDemo(){
 const pg=new PGlite();await pg.exec(fs.readFileSync(path.join(root,'server-kz/schema.sql'),'utf8'));
 let tail=Promise.resolve();
 const pool={query:(...args)=>pg.query(...args),async connect(){const previous=tail;let release;tail=new Promise(resolve=>{release=resolve;});await previous;return{query:(...args)=>pg.query(...args),release};}};
 const db=documentStore(pool),now=Date.now();
 await db.runTransaction(async tx=>{
  for(let i=0;i<3;i++){
   const uid=i===0?'synthetic-demo-owner':'synthetic-demo-student-'+i,user=freshUser(uid,now);
   user.profile.fullName=i===0?'Демо-владелец':'Демо-ученик '+i;user.profile.branch='Синтетические данные';
   user.progress.learned=Array.from({length:5+i},(_,n)=>'synthetic-'+n);user.progress.timeSeconds=300+i*60;
   tx.create(db.doc('users/'+uid),user);
   tx.create(db.doc('publicProfiles/'+uid),{uid,key:uid,fullName:user.profile.fullName,learned:5+i,timeSeconds:300+i*60,examResults:[{score:70+i*5}],owner:i===0,avatarConfig:user.profile.avatarConfig,publication:{leaderboard:true,alias:user.profile.fullName}});
  }
  tx.create(db.doc('reviews/synthetic-demo-student-1'),{key:'synthetic-demo-student-1',rating:5,text:'Это демонстрационный отзыв на синтетических данных.',date:new Date(now).toISOString(),moderation:'approved',publication:{review:true,alias:'Демо-ученик 1'}});
 });
 const verify=async req=>{if(req.headers.authorization!=='Bearer synthetic-demo-only')throw Error('Demo identity required');return{token:'synthetic-demo-only',role:'owner',decoded:{uid:'synthetic-demo-owner',auth_time:Math.floor(now/1000),email_verified:true,admin:true}};};
 const bank=Array.from({length:120},(_,i)=>({id:'synthetic_demo_'+i,q:`Демонстрация ${i+1}: выберите вариант A. Это синтетическое задание.`,options:['A','B','C','D'],correct:0}));
 const api=createApi({pool,verify,ownerUid:'synthetic-demo-owner',readBank:()=>bank,syntheticMode:true});
 const bundle=require('esbuild').buildSync({entryPoints:[path.join(root,'scripts/demo-client.js')],bundle:true,minify:true,write:false}).outputFiles[0].contents;
 const sri='sha384-'+crypto.createHash('sha384').update(bundle).digest('base64');
 const config='window.ENTSPRINT_CONFIG={cloudEnabled:false,secureBackendEnabled:true,registrationEnabled:false,demoMode:true};';
 const configSri='sha384-'+crypto.createHash('sha384').update(config).digest('base64');
 let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('<head>','<head><meta name="robots" content="noindex,nofollow">')
  .replace(/(<script src="\.\/config.js" integrity=")[^"]+/, '$1'+configSri)
  .replace(/(<script src="\.\/assets\/security-client.js" integrity=")[^"]+/, '$1'+sri)
  .replace('<body','<body data-demo="synthetic"')
  .replace('<header','<p role="status" style="margin:0;padding:12px;text-align:center;background:#1E3A5F;color:#F8FAFC">Демонстрация GradeUp - только синтетические данные. Серверные записи временные.</p><header');
 const server=http.createServer((req,res)=>{
  if(!/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host||''))return res.writeHead(403).end();
  const url=new URL(req.url,'http://127.0.0.1');
  if(['/api','/publicProfiles','/reviews','/reactions','/health'].includes(url.pathname))return api.emit('request',req,res);
  if(['/questions.json','/questions-history-nct.json'].includes(url.pathname)){
    res.setHeader('Content-Type','application/json; charset=utf-8');
    return res.end(JSON.stringify(url.pathname==='/questions-history-nct.json'?[]:bank.map(q=>({...q,subject:'История Казахстана',lesson:'Урок 1',source:'synthetic-demo-only'}))));
  }
  res.setHeader('Cache-Control','no-store');
  if(url.pathname==='/config.js'){res.setHeader('Content-Type','text/javascript');return res.end(config);}
  if(url.pathname==='/assets/security-client.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle);}
  if(url.pathname==='/'||url.pathname==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
  const relative=url.pathname.slice(1);
  if(!/^(assets\/[a-zA-Z0-9_./-]+|questions(?:-history-nct)?\.json|(?:privacy|terms|consent|cookies|about)\.html|manifest\.json|(?:correct|wrong)-answer\.mp3)$/.test(relative))return res.writeHead(404).end();
  const file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 return{server,close:async()=>{server.close();await pg.close();}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const demo=await createDemo();demo.server.listen(4173,'127.0.0.1',()=>console.log('Synthetic demo: http://127.0.0.1:4173. Real services are not connected.'));}
