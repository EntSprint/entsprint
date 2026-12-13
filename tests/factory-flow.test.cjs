'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {once}=require('node:events');
const {Queue,reference}=require('../scripts/factory-queue.cjs');
const {browser}=require('../scripts/factory-quality.cjs');
const {createServer}=require('../scripts/serve-avatar-factory.cjs');

function temp(t) {
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'gradeup-flow-'));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5}));
    return root;
}

test('Factory - real GradeUp, reactions, all five, duplicate suppression and safe local releases',async t=>{
    const root=temp(t);
    const server=createServer({root});
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const origin='http://127.0.0.1:'+server.address().port;
    const q=server.queue;
    let b;
    try {
        const j=await q.create({prompt:'Создай зимнюю коллекцию для всех'});
        await q.busy;
        assert.equal(j.status,'review',j.error);
        assert.equal(j.actors.length,5);
        assert.ok(j.actors.every(a=>a.items.length>=3));
        assert.equal((await q.create(j)).id,j.id);
        assert.equal((await fetch(origin+'/factory/approve',{method:'POST'})).status,403);
        await assert.rejects(q.release({id:j.id,digest:'stale'}));
        assert.equal(q.state.active,null);
        await q.release(j);
        const zip=await fetch(origin+'/factory/export/'+j.id);
        assert.equal(zip.status,200);
        const bytes=Buffer.from(await zip.arrayBuffer());
        assert.ok(bytes.includes(Buffer.from('manifest.json')) && !bytes.includes(Buffer.from('input.png')));
        b=await browser();
        const page=await b.newPage({viewport:{width:390,height:875}});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(origin+'/factory/preview/active/abu/');
        const canvas=page.locator('.mascot-preview-stage canvas');
        await canvas.waitFor({timeout:20000}).catch(async e=>{throw Error(e.message+' '+errors+' '+(await page.locator('body').innerText()).slice(0,300));});
        assert.equal(await page.locator('#factoryFitting button').count(),j.actors[0].items.length);
        const wallet=await page.locator('#avatarCoinBalance').textContent();
        await page.locator('#factoryFitting button').first().click();
        assert.equal(await page.locator('#avatarCoinBalance').textContent(),wallet);
        for (const [mood,expected] of [['happy','correct'],['sad','wrong']]) {
            await page.locator('#avatarMoods [data-mood="'+mood+'"]').click();
            await page.waitForFunction(m=>document.querySelector('.mascot-preview-stage canvas').dataset.motion===m,expected,{timeout:3000});
        }
        assert.deepEqual(errors,[]);
        await b.close();
        b=null;
        const next=await q.create(j,j,{target:'abu',edits:{head:{px:512,py:340,angle:3}}});
        await q.busy;
        assert.equal(next.status,'review',next.error);
        const a=next.actors[0];
        const f=path.join(q.dir(next),a.id,a.layers[0].src);
        const original=fs.readFileSync(f);
        fs.writeFileSync(f,'broken');
        await assert.rejects(q.release(next),/SHA-256/);
        assert.equal(q.state.active,j.id);
        fs.writeFileSync(f,original);
        await q.release(next);
        assert.equal(q.state.active,next.id);
        await q.release(next,true);
        assert.equal(q.state.active,j.id);
    } finally {
        await b?.close();
        await new Promise(resolve=>server.close(resolve));
    }
});

test('Factory - persisted queue, input validation, text and image concepts',async t=>{
    const root=temp(t);
    let q=new Queue(root);
    try {
        await assert.rejects(reference('data:image/png;base64,AAAA'));
        const p=await q.create({prompt:'Новая красная панда',targets:['custom']});
        q.control({id:p.id,action:'pause'});
        const j=await q.create({prompt:'Абу'});
        q.control({id:j.id,action:'cancel'});
        await q.close();
        q=new Queue(root);
        assert.equal(q.job(j.id).status,'cancelled');
        assert.equal(q.job(p.id).status,'paused');
        q.control({id:p.id,action:'resume'});
        await q.busy;
        const panda=q.job(p.id);
        assert.equal(panda.status,'review',panda.error);
        assert.equal(panda.actors[0].species,'red-panda');
        const image='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../assets/mascots-hd/owl.png'),'base64');
        const owl=await q.create({prompt:'Школьная форма',image});
        await q.busy;
        assert.equal(owl.status,'review',owl.error);
        assert.ok(owl.actors[0].layers.some(l=>l.id==='wing-left'));
    } finally {await q.close();}
});
