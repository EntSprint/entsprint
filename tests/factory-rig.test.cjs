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
        assert.ok(samples[90].pose['arm-right']+samples[90].bends['arm-right']<-130);
        assert.ok(samples[30].pose['arm-right']<samples[30].bends['arm-right']);
    }
});

test('The ten movement tracks are distinct over a complete loop',async()=>{
    const {choreography,motions}=await import('../avatar-studio/rig.mjs');
    const tracks=motions.map(name=>JSON.stringify(Array.from({length:96},(_,i)=>
        choreography({style:'hd'},name,i/24))));
    assert.equal(new Set(tracks).size,10);
});
