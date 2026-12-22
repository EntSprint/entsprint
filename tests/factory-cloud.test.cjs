'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const cloud=require('../scripts/factory-cloud.cjs');
const provider=require('../scripts/factory-provider.cjs');
const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'unit-test-marker',AVATAR_CF_FREE:'1'};
function fixture(t) {
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'cf-tests-'));
    t.after(()=>fs.rmSync(root,{force:true,recursive:true}));
    const q={root,dir:()=>root,persist(){},config:provider.config(env),state:{usage:{}}};
    const j={generator:'cloud',status:'running',prompt:'bear',model:cloud.model};
    return {q,j};
}
test('Cloud is opt-in, no automatic uploads, no credentials in state',t=>{
    const {q}=fixture(t);
    assert.equal(provider.config({...env,AVATAR_CF_FREE:'0'}),null);
    assert.equal(provider.select(q.config,'auto','fox',true),null);
    assert.equal(provider.select(q.config,'cloud','fox',true),cloud.model);
    assert.equal(provider.select(q.config,'auto','bear',false),null);
    assert.equal(provider.select(q.config,'auto','giraffe',false),cloud.model);
    assert.equal(provider.config({...env,AVATAR_CF_LIMIT:'99'}).cloud.limit,0);
    assert.ok(!JSON.stringify([q,provider.providers(q)]).includes(env.CLOUDFLARE_API_TOKEN));
});
test('Wrangler requires Free opt-in and setup failures do not consume inference quota',async t=>{
    const settings={...env,CLOUDFLARE_API_TOKEN:'',AVATAR_CF_WRANGLER:'1'};
    assert.equal(cloud.config({...settings,AVATAR_CF_FREE:'0'}),null);
    assert.equal(cloud.config(settings).model,cloud.model);
    const {q,j}=fixture(t);
    let pending;
    q.persist=()=>{pending=j.cloudPending;};
    assert.match((await cloud.run(q,j,async()=>({setupFailed:true}))).message,/Wrangler/);
    assert.equal(pending,undefined);
    assert.equal(cloud.used(q),0);
    await cloud.run(q,j,async()=>({status:401}));
    assert.equal(pending,undefined);
});
test('Cloud quota defers every pending generation sharing the account',async t=>{
    const {q,j}=fixture(t);
    let calls=0;
    const quota=async()=>{calls++;return {quota:true};};
    const result=await cloud.run(q,j,quota);
    assert.ok(result.wake>Date.now());
    assert.equal((await cloud.run(q,{...j,prompt:'fox'},quota)).wake,result.wake);
    assert.equal(calls,1);
    assert.equal(cloud.used(q),1);
});
test('Fixture transport validates image, caches successful bytes and isolates failures',async t=>{
    const {q,j}=fixture(t);
    const bytes=await require('sharp')(path.resolve(__dirname,'../assets/mascots-hd/monkey.webp')).resize(512,512).png().toBuffer();
    let calls=0;
    const transport=async()=>{calls++;return {bytes};};
    await cloud.run(q,j,transport);
    assert.equal(j.generation.cache,false);
    const copy={...j};
    await cloud.run(q,copy,transport);
    assert.equal(copy.generation.cache,true);
    assert.equal(calls,1);
    const bad={...j,prompt:'fox'};
    assert.match((await cloud.run(q,bad,async()=>({bytes:Buffer.from('invalid')}))).message,/повреждённое/);
    const result=await cloud.run(q,bad,async()=>{throw Error('sensitive');});
    assert.ok(!result.wake && bad.cloudPending);
    assert.ok(!result.message.includes('sensitive'));
    await assert.rejects(cloud.run(q,bad,transport),/заблокирован/);
    assert.equal(calls,1);
});

test('Retry-After applies across jobs, longer daily limits win and 402 is not retried',async t=>{
    const {q,j}=fixture(t);
    let count=0;
    const result=await cloud.run(q,j,async()=>({status:429,quota:true,retryAfter:'90'}));
    assert.ok(result.wake>Date.now()+85000 && result.wake<=Date.now()+90000);
    assert.equal((await cloud.run(q,{...j,prompt:'next'},async()=>{count++})).wake,result.wake);
    assert.equal(count,0);
    q.state.cloudReset=0;
    const later=new Date(Date.now()+48*3600000).toUTCString();
    const daily=await cloud.run(q,j,async()=>({status:429,quota:true,daily:true,retryAfter:later}));
    assert.equal(daily.wake,Date.parse(later));
    q.state.cloudReset=0;
    const payment=await cloud.run(q,j,async()=>({status:402}));
    assert.equal(payment.wake,undefined);
    assert.match(payment.message,/402/);
});

test('Lost POST response blocks automatic and copied jobs across restart',async t=>{
    const {q,j}=fixture(t);
    q.state.jobs=[j];
    const result=await cloud.run(q,j,async()=>({status:502}));
    assert.equal(result.wake,undefined);
    const restored={...q,state:JSON.parse(JSON.stringify(q.state))};
    const duplicate={prompt:j.prompt,generator:'cloud',status:'running'};
    await assert.rejects(cloud.run(restored,duplicate,async()=>assert.fail()),/заблокирован/);
    assert.equal(cloud.used(q),1);
});
