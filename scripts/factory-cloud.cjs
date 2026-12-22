'use strict';
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {digest}=require('./factory-quality.cjs');
const model='@cf/black-forest-labs/flux-2-klein-4b';
const day=()=>new Date().toISOString().slice(0,10);
const tomorrow=()=>Date.parse(day()+'T00:00:00Z')+86400000;
const used=q=>q.state.usage['cf:'+day()]||0;

function config(env) {
    if (env.AVATAR_CF_FREE!=='1' || !/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID||'') ||
        (env.AVATAR_CF_WRANGLER!=='1' && !env.CLOUDFLARE_API_TOKEN?.trim())) return null;
    const n=Number(env.AVATAR_CF_LIMIT??12);
    return {model,limit:Number.isInteger(n)&&n>=0&&n<=48?n:0};
}

const artDirection='Detailed athletic educational game character, head about two fifths of standing height, expressive almond eyes with visible irises, confident smile, fine dark tapered outlines, layered cel shading, textured fur or skin, navy sportswear and detailed sneakers. Avoid chibi proportions, oversized button eyes and flat sticker art.';

function plan(prompt,count) {
    return [
        count?'Preserve the face, fur, silhouette, palette and art style of image 0. Use any other images as design references.':artDirection,
        prompt,
        'Exactly one upright, front-facing, full-body character. Arms hanging slightly away from torso, clear white gaps on both sides and between feet. Entire silhouette within frame with generous margins. Solid pure white background. No shadow, no labels, no watermark.'
    ].join('\n');
}

async function request(prompt,refs) {
    if (!config(process.env)) throw Error('Cloudflare отключён');
    const body=new FormData();
    body.set('prompt',prompt);
    body.set('width','1024');
    body.set('height','1024');
    for (const [i,bytes] of refs.entries()) {
        const image=await sharp(bytes,{limitInputPixels:4194304}).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).png().toBuffer();
        body.set('input_image_'+i,new Blob([image],{type:'image/png'}),'ref'+i+'.png');
    }
    if(process.env.AVATAR_CF_WRANGLER==='1') return viaWrangler(body);
    const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+process.env.CLOUDFLARE_ACCOUNT_ID+'/ai/run/'+model,{
        method:'POST',body,redirect:'error',signal:AbortSignal.timeout(120000),
        headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN}
    });
    if (!response.ok) {
        const errors=(await response.json().catch(()=>null))?.errors;
        const daily=Array.isArray(errors)&&errors.some(e=>e.code===3036);
        return {status:response.status,quota:daily||response.status===429,
            retryAfter:response.headers.get('retry-after'),daily};
    }
    const raw=await response.json();
    return decode((raw.result??raw).image);
}
function decode(image) {
    if (typeof image!=='string'||image.length>16*1024*1024) throw Error('Cloudflare image');
    return {bytes:Buffer.from(image,'base64')};
}

async function viaWrangler(body) {
    const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'gradeup-ai-'));
    const configPath=path.join(dir,'wrangler.json');
    let proxy;
    try {
        fs.writeFileSync(configPath,JSON.stringify({name:'gradeup-factory-preview',
            account_id:process.env.CLOUDFLARE_ACCOUNT_ID,compatibility_date:'2026-06-01',
            ai:{binding:'AI',remote:true}}));
        proxy=await require('wrangler').getPlatformProxy({configPath,persist:false,remoteBindings:true});
        const form=new Response(body);
        const result=await proxy.env.AI.run(model,{multipart:{
            body:form.body,contentType:form.headers.get('content-type')}});
        return decode(result.image);
    } catch(error) {
        if(!proxy) return {setupFailed:true};
        if(error.code===3036 || /^3036:/.test(error.message)) return {quota:true,daily:true};
        throw error;
    } finally {
        await proxy?.dispose().catch(()=>{});
        fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
    }
}

function save(file,data) {
    const tmp=file+'.tmp';
    fs.writeFileSync(tmp,data,{flush:true,mode:0o600});
    fs.renameSync(tmp,file);
}

