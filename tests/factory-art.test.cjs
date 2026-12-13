'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const sharp=require('sharp');
const {buildActor}=require('../scripts/factory-art.cjs');

sharp.cache(false);
sharp.concurrency(1);
function scratch(t) {
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gradeup-art-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}));
    return dir;
}

const base=path.resolve(__dirname,'../.private/avatar-studio/sources/monkey/all/base');
test('Studio Abu - original alpha gap is bridged in the derivative, master silhouette preserved',
    {skip:!fs.existsSync(path.join(base,'body-reference.png'))},async t=>{
        const dir=scratch(t);
        const originalFile=path.join(base,'tail.png');
        const original=fs.readFileSync(originalFile);
        const actor=await buildActor({id:'abu',dir});
        assert.equal(actor.style,'studio');
        assert.ok(actor.silhouetteIoU>.99);
        const tail=actor.layers.find(l=>l.id==='tail');
        const missing=await sharp(original).extract({left:295,top:590,width:1458,height:1458})
            .resize(1024).extractChannel('alpha').raw().toBuffer();
        const restored=await sharp(path.join(dir,tail.src)).extractChannel('alpha').raw().toBuffer();
        // Inside the wrist occlusion, along the registered tail centerline.
        for(let x=677;x<=686;x++) {
            const y=555-Math.round((x-677)*.8);
            assert.equal(missing[y*1024+x],0);
            assert.ok(restored[(y-tail.y)*tail.w+x-tail.x]>230);
        }
        assert.deepEqual(fs.readFileSync(originalFile),original);
    });

test('Custom upload - foreground with similar interior color survives border matting',async t=>{
    const dir=scratch(t);
    const image=path.join(dir,'input.png');
    const patch=Buffer.from('<svg width="240" height="160"><rect width="240" height="160" fill="white"/><rect x="40" y="40" width="160" height="80" fill="none" stroke="navy" stroke-width="8"/></svg>');
    await sharp(patch).png().toFile(image);
    const actor=await buildActor({id:'custom',image,dir});
    const [body]=actor.layers;
    assert.equal(body.origin,'matte');
    assert.equal(actor.style,'reference');
    assert.ok(Math.abs(body.w/body.h-168/88)<.06);
    const alpha=await sharp(path.join(dir,body.src)).extractChannel('alpha').raw().toBuffer();
    assert.equal(alpha[Math.floor(body.h/2)*body.w+Math.floor(body.w/2)],255);
    assert.ok(actor.warnings.length);
});

test('Procedural concepts - differentiated species, style and connected joints',async t=>{
    const dir=scratch(t);
    const cat=await buildActor({id:'custom',prompt:'векторный котёнок',dir});
    const raccoon=await buildActor({id:'custom',prompt:'енот',dir});
    assert.equal(cat.style,'vector-flat');
    assert.equal(cat.species,'cat');
    assert.equal(raccoon.species,'raccoon');
    const head=actor=>actor.layers.find(l=>l.id==='head');
    assert.notEqual(head(cat).sha256,head(raccoon).sha256);
    for(const layer of raccoon.layers) {
        if(layer.id!=='torso') assert.ok(raccoon.layers.some(l=>l.id===layer.parent));
        assert.ok(layer.x>=0 && layer.y>=0 && layer.x+layer.w<=1024 && layer.y+layer.h<=1024);
    }
});
