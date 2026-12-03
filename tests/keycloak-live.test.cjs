const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const configPath=path.join(__dirname,'../.private/kz-local/identity.json');
test('Live local Keycloak: no-email username login, rename, temporary password and immediate session revocation',async()=>{
 const c=JSON.parse(fs.readFileSync(configPath));
 assert.equal(new URL(c.issuer).hostname,'127.0.0.1');
 async function login(username,password){const r=await fetch(c.issuer+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'gradeup-api',client_secret:c.clientSecret,username,password,scope:'openid'})});return{status:r.status,...await r.json()};}
 const first=await login(c.studentUsername,c.studentPassword);assert.equal(first.status,200);
 const payload=JSON.parse(Buffer.from(first.access_token.split('.')[1],'base64url'));assert.equal(payload.email,undefined);assert.ok(payload.sub);
 const operator=await fetch('http://127.0.0.1:8180/realms/master/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'password',client_id:'admin-cli',username:c.adminUsername,password:c.adminPassword})}).then(r=>r.json());assert.ok(operator.access_token);
 const admin=async(suffix,method='GET',body)=>{const r=await fetch('http://127.0.0.1:8180/admin/realms/gradeup-local'+suffix,{method,headers:{Authorization:'Bearer '+operator.access_token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('Local identity operation failed: '+r.status);return r.status===204?null:r.json();};
 const {PGlite}=require('@electric-sql/pglite');const pg=new PGlite();await pg.exec(fs.readFileSync(path.join(__dirname,'../server-kz/schema.sql'),'utf8'));
 const pool={query:(...args)=>pg.query(...args)};
 await pool.query('INSERT INTO gradeup_identities VALUES ($1,$2,$3,$4,$5)',[c.issuer,payload.sub,'synthetic-stable-uid','student','synthetic-local-proof']);
 const {createIdentity}=await import('../server-kz/identity.mjs');
 const verify=createIdentity({issuer:c.issuer,clientId:'gradeup-api',clientSecret:c.clientSecret,pool});
 const req=token=>({headers:{authorization:'Bearer '+token}});
 const http=require('node:http');
 const bundle=require('esbuild').buildSync({stdin:{contents:`import Keycloak from 'keycloak-js';window.kc=new Keycloak({url:'http://127.0.0.1:8180',realm:'gradeup-local',clientId:'gradeup-web'});kc.init({checkLoginIframe:false,pkceMethod:'S256'}).then(ok=>{if(!ok)kc.login();else window.identityReady=true;});`,resolveDir:path.resolve(__dirname,'..')},bundle:true,write:false,format:'iife'}).outputFiles[0].text;
 const web=http.createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/client.js'?'text/javascript':'text/html');res.end(req.url==='/client.js'?bundle:'<!doctype html><html><body><script src="/client.js"></script></body></html>');});
 await new Promise(resolve=>web.listen(4280,'127.0.0.1',resolve));
 const clients=await admin('/clients?clientId=gradeup-web');await admin('/clients/'+clients[0].id,'PUT',{redirectUris:['http://127.0.0.1:4173/*','http://127.0.0.1:4280/*','http://127.0.0.1:4190/*'],webOrigins:['http://127.0.0.1:4173','http://127.0.0.1:4280','http://127.0.0.1:4190']});
 const browser=await require('playwright').chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage();
 async function browserLogin(username,password){await page.goto('http://127.0.0.1:4280/');await page.locator('#username').fill(username);await page.locator('#password').fill(password);await page.locator('#kc-login').click();await page.waitForFunction(()=>window.identityReady===true);return page.evaluate(()=>kc.token);}
 try{
 const browserToken=await browserLogin(c.studentUsername,c.studentPassword);
 assert.equal((await verify(req(browserToken))).decoded.uid,'synthetic-stable-uid');
 await assert.rejects(verify(req(first.access_token.slice(0,-10)+'tampered')));
 await assert.rejects(verify(req(first.id_token)));
 await admin('/users/'+payload.sub,'PUT',{username:'synthetic-renamed'});
 const renamed=await login('synthetic-renamed',c.studentPassword);assert.equal(renamed.status,200);
 await page.context().clearCookies();
 const renamedToken=await browserLogin('synthetic-renamed',c.studentPassword);
 assert.equal((await verify(req(renamedToken))).decoded.uid,'synthetic-stable-uid');
 assert.notEqual((await login(c.studentUsername,c.studentPassword)).status,200);
 await admin('/users/'+payload.sub+'/logout','POST');
 await assert.rejects(verify(req(renamedToken)));
 const temp=require('node:crypto').randomBytes(24).toString('base64url');
 await admin('/users/'+payload.sub+'/reset-password','PUT',{type:'password',value:temp,temporary:true});
 assert.notEqual((await login('synthetic-renamed',temp)).status,200,'Temporary credential cannot grant API access before password update');
 await page.context().clearCookies();await page.goto('http://127.0.0.1:4280/');
 await page.locator('#username').fill('synthetic-renamed');await page.locator('#password').fill(temp);await page.locator('#kc-login').click();
 const finalPassword=require('node:crypto').randomBytes(24).toString('base64url');
 await page.locator('#password-new').fill(finalPassword);await page.locator('#password-confirm').fill(finalPassword);
 await page.locator('#kc-passwd-update-form button[type="submit"],#kc-passwd-update-form input[type="submit"]').click();
 await page.waitForFunction(()=>window.identityReady===true);
 assert.equal((await verify(req(await page.evaluate(()=>kc.token)))).decoded.uid,'synthetic-stable-uid');
 await admin('/users/'+payload.sub,'PUT',{enabled:false});
 await assert.rejects(verify(req(await page.evaluate(()=>kc.token))));
 }finally{
 await browser.close();web.close();
 await admin('/users/'+payload.sub+'/reset-password','PUT',{type:'password',value:c.studentPassword,temporary:false});
 await admin('/users/'+payload.sub,'PUT',{username:c.studentUsername,requiredActions:[],enabled:true});
 await pg.close();
 }
});
