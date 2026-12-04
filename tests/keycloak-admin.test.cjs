'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {createKeycloakAdmin}=require('../server-kz/keycloak-admin.mjs');

test('Keycloak operator uses client credentials on the fixed issuer and confirms username updates',async()=>{
 let username='synthetic-student',tokenCalls=0,updateCalls=0,conflict=false;
 const server=http.createServer(async(req,res)=>{
  if(req.url==='/realms/test/protocol/openid-connect/token'&&req.method==='POST'){
   tokenCalls++;
   let body='';for await(const chunk of req)body+=chunk;
   const form=new URLSearchParams(body);
   assert.equal(form.get('grant_type'),'client_credentials');
   assert.equal(form.get('client_id'),'operator');
   assert.equal(form.get('client_secret'),'synthetic-secret');
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({access_token:'operator-token',expires_in:60}));
   return;
  }
  assert.equal(req.headers.authorization,'Bearer operator-token');
  if(req.url==='/admin/realms/test/users/synthetic-subject'&&req.method==='GET'){
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({id:'synthetic-subject',username}));
   return;
  }
  if(req.url==='/admin/realms/test/users/synthetic-subject'&&req.method==='PUT'){
   updateCalls++;
   if(conflict){res.writeHead(409).end();return;}
   let body='';for await(const chunk of req)body+=chunk;
   const update=JSON.parse(body);
   assert.deepEqual(Object.keys(update),['username']);
   username=update.username;
   res.writeHead(204).end();
   return;
  }
  res.writeHead(404).end();
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const issuer=`http://127.0.0.1:${server.address().port}/realms/test`;
 const admin=createKeycloakAdmin({issuer,clientId:'operator',clientSecret:'synthetic-secret'});
 try{
  assert.deepEqual(await admin.getUser(issuer,'synthetic-subject'),{id:'synthetic-subject',username:'synthetic-student'});
  assert.deepEqual(await admin.setUsername(issuer,'synthetic-subject','synthetic-renamed'),{id:'synthetic-subject',username:'synthetic-renamed'});
  assert.equal(tokenCalls,1,'operator token is cached');
  assert.equal(updateCalls,1);
  conflict=true;
  await assert.rejects(admin.setUsername(issuer,'synthetic-subject','already-taken'),{code:'already-exists'});
  await assert.rejects(admin.getUser(issuer,'..'),{code:'invalid-argument'});
  await assert.rejects(admin.getUser('https://other.invalid/realms/test','synthetic-subject'),{code:'permission-denied'});
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});

test('Keycloak operator refuses non-loopback HTTP issuers',()=>{
 assert.throws(()=>createKeycloakAdmin({issuer:'http://example.test/realms/test',clientId:'operator',clientSecret:'secret'}),/trusted Keycloak issuer/);
});
