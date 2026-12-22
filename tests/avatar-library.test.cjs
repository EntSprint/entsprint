const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {library}=require('../scripts/avatar-publish.cjs');
const {validate}=require('../scripts/avatar-package.cjs');

test('Library persists edits independently and rejects stale writes, path names and embedded data',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'library-'));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const db=library(root);
    const edit={id:'abu',edits:{head:{angle:-3},emotion:'smile'},version:0};
    await db.update('save',edit);
    await assert.rejects(db.update('save',edit));
    await db.update('save',{id:'nick',edits:{'hand-right':{dx:2}},version:1});
    const next=library(root).state;
    assert.deepEqual(next.saved.abu,edit.edits);
    assert.equal(next.versions.length,2);
    for(const bad of [{custom:{}},{abu:{src:'private'}},{nick:{head:'x'}},{abu:{head:{dy:9}}},{abu:{head:{file:0}}}])assert.throws(()=>validate(bad));
});
test('Every public actor raises the wrist above its elbow, opens the palm and returns to rest',async()=>{
    const {choreography}=await import('../avatar-studio/rig.mjs');
    const signatures=new Set();
    for(const species of ['monkey','fox','wolf','leopard','owl']){
        const actor={species,style:'hd'},bone=species==='owl'?'wing-right':'arm-right';
        const samples=Array.from({length:97},(_,i)=>choreography(actor,'wave',i/24));
        for(const f of [samples[0],samples.at(-1)]){
            assert.equal(Math.abs(f.pose[bone])+Math.abs(f.bends[bone])+Math.abs(f.pose['hand-right'])+f.open,0);
        }
        const angles=samples.slice(30,67).map(f=>{
            assert.equal(f.open,1);
            assert(f.pose[bone]<-65 && f.pose[bone]+f.bends[bone]<-120);
            return f.pose['hand-right'];
        });
        signatures.add(JSON.stringify(angles));
    }
    assert.equal(signatures.size,5);
});
