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
    assert.equal(provider.select(q.config,'auto','bear',false),cloud.model);
    assert.equal(provider.config({...env,AVATAR_CF_LIMIT:'99'}).cloud.limit,0);
    assert.ok(!JSON.stringify([q,provider.providers(q)]).includes(env.CLOUDFLARE_API_TOKEN));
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
    for(let i=0;i<3;i++) {
        const result=await cloud.run(q,bad,async()=>{throw Error('sensitive');});
        assert.equal(!!result.wake,i<2);
        assert.ok(!result.message.includes('sensitive'));
    }
});
