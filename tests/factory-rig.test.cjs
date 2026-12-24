'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

test('Wave starts and ends at rest with distinct upper arm, elbow and wrist motion',async()=>{
    const {choreography}=await import('../avatar-studio/rig.mjs');
    for(const style of ['hd','studio','vector-flat']) {
        const samples=Array.from({length:241},(_,i)=>choreography({style},'wave',i/60));
        for(const take of [f=>f.pose['arm-right'],f=>f.bends['arm-right'],f=>f.pose['hand-right']]) {
            const a=samples.map(take);
            assert.ok(Math.abs(a[0])<.01 && Math.abs(a.at(-1))<.01);
            assert.ok(a.slice(90,156).every((v,i)=>Math.abs(v-a[89+i])<4));
            assert.ok(Math.max(...a)-Math.min(...a)>24);
        }
        const angle=samples[90].pose['arm-right']+samples[90].bends['arm-right'];
        if(style==='studio') assert.ok(angle < -110 && angle > -120, 'Keep the wrist clear of Abu’s ear');
        else assert.ok(angle < -130);
        assert.ok(samples[30].pose['arm-right']<samples[30].bends['arm-right']);
    }
});

test('The ten movement tracks are distinct over a complete loop',async()=>{
    const {choreography,motions}=await import('../avatar-studio/rig.mjs');
    const tracks=motions.map(name=>JSON.stringify(Array.from({length:96},(_,i)=>
        choreography({style:'hd'},name,i/24))));
    assert.equal(new Set(tracks).size,10);
});

test('Gesture changes share a neutral loop boundary and blink is eased', async()=>{
    const {choreography,motions}=await import('../avatar-studio/rig.mjs');
    const actor={style:'studio'};
    const rest=choreography(actor,'idle',0);
    for(const motion of motions) for(const t of [0,4]){
        const f=choreography(actor,motion,t);
        for(const field of ['pose','bends']) for(const key in f[field])
            assert.ok(Math.abs(rest[field][key]-f[field][key])<1e-6,motion+' '+key);
    }
    assert.equal(choreography(actor,'blink',.55).blink,1);
    assert.ok(choreography(actor,'blink',.45).blink>0 && choreography(actor,'blink',.45).blink<1);
});

test('Russian text selects named characters and moves, without partial name collisions',async()=>{
    const {intent}=await import('../avatar-studio/factory-intent.mjs');
    assert.deepEqual(intent('Приветствие для Ника и Акелы'),{targets:['nick','akela'],motion:'wave'});
    assert.deepEqual(intent('Прыжок для Букли'),{targets:['buklya'],motion:'jump'});
    assert.deepEqual(intent('дневник, неверный ответ'),{targets:[],motion:'wrong'});
    assert.equal(intent('Все танцуют').targets.length,5);
});

test('Custom wave follows the rest angle and lifts an open paw above the elbow',async()=>{
    const {choreography}=await import('../avatar-studio/rig.mjs');
    for(const [style,dx,dy] of [['hd',50,149],['vector-flat',98,149],['vector',98,149]]){
        const actor={style,palette:['#482432'],layers:[
            {id:'arm-right',px:640,py:480},
            {id:'hand-right',px:640+dx,py:480+dy,parent:'arm-right'}
        ]};
        const rest=Math.atan2(dy,dx)*180/Math.PI;
        const swings=[];
        for(let i=0;i<=240;i++){
            const f=choreography(actor,'wave',i/60);
            if(i===0 || i===240) assert.equal(f.open,0);
            if(i<72 || i>168) continue;
            const upper=rest+f.pose['arm-right'];
            const lower=upper+f.bends['arm-right'];
            assert.equal(f.open,1);
            assert.ok(upper<0 && lower<-45 && lower>-75);
            swings.push(f.pose['hand-right']);
        }
        assert.ok(Math.max(...swings)-Math.min(...swings)>25);
    }
});

