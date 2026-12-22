'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {randomUUID}=require('node:crypto');
const {Queue}=require('../scripts/factory-queue.cjs');
const {prices,character}=require('../scripts/factory-prices.cjs');
const {plan}=require('../scripts/factory-clothes.cjs');

test('New hippos differ, replay and dressing keep the same identity',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'hippo-'));
    const q=new Queue(root);
    t.after(async()=>{await q.close();fs.rmSync(root,{recursive:true,force:true,maxRetries:4});});
    q.config={cloud:{limit:0}};
    const input={prompt:'Создай бегемота',creationId:randomUUID()};
    const a=await q.create(input);
    assert.equal(a.model,null);
    assert.equal((await q.create(input)).id,a.id);
    const b=await q.create({...input,creationId:randomUUID()});
    await q.busy;
    for(const j of [a,b]){
        assert.equal(j.status,'review',j.error);
        const actor=j.actors[0];
        assert.equal(actor.species,'hippo');
        assert.equal(character(actor),375);
        assert.ok(actor.anatomy.masks['ear-right'] && actor.anatomy.masks.muzzle);
    }
    assert.notEqual(a.actors[0].anatomy.masks.head,b.actors[0].anatomy.masks.head);
    const dressed=await q.create({prompt:'Красная куртка',baseJob:a.id,generator:'vector'});
    await q.busy;
    assert.equal(dressed.status,'review',dressed.error);
    assert.equal(dressed.actors[0].variant,a.variant);
    assert.deepEqual(dressed.actors[0].anatomy,a.actors[0].anatomy);
    const {choreography}=await import('../avatar-studio/rig.mjs');
    const wave=choreography(a.actors[0],'wave',1.28);
    assert.ok(Math.abs(wave.pose['ear-right'])>1 && wave.open===1);
    assert.notDeepEqual(wave,choreography(b.actors[0],'wave',1.28));
});

test('Synthetic purchases use displayed prices once, without changing the live price table',async t=>{
    const live=require('../functions/catalog.cjs').prices;
    for(const [id,n] of Object.entries(live)){
        if(!n) assert.equal(prices[id],0);
        else if(id!=='observatory') assert.ok(prices[id]>n);
    }
    const jacket=s=>plan(s).find(i=>i.type==='jacket').price;
    assert.ok(jacket('Куртка') < jacket('Куртка в полоску'));
    assert.ok(jacket('Куртка в полоску') < jacket('Куртка в полоску с золотыми деталями'));
    const {createDemo}=await import('../scripts/serve-demo.mjs');
    const demo=await createDemo();
    t.after(()=>demo.close());
    await new Promise(resolve=>demo.server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+demo.server.address().port;
    const html=await (await fetch(origin)).text();
    for(const [id,n] of Object.entries(prices)) assert.ok(html.includes(id+': { name: "') &&
        html.split(id+': { name: "')[1].split('}')[0].includes('price: '+n),id);
    const {token}=await (await fetch(origin+'/demo-session/free',{method:'POST',headers:{origin}})).json();
    async function buy(item,operationId=randomUUID()){
        const res=await fetch(origin+'/api',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},
            body:JSON.stringify({action:'purchase',payload:{operationId,item}})});
        return res.json();
    }
    const replay=randomUUID();
    for(let i=0;i<2;i++){
        const {result,error}=await buy('wolf',replay);
        assert.equal(error,undefined);
        assert.equal(result.wallet.coins,250-prices.wolf);
        assert.equal(result.wallet.coinPurchases.wolf.price,prices.wolf);
    }
    await new Promise(resolve=>setTimeout(resolve,550));
    assert.equal((await buy('crown')).error.code,'failed-precondition');
    assert.equal(live.wolf,100);
});
