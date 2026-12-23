import {draw,motions,inspectMotion,choreography} from './rig.mjs';
export const actors=ACTORS,catalog=WARDROBE,tracks=[...motions,'breathe'];
export {inspectMotion};
const root=new URL('.',document.currentScript.src);
const sources=new Map(),variants=new Map();
const defaults={outfit:'hoodie_blue',pants:'jeans_blue',shoes:'sneakers_white',accessory:'none'};
function surface(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c.getContext('2d');
}
async function load(actor){
    const sheet=new Image();sheet.src=new URL(actor.file,root);await sheet.decode();
    const images={};
    for(const {src,w,h,left,top} of actor.layers){
        const ctx=surface(w,h);ctx.drawImage(sheet,left,top,w,h,0,0,w,h);images[src]=ctx.canvas;
    }
    return images;
}
async function overlay(ctx,svg){
    const image=new Image();
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">'+svg+'</svg>');
    await image.decode();ctx.drawImage(image,0,0);
}
export async function fit(species,config={}){
    const actor=actors[species];
    if(!sources.has(species))sources.set(species,load(actor).catch(e=>{sources.delete(species);throw e;}));
    const images={...await sources.get(species)};
    for(const l of actor.layers){
        const group=/^(arm|wing|torso)/.test(l.id)?'outfit':l.id.startsWith('leg')?'pants':l.id.startsWith('foot')?'shoes':null;
        if(!group||!config[group]||config[group]===defaults[group])continue;
        const cacheKey=species+':'+l.src+':'+config[group];
        if(variants.has(cacheKey)){images[l.src]=variants.get(cacheKey);continue;}
        const item=catalog[group][config[group]];
        const ctx=surface(l.w,l.h);ctx.drawImage(images[l.src],0,0);
        const bytes=ctx.getImageData(0,0,l.w,l.h),p=bytes.data;
        const color=item.fabric.slice(1).match(/../g).map(v=>parseInt(v,16));
        const mid=group==='shoes'?205:58;
        for(let k=0;k<p.length;k+=4){
            if(!p[k+3]||p[k]>p[k+2]+12)continue;
            const lum=.25*p[k]+.55*p[k+1]+.2*p[k+2];
            if(lum<17)continue;
            const y=l.y+Math.floor(k/4/l.w);
            const short=(config[group]==='shorts_charcoal'&&y>786)||(config[group]==='tshirt_white'&&l.id!=='torso'&&y>542);
            const tint=short?(fur[species]||actor.palette[2].slice(1).match(/../g).map(v=>parseInt(v,16))):color;
            for(let j=0;j<3;j++)p[k+j]=lum<mid?tint[j]*lum/mid:tint[j]+(255-tint[j])*(lum-mid)/(255-mid);
        }
        ctx.putImageData(bytes,0,0);
        if(l.id==='torso'&&item.trim){
            ctx.globalCompositeOperation='source-atop';ctx.translate(-l.x,-l.y);
            ctx.translate(51,51);ctx.scale(.9,.9);await overlay(ctx,item.trim);
        }
        images[l.src]=ctx.canvas;
        variants.set(cacheKey,ctx.canvas);
    }
    const items=[];
    const acc=catalog.accessory[config.accessory];
    const accKey=species+':'+config.accessory;
    if(acc?.overlay&&!variants.has(accKey)){
        const ctx=surface(512,340);
        const [x,y]=eyes[species]||[512,266];
        ctx.translate(x-256,y-40);ctx.scale(.9,.9);ctx.translate(-533,-246);
        await overlay(ctx,acc.overlay);
        variants.set(accKey,ctx.canvas);
    }
    if(acc?.overlay){
        images.accessory=variants.get(accKey);
        items.push({layers:[{src:'accessory',parent:'head',x:256,y:40,w:512,h:340,z:99}]});
    }
    return {actor,images,items};
}
const eyes={monkey:[542,257],fox:[522,277],wolf:[523,274],leopard:[514,260],owl:[527,269]};
const fur={monkey:[165,84,41],fox:[227,108,29],wolf:[156,160,169],leopard:[223,222,220],owl:[156,91,44]};
// Blend fast arm swings with the resting pose in compact shop previews.
function blend(actor,motion,t){
    if(!/^wild\d+$/.test(actor.species) || !['dance','finish'].includes(motion))return null;
    return {from:choreography(actor,'idle',t),progress:motion==='dance'?.46:.77};
}
export function pose(actor,motion,t){
    const frame=choreography(actor,motion,t);
    const mix=blend(actor,motion,t);
    if(mix){
        const u=mix.progress**2*(3-2*mix.progress);
        for(const group of ['pose','bends'])for(const key in frame[group])
            frame[group][key]=mix.from[group][key]*(1-u)+frame[group][key]*u;
    }
    return frame;
}
export function paint(canvas,model,motion,t,edits=model.actor.edits,portrait=false){
    const {actor,images,items}=model;
    draw(canvas.getContext('2d',{willReadFrequently:true}),actor,images,motion,t,items,edits,blend(actor,motion,t),portrait);
}
const views=new WeakMap();
const actions={'hello':'wave','result-win':'finish','result-nod':'nod','result-encourage':'wave',tap:'dance',bounce:'jump'};
const visible=new Set();
let raf=0;
function tick(now){
    raf=0;
    for(const v of visible){
        if(!v.stage.isConnected){visible.delete(v);continue;}
        if(now-v.last<40)continue;
        v.last=now;
        const {action,mood}=v.stage.dataset;
        if(action!==v.action || mood!==v.mood || v.replay!==v.stage.dataset.replay){
            v.replay=v.stage.dataset.replay;
            v.action=action;
            const changed=mood!==v.mood;
            v.mood=mood;
            if(action || (changed && mood && (mood!=='idle' || v.motion==='think'))){
                v.start=now;
                v.duration=action?Math.max(500,parseFloat(getComputedStyle(v.stage).getPropertyValue('--reaction-duration'))||1450):4000;
                v.motion=actions[action]||(!action&&mood==='scared'?'think':!action&&mood==='idle'?'idle':null)||(mood==='sad'?'wrong':'correct');
            }
        }
        const t=4*(now-v.start)/(v.duration||4000);
        try{paint(v.canvas,v.model,t<4?v.motion:mood==='scared'?'think':'idle',t);}
        catch{v.canvas.remove();visible.delete(v);v.stage.removeAttribute('data-animated');}
    }
    if(visible.size)raf=requestAnimationFrame(tick);
}
const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
        const v=views.get(target);
        if(!v)continue;
        if(isIntersecting)visible.add(v);else visible.delete(v);
    }
    if(!raf&&visible.size)raf=requestAnimationFrame(tick);
});
export async function mount(stage,config,portrait=false){
    const old=views.get(stage);
    visible.delete(old);observer.unobserve(stage);
    old?.canvas.remove();stage.removeAttribute('data-animated');
    if(!config){views.delete(stage);return;}
    const canvas=document.createElement('canvas');
    const v={stage,canvas,last:0,start:performance.now(),motion:'idle'};
    views.set(stage,v);
    try{
        v.model=await fit(config.animal,config);
        if(views.get(stage)!==v)return;
        const still=portrait||stage.classList.contains('mascot-thumbnail-stage');
        canvas.width=canvas.height=still?(portrait?192:512):Math.min(640,Math.max(256,Math.ceil((stage.clientHeight||300)*2)));
        canvas.className='actor-canvas';canvas.setAttribute('aria-hidden','true');
        paint(canvas,v.model,'idle',0,undefined,portrait);
        (portrait?stage:stage.querySelector('.mascot-figure')).append(canvas);
        stage.dataset.animated=config.animal;
        if(!still&&!matchMedia('(prefers-reduced-motion: reduce)').matches)observer.observe(stage);
    }catch{canvas.remove();}
}