test('Generated characters hold a level head through the idle and blink loops',async()=>{
    const {choreography}=await import('../avatar-studio/rig.mjs');
    for(const species of ['hippo','red-panda','rabbit','cat','bear','raccoon']){
        const actor={id:'custom',style:'hd',palette:['#482432'],species,tempo:1.1};
        for(const motion of ['idle','blink','breathe']) for(let i=0;i<80;i++){
            const {pose}=choreography(actor,motion,i/20);
            assert.equal(pose.head,0);
            assert.equal(pose.torso,0);
            if(species==='hippo') assert.equal(pose.muzzle,0);
        }
        assert.ok(Math.abs(choreography(actor,'nod',.25).pose.head)>1);
    }
});

test('HD eyelids cover the iris with opaque pixels during a blink',async t=>{
    const {browser,rigPath}=require('../scripts/factory-quality.cjs');
    const b=await browser();
    t.after(()=>b.close());
    const page=await b.newPage();
    await page.addScriptTag({content:require('esbuild').buildSync({entryPoints:[rigPath],bundle:true,format:'iife',globalName:'Rig',write:false}).outputFiles[0].text});
    const counts=await page.evaluate(()=>{
        const c=document.createElement('canvas');
        c.width=c.height=1024;
        const ctx=c.getContext('2d',{willReadFrequently:true});
        const layer={id:'face-blink',x:418,y:207,w:232,h:58,px:534,py:409,src:'lid',parent:'head'};
        const actor={id:'custom',species:'hippo',style:'hd',palette:['#423454','#fff1d0','#817783','#b5afff'],width:1024,height:1024,layers:[layer]};
        const lid=document.createElement('canvas');
        lid.width=232;lid.height=58;
        lid.getContext('2d').fillRect(0,0,232,58);
        return [.45,.55].map(time=>{
            Rig.draw(ctx,actor,{lid},'blink',time);
            const alpha=ctx.getImageData(400,240,270,85).data.filter((v,k)=>k%4===3);
            return alpha.filter(v=>v===255).length;
        });
    });
    assert.ok(counts[0]>500 && counts[1]>counts[0] && counts[1]>5000,counts.join(','));
});

test('Generated characters keep distinct resting poses and use both paws during actions',async()=>{
    const {choreography}=await import('../avatar-studio/rig.mjs');
    const actor={id:'custom',style:'hd',species:'cat',palette:['#482432'],
        layers:[{id:'hand-left',parent:'arm-left'}]};
    const poses=new Set();
    for(let variant=1;variant<=8;variant++){
        const sample=(motion,t)=>choreography({...actor,variant},motion,t).pose;
        const idle=sample('idle',0);
        poses.add([idle['arm-left'],idle['arm-right']].join());
        for(const motion of ['correct','wrong','dance','finish','jump','wave','think']){
            for(const arm of ['arm-left','arm-right']){
                for(const t of [0,4]) assert.ok(Math.abs(sample(motion,t)[arm]-idle[arm])<.01,motion);
                assert.ok([.5,1.25,2].some(t=>Math.abs(sample(motion,t)[arm]-idle[arm])>1),motion);
            }
        }
    }
    assert.equal(poses.size,8);
});

test('Wild collection returns to its stance and distinguishes mistakes from success',async()=>{
    const {motions}=await import('../avatar-studio/rig.mjs');
    const {wildPose}=await import('../avatar-studio/factory-wild-motion.mjs');
    for(let variant=1;variant<=100;variant++){
        const actor={species:'wild'+variant,style:'vector',variant};
        const at=(motion,t)=>wildPose(actor,motion,t);
        const idle=at('idle',0);
        for(const motion of motions){
            for(const t of [0,4]){
                const frame=at(motion,t);
                for(const group of ['pose','bends']) for(const id in idle[group])
                    assert.ok(Math.abs(frame[group][id]-idle[group][id])<1e-6,actor.species+' '+motion+' '+id);
            }
        }
        assert.equal(at('wrong',2).support,1);
        assert.equal(at('wrong',2).happy,0);
        assert.equal(at('correct',2).happy,1);
        assert.equal(at('wave',2).open,1);
        assert.equal(at('finish',2).dy,-39);
    }
});

