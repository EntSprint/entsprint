'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {Queue}=require('../scripts/factory-queue.cjs');

test('Global stop survives restart and missing work in progress is restored by hash',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'factory-recover-'));
    let q=new Queue(root);
    t.after(async()=>{
        await q.close();
        fs.rmSync(root,{recursive:true,force:true});
    });
    q.control({action:'stopAll'});
    const image='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../assets/mascots-hd/owl.png'),'base64');
    const prompt='Для Ника цвета по референсу';
    await assert.rejects(q.create({prompt,images:[image,image]}),/Несколько/);
    const j=await q.create({prompt,image,targets:['nick']});
    await q.busy;
    assert.equal(j.status,'queued');
    assert.deepEqual(j.targets,['nick']);
    const input=path.join(q.dir(j),'input.png');
    const bytes=fs.readFileSync(input);
    fs.writeFileSync(input,'broken');
    j.status='running';
    q.persist();
    await q.close();
    q=new Queue(root);
    await q.busy;
    assert.equal(q.state.stopped,true);
    assert.equal(q.job(j.id).status,'queued');
    q.control({action:'startAll'});
    await q.busy;
    const draft=q.job(j.id);
    assert.deepEqual(fs.readFileSync(input),bytes);
    assert.ok(draft.events.some(e=>e.message.includes('Восстановлен референс')));
    assert.equal(draft.status,'review',draft.error);
    const actor=draft.actors[0];
    const file=path.join(q.dir(j),actor.id,actor.layers[0].src);
    const layer=fs.readFileSync(file);
    draft.status='queued';
    fs.unlinkSync(file);
    q.start();
    await q.busy;
    assert.equal(draft.status,'review',draft.error);
    assert.deepEqual(fs.readFileSync(file),layer);
    assert.ok(fs.existsSync(path.join(root,'backup','queue-0.json')));
});

test('Reuse edits only on the same approved rig, never a different anatomy',()=>{
    const {approvedPose}=require('../scripts/factory-queue.cjs');
    const {digest,manifest}=require('../scripts/factory-quality.cjs');
    const actor={id:'abu',anatomy:{masks:{head:'head1'}},width:1024,height:1024,sources:{master:'a'},
        layers:[{id:'head'}],edits:{head:{px:510,py:320,angle:4}}};
    const active={id:'one',status:'published',actors:[actor]};
    active.digest=digest(manifest(active));
    const preset=approvedPose(active,actor);
    assert.deepEqual(preset,actor.edits);
    preset.head.angle=-3;
    assert.equal(actor.edits.head.angle,4);
    assert.equal(approvedPose({...active,status:'review'},actor),undefined);
    assert.equal(approvedPose(active,{...actor,anatomy:{masks:{head:'other'}}}),undefined);
    assert.equal(approvedPose(active,{...actor,id:'custom'}),undefined);
    actor.edits.head.angle=7;
    assert.equal(approvedPose(active,actor),undefined);
});

test('A saved waiting job wakes after restart and preserves Retry-After on pause',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'gradeup-wake-'));
    let q=new Queue(root);
    t.after(async()=>{await q.close();fs.rmSync(root,{recursive:true,force:true})});
    q.control({action:'stopAll'});
    const j=await q.create({prompt:'Кивок Абу'});
    j.status='waiting'; j.wake=Date.now()+60000;
    q.control({id:j.id,action:'pause'});
    q.control({id:j.id,action:'resume'});
    assert.equal(j.status,'waiting');
    j.wake=Date.now()-1;
    q.persist();
    await q.close();
    q=new Queue(root);
    await q.busy;
    q.control({action:'startAll'});
    await q.busy;
    assert.equal(q.job(j.id).status,'review',q.job(j.id).error);
    assert.equal(q.state.active,null);
});