function retryAt(value) {
    const v=String(value??'').trim();
    const time=/^\d+$/.test(v)?Date.now()+Number(v)*1000:Date.parse(v);
    if(time>8e15) throw Error('Проверьте срок ожидания Cloudflare');
    return Number.isFinite(time)?Math.max(Date.now()+1000,time):0;
}
async function run(q,j,send=request) {
    const refs=[];
    if (j.image) {
        if (j.generator!=='cloud') throw Error('Нужно явно разрешить отправку референса');
        for(let i=0;i<Math.min(3,j.imageCount||1);i++)
            refs.push(fs.readFileSync(path.join(q.dir(j),i?'input-'+(i+1)+'.png':'input.png')));
    }
    const prompt=plan(j.designPrompt||j.prompt,refs.length);
    const key=digest([model,prompt,refs.map(digest)]);
    const dir=path.join(q.root,'concept-cache');
    const file=path.join(dir,key+'.png');
    const output=path.join(q.dir(j),'concept.png');
    function use(data,cache) {
        save(output,data);
        j.concept=digest(data);
        j.generation={model,key,cache,prompt};
        delete j.cloudPending;
        q.cloudHealth=cache?'Кеш проверен':'Изображение получено';
        q.persist();
        return {output};
    }
    if (fs.existsSync(file)&&fs.existsSync(file+'.sha256')) {
        const data=fs.readFileSync(file);
        if (digest(data)===fs.readFileSync(file+'.sha256','utf8')) return use(data,true);
    }
    if(j.cloudPending || q.state.jobs?.some(old=>old.cloudPending && old.cloudKey===key))
        throw Error('Исход запроса Cloudflare неизвестен. Повтор заблокирован до сверки');
    if (!q.config?.cloud) return {message:'Cloudflare не настроен'};
    if (used(q)>=q.config.cloud.limit || q.state.cloudReset>Date.now())
        return {message:'Ожидание доступной квоты Cloudflare',
            wake:Math.max(used(q)>=q.config.cloud.limit?tomorrow():0,q.state.cloudReset||0)};
    if (j.status!=='running') return {};
    const counter='cf:'+day();
    q.state.usage[counter]=(q.state.usage[counter]||0)+1;
    j.cloudKey=key;
    j.cloudPending=true;
    q.persist();
    let result;
    try { result=await send(prompt,refs); }
    catch { result={status:0}; }
    if(result.setupFailed) {
        delete j.cloudPending;
        q.state.usage[counter]--;
        q.persist();
        return {message:'Не удалось подключить Wrangler. Проверьте сеть и вход через wrangler whoami'};
    }
    if (result.quota) {
        delete j.cloudPending;
        const retry=retryAt(result.retryAfter);
        q.state.cloudReset=Math.max(retry,result.daily||!retry?tomorrow():0);
        q.persist();
        return {message:'Cloudflare ограничил запросы до '+new Date(q.state.cloudReset).toLocaleString('ru-RU'),wake:q.state.cloudReset};
    }
    if (result.bytes) {
        let data;
        try {
            data=await require('./factory-queue.cjs').reference('data:image/png;base64,'+result.bytes.toString('base64'));
            const {width,height}=await sharp(data).metadata();
            const {entropy}=await sharp(data).removeAlpha().stats();
            if (Math.min(width,height)<512 || entropy<0.15) throw Error('empty');
        } catch { delete j.cloudPending; return {message:'Cloudflare - повреждённое, слишком маленькое или пустое изображение'}; }
        fs.mkdirSync(dir,{recursive:true});
        save(file,data);
        save(file+'.sha256',digest(data));
        return use(data,false);
    }
    const status=result.status;
    if(!status||status>=500||status===408)
        return {message:'Исход запроса Cloudflare неизвестен. Повтор заблокирован до сверки'};
    delete j.cloudPending;
    q.persist();
    return {message:'Cloudflare HTTP '+status+' - проверьте доступ Workers AI'};
}
module.exports={artDirection,config,model,run,used};
