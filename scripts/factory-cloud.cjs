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
        !env.CLOUDFLARE_API_TOKEN?.trim()) return null;
    const n=Number(env.AVATAR_CF_LIMIT??12);
    return {model,limit:Number.isInteger(n)&&n>=0&&n<=48?n:0};
}

function plan(prompt,count) {
    return [
        count?'Preserve the face, fur, silhouette, palette and art style of image 0. Use any other images as design references.':'Create a distinctive, charming educational game mascot.',
        prompt,
        'Exactly one upright, front-facing, full-body character, large head. Arms hanging slightly away from torso, clear white gaps on both sides and between feet. Entire silhouette within frame with generous margins. Solid pure white background. No shadow, no labels, no watermark.'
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
    const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+process.env.CLOUDFLARE_ACCOUNT_ID+'/ai/run/'+model,{
        method:'POST',body,redirect:'error',signal:AbortSignal.timeout(120000),
        headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN}
    });
    if (!response.ok) {
        const quota=response.status===429 || response.status===402 ||
            (await response.json().catch(()=>null))?.errors?.some(e=>e.code===3036);
        return {status:response.status,quota};
    }
    const raw=await response.json();
    const image=(raw.result??raw).image;
    if (typeof image!=='string'||image.length>16*1024*1024) throw Error('Cloudflare image');
    return {bytes:Buffer.from(image,'base64')};
}

function save(file,data) {
    const tmp=file+'.tmp';
    fs.writeFileSync(tmp,data,{flush:true,mode:0o600});
    fs.renameSync(tmp,file);
}

async function run(q,j,send=request) {
    const refs=[];
    if (j.image) {
        if (j.generator!=='cloud') throw Error('Нужно явно разрешить отправку референса');
        for(let i=0;i<Math.min(3,j.imageCount||1);i++)
            refs.push(fs.readFileSync(path.join(q.dir(j),i?'input-'+(i+1)+'.png':'input.png')));
    }
    const prompt=plan(j.prompt,refs.length);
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
    if (j.cloudPending) throw Error('Предыдущий запрос Cloudflare прерван. Повторите партию для новой попытки');
    if (!q.config?.cloud) return {message:'Cloudflare не настроен'};
    if (used(q)>=q.config.cloud.limit || q.state.cloudReset>Date.now())
        return {message:'Лимит Cloudflare до 00:00 UTC',wake:tomorrow()};
    if (j.status!=='running') return {};
    q.state.usage['cf:'+day()]=used(q)+1;
    j.cloudPending=true;
    q.persist();
    let result;
    try { result=await send(prompt,refs); }
    catch { result={status:0}; }
    delete j.cloudPending;
    if (result.quota) {
        q.state.cloudReset=tomorrow();
        return {message:'Cloudflare ограничил запросы до следующего дня UTC',wake:q.state.cloudReset};
    }
    if (result.bytes) {
        let data;
        try {
            data=await require('./factory-queue.cjs').reference('data:image/png;base64,'+result.bytes.toString('base64'));
            const {width,height}=await sharp(data).metadata();
            const {entropy}=await sharp(data).removeAlpha().stats();
            if (Math.min(width,height)<512 || entropy<0.15) throw Error('empty');
        } catch { return {message:'Cloudflare - повреждённое, слишком маленькое или пустое изображение'}; }
        fs.mkdirSync(dir,{recursive:true});
        save(file,data);
        save(file+'.sha256',digest(data));
        return use(data,false);
    }
    const status=result.status;
    const message=status?'Cloudflare HTTP '+status+' - проверьте доступ Workers AI':'Нет ответа Cloudflare или неверный формат';
    const retry=(!status||status>=500) && (j.cloudFailures=(j.cloudFailures||0)+1)<=2;
    return {message,wake:retry?Date.now()+30000*j.cloudFailures:0};
}
module.exports={config,model,run,used};
