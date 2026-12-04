import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createIdentity} from './identity.mjs';
import {createKeycloakAdmin} from './keycloak-admin.mjs';
import {createApi} from './server.mjs';
const require=createRequire(import.meta.url),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export async function createLocal({restored = false} = {}){
 const config=JSON.parse(fs.readFileSync(path.join(root,'.private/kz-local/identity.json')));
 if(config.issuer!=='http://127.0.0.1:8180/realms/gradeup-local'||config.studentUsername!=='synthetic-student')throw Error('Synthetic loopback realm required');
 const providerOrigin = restored ? 'http://127.0.0.1:8181' : 'http://127.0.0.1:8180';
 const issuer = providerOrigin + '/realms/gradeup-local';
 const r=await fetch(issuer+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'gradeup-api',client_secret:config.clientSecret,username:config.studentUsername,password:config.studentPassword})});
 if(!r.ok)throw Error('Synthetic local identity unavailable');
 const token=await r.json(),subject=JSON.parse(Buffer.from(token.access_token.split('.')[1],'base64url')).sub;
 // Only this fixed synthetic realm may auto-provision this demonstration binding.
 const {pg,pool}=await require('./test-database.cjs').createTestDatabase();
 await pool.query('INSERT INTO gradeup_identities VALUES ($1,$2,$3,$4,$5)',[issuer,subject,'synthetic-kz-student','student','synthetic-local-only']);
 const verify=createIdentity({issuer,clientId:'gradeup-api',clientSecret:config.clientSecret,pool});
 const hasOperator=Boolean(config.adminClientId&&config.adminClientSecret);
 if(Boolean(config.adminClientId)!==Boolean(config.adminClientSecret))throw Error('Incomplete local Keycloak operator configuration');
 const keycloakAdmin=hasOperator?createKeycloakAdmin({issuer,clientId:config.adminClientId,clientSecret:config.adminClientSecret}):null;
 const api=createApi({pool,verify,syntheticMode:true,keycloakAdmin});
 const bundle=require('esbuild').buildSync({entryPoints:[path.join(root,'scripts/kz-client.js')],bundle:true,minify:true,format:'iife',write:false}).outputFiles[0].contents;
 const configJs='window.ENTSPRINT_CONFIG='+JSON.stringify({cloudEnabled:false,secureBackendEnabled:true,registrationEnabled:false,identityMode:'keycloak',identityAdminEnabled:Boolean(keycloakAdmin),keycloakUrl:providerOrigin,keycloakRealm:'gradeup-local',legalDraftMode:true})+';';
 const sri=v=>'sha384-'+crypto.createHash('sha384').update(v).digest('base64');
 let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('<head>','<head><meta name="robots" content="noindex,nofollow">')
  .replace(/(<script src="\.\/config.js" integrity=")[^"]+/,'$1'+sri(configJs))
  .replace(/(<script src="\.\/assets\/security-client.js" integrity=")[^"]+/,'$1'+sri(bundle))
  .replace("connect-src 'self'",`connect-src 'self' ${providerOrigin}`);
 const server=http.createServer((req,res)=>{
  if(!/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host||''))return res.writeHead(403).end();
  const route=new URL(req.url,'http://127.0.0.1').pathname;
  if(['/api','/health','/reviews','/publicProfiles','/reactions'].includes(route))return api.emit('request',req,res);
  res.setHeader('Cache-Control','no-store');
  if(route==='/config.js'){res.setHeader('Content-Type','text/javascript');return res.end(configJs);}
  if(route==='/assets/security-client.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle);}
  if(route==='/'||route==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
  if(!/^\/(?:assets\/[a-zA-Z0-9_./-]+|questions(?:-history-nct)?\.json|manifest\.json|(?:privacy|terms|consent|cookies|about)\.html|(?:correct|wrong)-answer\.mp3)$/.test(route))return res.writeHead(404).end();
  const file=path.resolve(root,'.'+route);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.css':'text/css','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 return{server,subject,close:async()=>{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));await pg.close();}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const local=await createLocal();local.server.listen(4190,'127.0.0.1',()=>console.log('Synthetic Keycloak + PostgreSQL-engine frontend: http://127.0.0.1:4190'));}