test('Wild collection has distinct species, tiered prices and personal reactions',async()=>{
    const {roster}=require('../scripts/factory-illustrated.cjs');
    const {character}=require('../scripts/factory-prices.cjs');
    const {wildPose}=await import('../avatar-studio/factory-wild-motion.mjs');
    const names=new Set(),prices=new Set(),stances=new Set();
    const performances={idle:new Set(),correct:new Set(),wrong:new Set()};
    for(const [index,row] of roster.entries()){
        const [name,,feature,level,family]=row;
        const tier=Number(level),style=Number(family);
        names.add(name);
        const actor={species:'wild'+(index+1),style:'illustrated',wild:{tier,style,feature}};
        prices.add(character(actor));
        const neutral=wildPose(actor,'idle',0);
        if(tier>1){
            const key=[neutral.pose['arm-left'],neutral.pose['arm-right'],neutral.bends['arm-right']].join();
            assert(!stances.has(key),row[0]);
            stances.add(key);
        }
        for(const [motion,seen] of Object.entries(performances)){
            const frames=Array.from({length:33},(_,i)=>wildPose(actor,motion,i/8));
            for(const key of ['pose','bends']){
                for(const part of Object.keys(neutral[key])){
                    for(const f of [frames[0],frames.at(-1)])
                        assert.ok(Math.abs(f[key][part]-neutral[key][part])<1e-6,row[0]+' '+motion);
                }
            }
            const body=frames.map(f=>[f.pose.head-neutral.pose.head,f.pose.torso,f.breath,f.bends['arm-left'],f.dy]
                .map(v=>Math.round(100*v)));
            seen.add(JSON.stringify(body));
        }
    }
    assert.equal(names.size,100);
    assert.deepEqual([...prices].sort((a,b)=>a-b),[75,150,250,400]);
    for(const [motion,seen] of Object.entries(performances))assert.equal(seen.size,100,motion);
});

test('Illustrated previews check eye anchors and wrist attachment before rendering',async()=>{
    const {inspectMotion}=await import('../scripts/factory-illustrated-check.mjs');
    const actor={style:'illustrated',name:'Рысь',layers:[{id:'head',parent:'torso'}],
        wild:{eyes:[40,80,135,8,9,0]}};
    assert.throws(()=>inspectMotion(null,actor),/положение глаз/);
    actor.wild.eyes[2]=60;
    assert.throws(()=>inspectMotion(null,actor),/кисти/);
});

test('100 tailored outfits and 100 individual four-second clips per movement',async()=>{
    const {roster,costume}=require('../scripts/factory-illustrated.cjs');
    const {frameSheet}=await import('../avatar-studio/factory-wild-motion.mjs');
    const {motions}=await import('../avatar-studio/rig.mjs');
    assert.equal(new Set(roster.map((_,i)=>costume(i+1).join('-'))).size,100);
    const seen=new Map(motions.map(key=>[key,new Set()]));
    for(const [i,[name,,feature,level,family]] of roster.entries()){
        const actor={style:'illustrated',species:'wild'+(i+1),wild:{feature,tier:+level,style:+family}};
        const sheet=frameSheet(actor);
        assert.equal(sheet.fps,24);
        assert.equal(sheet.frameCount,96);
        for(const key of motions){
            const frames=sheet.motions[key];
            assert.equal(frames.length,sheet.frameCount);
            const body=frames.map(f=>[f.pose.head,f.pose.torso,f.pose['arm-left'],f.pose['arm-right'],
                f.bends['arm-left'],f.bends['arm-right'],f.dy,f.blink]);
            const baseline=body[0];
            const signature=body.map(p=>p.map((v,n)=>Math.round((v-baseline[n])*100)).join()).join('|');
            assert(!signature.includes('NaN'),name);
            assert(!seen.get(key).has(signature),name+' '+key);
            seen.get(key).add(signature);
            for(const part of ['pose','bends']){
                for(const [joint,value] of Object.entries(frames[0][part])){
                    assert(Math.abs(sheet.motions.idle[0][part][joint]-value)<1e-6,name+' '+joint);
                    assert(Math.abs(frames.at(-1)[part][joint]-value)<4,name+' seam '+joint);
                }
            }
        }
    }
});
