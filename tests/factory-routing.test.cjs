'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {Queue}=require('../scripts/factory-queue.cjs');
const {config,workflow,generate}=require('../scripts/factory-provider.cjs');

test('Local routing - cannot point at a URL, no cloud nodes or unsolicited reference upload',()=>{
    assert.equal(config({AVATAR_LOCAL_MODEL:'https://example.org/file.safetensors'}),null);
    assert.equal(config({AVATAR_LOCAL_MODEL:'local.safetensors',AVATAR_LOCAL_LIMIT:'invalid'}).limit,0);
    const w=workflow('local.safetensors','Red panda');
    assert.equal(w[1].inputs.ckpt_name,'local.safetensors');
    assert.equal(w[7].class_type,'PreviewImage');
    assert.equal(w[5].inputs.seed,workflow('local.safetensors','Red panda')[5].inputs.seed);
});
test('Quota zero survives restart, unavailable provider falls back without submitting',async()=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'factory-limits-'));
    let q=new Queue(dir);
    try {
        q.config={model:'local.safetensors',limit:0};
        const j=await q.create({prompt:'Котёнок',generator:'comfy',targets:['custom']});
        await q.busy;
        assert.equal(j.status,'waiting');
        assert.ok(j.wake>Date.now());
        await q.close();
        q=new Queue(dir);
        assert.equal(q.job(j.id).status,'waiting');
        q.control({id:j.id,action:'cancel'});
        q.config={model:'local.safetensors',limit:1};
        const task={generator:'auto',status:'running',model:q.config.model};
        task.id=j.id;
        assert.equal(await generate(q,task,async url=>{
            assert.equal(url,'/object_info/CheckpointLoaderSimple');
            throw Error('offline');
        }),null);
        assert.ok(task.fallback);
        assert.deepEqual(q.state.usage,{});
    } finally {
        await q.close();
        fs.rmSync(dir,{recursive:true,force:true});
    }
});
