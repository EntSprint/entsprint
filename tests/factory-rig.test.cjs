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
