import {draw} from './factory-wild-motion.mjs';

// Only served by the isolated demo with synthetic profiles.
const params=new URLSearchParams(location.search);
const batch=params.get('batch'), target=params.get('actor');
async function preview() {
    if (!/^[a-f0-9-]+$/.test(batch) || !/^[a-z]+$/.test(target)) return;
    const response=await fetch('/factory/actor/'+batch+'/'+target+'/');
    if (!response.ok) throw Error('Версия недоступна');
    const {actor,id}=await response.json();
    const images={};
    const outfit=new Map();
    if(!actor.wild && actor.style!=='reference') for (const item of actor.items) if(!outfit.has(item.category)) outfit.set(item.category,item);
    const root='/factory/files/'+id+'/'+actor.id+'/';
    const layers=actor.layers.concat(actor.items.flatMap(i=>i.layers));
    await Promise.all(layers.map(async layer=>{
        const image=images[layer.src]=new Image();
        image.src=root+layer.src;
        await image.decode();
    }));
    const picker=document.querySelector('#avatarPage .avatar-picker');
    const panel=document.createElement('section');
    panel.id='factoryFitting';
    const title=document.createElement('h3');
    title.textContent=actor.name+' - примерка без списания монет';
    const grid=document.createElement('div');
    grid.className='avatar-items';
    panel.append(title,grid);
    picker.prepend(panel);
    const buttons=[];
    function update() {
        buttons.forEach((button,i)=>{
            const item=actor.items[i];
            const selected=outfit.get(item.category)===item;
            button.dataset.selected=String(selected);
            button.setAttribute('aria-pressed',String(selected));
        });
    }
    for (const item of actor.items) {
        const button=document.createElement('button');
        button.className='avatar-item';
        const thumb=new Image(76,76);
        thumb.alt='';
        thumb.src=root+item.thumb;
        const label=document.createElement('span');
        label.textContent=item.name+' · '+item.price+' GC';
        button.append(thumb,label);
        button.onclick=()=>{
            if (outfit.get(item.category)===item) outfit.delete(item.category);
            else outfit.set(item.category,item);
            update();
        };
        grid.append(button);
        buttons.push(button);
    }
    update();
    // Keep all original IDs and handlers. Follow the stage even after GradeUp replaces its figure.
    const stages=[...document.querySelectorAll('.mascot-room:not(.mascot-thumbnail-stage)')].map(stage=>{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=512;
        canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
        canvas.setAttribute('aria-label',actor.name);
        stage.querySelector('.mascot-figure').style.visibility='hidden';
        stage.append(canvas);
        return {stage,canvas,ctx:canvas.getContext('2d')};
    });
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function tick(now) {
        for (const entry of stages) {
            const {stage,canvas,ctx}=entry;
            const r=stage.getBoundingClientRect();
            if (!r.width || r.bottom<0 || r.top>innerHeight) continue;
            const {mood,action}=stage.dataset;
            // A hello in GradeUp lasts only 1120 ms. Start on the event and
            // let the entire greeting play, even after data-action clears.
            if(action!==entry.action) {
                entry.action=action;
                if(action==='hello') entry.hello=now;
                else if(action) entry.hello=undefined;
            }
            const greeting=now-entry.hello<4000;
            const motion=greeting?'wave':({finish:'finish',complete:'finish',correct:'correct',
                cheer:'correct',wrong:'wrong',reward:'dance',bounce:'jump','result-nod':'nod'})[action] ||
                ({happy:'correct',sad:'wrong',scared:'think'})[mood] || 'idle';
            if(canvas.dataset.motion!==motion) {
                entry.started=now;
                entry.from=entry.pose;
                canvas.dataset.motion=motion;
            }
            const elapsed=(now-(greeting?entry.hello:entry.started))/1000;
            const blend=entry.from && elapsed<.28 && !reduced.matches ? {from:entry.from,progress:elapsed/.28}:null;
            entry.pose=draw(ctx,actor,images,motion,reduced.matches?(motion==='blink'?.55:1.6):elapsed,[...outfit.values()],actor.edits,blend);
        }
        requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    document.getElementById('welcomeContinueBtn').click();
    const end=performance.now()+15000;
    let sent=false;
    const timer=setInterval(()=>{
        if (window.GradeUpSecurity?.state?.uid) {
            clearInterval(timer);
            document.getElementById('avatarNav').click();
        } else if (!sent && document.getElementById('demoProfileSelect')) {
            sent=true;
            document.getElementById('demoProfileSelect').value='free';
            document.getElementById('loginBtn').click();
        } else if (performance.now()>end) clearInterval(timer);
    },150);
}
preview().catch(error=>{
    const note=document.createElement('p');
    note.textContent='Не удалось открыть примерку - '+error.message;
    document.getElementById('avatarPage').prepend(note);
    console.error(error);
});
