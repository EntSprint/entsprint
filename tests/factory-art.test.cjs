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

test('Separated front pose - infer shoulder, wrist, hip and ankle chains from the matte',async t=>{
    const dir=scratch(t), image=path.join(dir,'stand.png');
    const bytes=Buffer.from(`<svg width="500" height="700">
        <rect width="500" height="700" fill="white"/>
        <g fill="teal">
        <circle cx="250" cy="145" r="120"/>
        <rect x="180" y="240" width="140" height="225"/>
        <rect x="110" y="265" width="280" height="45"/>
        <rect x="110" y="300" width="45" height="150"/>
        <rect x="345" y="300" width="45" height="150"/>
        <rect x="180" y="460" width="58" height="195"/>
        <rect x="262" y="460" width="58" height="195"/>
        </g></svg>`);
    await sharp(bytes).png().toFile(image);
    const actor=await buildActor({id:'custom',image,dir});
    assert.equal(actor.anatomy.method,'silhouette-gaps');
    assert.equal(actor.anatomy.chains.length,4);
    assert.equal(actor.layers.length,10);
    const arm=actor.layers.find(l=>l.id==='arm-right');
    const hand=actor.layers.find(l=>l.id==='hand-right');
    assert.ok(arm.py<hand.py && arm.y+arm.h>=hand.y);
    assert.equal(hand.parent,arm.id);
    assert.ok(arm.px>512 && hand.px>arm.px);
    assert.equal(actor.anatomy.masks[hand.id],hand.sha256);
});

test('Front view blink requires paired compact dark marks',()=>{
    const {findEyes}=require('../scripts/factory-silhouette.cjs');
    const pixels=Buffer.alloc(1024*1024*4,255);
    const box={x:256,y:100,w:512,h:320};
    function mark(cx) {
        for(let i=-26;i<26;i++) for(let j=-30;j<30;j++)
            pixels.writeUInt32LE(0xff181818,4*((300+j)*1024+cx+i));
    }
    mark(420);
    assert.equal(findEyes(pixels,box),undefined);
    mark(604);
    assert.equal(findEyes(pixels,box).length,2);
});

test('Diego moves his paw without the side of the trousers',async t=>{
    const actor=await buildActor({id:'diego',dir:scratch(t)});
    const paw=actor.layers.find(l=>l.id==='hand-right');
    assert.ok(paw.x>=664 && paw.y+paw.h<782 && paw.w>70 && paw.h>85);
});
test('Local bear and rabbit have their own anatomy and different ears',async t=>{
    const heads=[];
    for(const [prompt,species] of [['Медвежонок','bear'],['Зайчонок','rabbit']]){
        const actor=await buildActor({id:'custom',prompt,dir:scratch(t)});
        assert.equal(actor.species,species);
        assert.equal(actor.anatomy.chains.length,4);
        heads.push(actor.anatomy.masks.head);
    }
    assert.notEqual(...heads);
});

test('Border matte tolerates one obstructed corner',async t=>{
    const dir=scratch(t),image=path.join(dir,'input.png');
    const svg=Buffer.from('<svg width="320" height="320"><rect width="320" height="320" fill="white"/><path fill="navy" d="M0 0 H96 V70 H0 Z M90 90 H225 V260 H90 Z"/></svg>');
    await sharp(svg).png().toFile(image);
    const actor=await buildActor({id:'custom',image,dir});
    assert.equal(actor.layers[0].origin,'matte');
});

test('Default HD portraits stay close to the GradeUp masters in head and eye scale',async t=>{
    const dir=scratch(t);
    const nick=await buildActor({id:'nick',dir});
    const part=(a,id)=>a.layers.find(l=>l.id===id);
    for(const prompt of ['Красная панда','Бегемот','Медвежонок','Зайчонок','Котёнок','Енот']){
        const actor=await buildActor({id:'custom',prompt,dir,variant:1});
        assert.equal(actor.style,'hd');
        assert.ok(Math.abs(part(actor,'head').w-part(nick,'head').w)<32,prompt);
        assert.ok(part(actor,'face-blink').w<=part(nick,'face-blink').w*1.06,prompt);
        assert.ok(Math.abs(part(actor,'head').px-534)<=1,prompt);
    }
});
