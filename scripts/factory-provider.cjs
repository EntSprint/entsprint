'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {digest}=require('./factory-quality.cjs');

const cf=require('./factory-cloud.cjs');
const endpoint='http://127.0.0.1:8188';
const day=()=>new Date().toISOString().slice(0,10);
function config(env=process.env) {
    const model=env.AVATAR_LOCAL_MODEL||'';
    const local=/^[a-zA-Z0-9_. -]+\.safetensors$/.test(model);
    const cloud=cf.config(env);
    if (!local && !cloud) return null;
    const limit=Number(env.AVATAR_LOCAL_LIMIT??4);
    return {model:local?model:cf.model,cloud,local,limit:Number.isInteger(limit)&&limit>=0&&limit<=50?limit:0};
}
function providers(q) {
    const c=q.config;
    const list=[{name:'Sharp + Canvas 2D',status:'Локально, без сети',quota:'Без счётчика'}];
    if (c?.local) list.push({name:'ComfyUI - '+c.model,status:q.health||'Проверка при запросе',
        quota:'Осталось '+Math.max(0,c.limit-(q.state.usage[day()]||0))+' из '+c.limit+' локальных запусков в сутки UTC'});
    list.push({name:'Cloudflare FLUX.2 Klein 4B',status:c?.cloud?(q.cloudHealth||'Проверка при запросе'):'Отключён',
        quota:c?.cloud?(q.state.cloudReset>Date.now()?'Пауза до '+new Date(q.state.cloudReset).toLocaleString('ru-RU'):cf.used(q)+' из '+c.cloud.limit+' запросов фабрики за сутки UTC'):'Лимит запросов 0'});
    return list;
}
function workflow(model,description) {
    const node=(class_type,inputs)=>({class_type,inputs});
    const prompt='Full body, single cute anthropomorphic animal mascot, centered standing, simple white background, clean outline, digital cel shading, '+description;
    return {
        1:node('CheckpointLoaderSimple',{ckpt_name:model}),
        2:node('CLIPTextEncode',{clip:['1',1],text:prompt}),
        3:node('CLIPTextEncode',{clip:['1',1],text:'text, watermark, cropped, photo, multiple characters, scenery'}),
        4:node('EmptyLatentImage',{width:512,height:512,batch_size:1}),
        5:node('KSampler',{seed:parseInt(digest(prompt).slice(0,8),16),steps:20,cfg:7,sampler_name:'euler',scheduler:'normal',denoise:1,
            model:['1',0],positive:['2',0],negative:['3',0],latent_image:['4',0]}),
        6:node('VAEDecode',{samples:['5',0],vae:['1',2]}),
        7:node('PreviewImage',{images:['6',0]})
    };
}
async function local(url,body) {
    const response=await fetch(endpoint+url,{redirect:'error',signal:AbortSignal.timeout(10000),
        ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
    if (!response.ok) {
        const error=Error('ComfyUI HTTP '+response.status);
        error.status=response.status;
        error.retryAfter=response.headers.get('retry-after');
        throw error;
    }
    return response;
}
function backoff(error) {
    const value=String(error?.retryAfter??'').trim();
    const ms=/^\d+$/.test(value) ? Number(value)*1000 : Date.parse(value)-Date.now();
    if(ms>8e15) throw Error('Слишком долгий срок ожидания. Проверьте состояние сервиса');
    return Math.max(1000,Number.isFinite(ms)?ms:60000);
}
function wait(j,message,ms) {
    if(j.status==='paused'){j.wake=Date.now()+ms;return;}
    if (j.status!=='running') return;
    j.status='waiting';
    j.progress=message;
    j.wake=Date.now()+ms;
}
function select(c,generator,prompt,image) {
    if(generator==='cloud') {
        if(!c?.cloud) throw Error('Cloudflare Free не настроен');
        return cf.model;
    }
    if(image) return null;
    if(generator==='comfy' && (!c || c.local===false)) throw Error('Локальная модель не настроена');
    if(generator==='auto' && /панд|енот|кошк|кот|кролик|зайч|заяц|мишк|медве|rabbit|panda|cat|raccoon/i.test(prompt))return null;
    if(generator==='auto' && c?.cloud) return cf.model;
    if(generator==='comfy'||(generator==='auto' && c && !/панд|енот|кошк|кот|panda|cat|raccoon/i.test(prompt))) return c.model;
    return null;
}

async function generate(q,j,read=local) {
    const output=path.join(q.dir(j),'concept.png');
    if (j.concept && fs.existsSync(output) && digest(fs.readFileSync(output))===j.concept) return output;
    if(j.model===cf.model && !j.localModel) {
        const {output,message,wake}=await cf.run(q,j);
        if(output || j.status!=='running') return output;
        q.cloudHealth=message;
        if(j.cloudPending) throw Error(message);
        if(j.generator==='auto' && q.config?.local && (q.state.usage[day()]||0)<q.config.limit) {
            j.localModel=q.config.model;
            j.cloudError=message;
            q.persist();
        } else if(wake) return wait(j,message,wake-Date.now());
        else throw Error(message);
    }
    if(!q.config) throw Error('Локальная модель отключена');
    const {limit,model}=q.config;
    if (model!==(j.localModel||j.model)) throw Error('Изменена локальная модель. Создайте новую партию');
    if (j.pending) throw Error('Статус отправки неизвестен. Проверьте историю ComfyUI перед повтором');
    if (!j.ticket) {
        const used=q.state.usage[day()]||0;
        if (used>=limit) {
            const reset=Date.parse(day()+'T00:00:00Z')+86400000;
            return wait(j,'Лимит локальных запусков исчерпан до '+new Date(reset).toLocaleString('ru-RU'),reset-Date.now());
        }
        try {
            const info=await (await read('/object_info/CheckpointLoaderSimple')).json();
            if (!info.CheckpointLoaderSimple.input.required.ckpt_name[0].includes(model)) throw Error('Нет выбранной модели');
            q.health='Модель найдена';
        } catch(error) {
            if(error.status===429) return wait(j,'Пауза по лимиту ComfyUI',backoff(error));
            q.health='Сервис или модель недоступны';
            if (j.generator==='auto') { j.fallback=q.health; return null; }
            if ((j.probes=(j.probes||0)+1)>5) throw Error(q.health);
            return wait(j,q.health+' - проверю через минуту',60000);
        }
        if (j.status!=='running') return;
        j.pending=true;
        j.attemptDay=day();
        q.state.usage[j.attemptDay]=(q.state.usage[j.attemptDay]||0)+1;
        q.persist();
        let response;
        try {
            response=await read('/prompt',{prompt:workflow(model,j.prompt)});
        } catch(error) {
            // Only a definite rate refusal is safe to retry. Keep the pending
            // marker and consumed allowance after timeout or disconnect.
            if(error.status!==429) throw error;
            j.pending=false;
            q.state.usage[j.attemptDay]--;
            wait(j,'ComfyUI ограничил частоту запросов',backoff(error));
            q.persist();
            return;
        }
        const result=await response.json();
        if (!/^[\da-f-]{32,36}$/i.test(result.prompt_id)) throw Error('Не получен номер задания ComfyUI');
        j.ticket=result.prompt_id;
        j.pending=false;
        j.submitted=Date.now();
        q.persist();
    }
    if (Date.now()-j.submitted>1800000) throw Error('Нет результата ComfyUI за 30 минут');
    let result;
    try { result=(await (await read('/history/'+j.ticket)).json())[j.ticket]; }
    catch(error) { return wait(j,'Ожидание связи с ComfyUI',error.status===429?backoff(error):15000); }
    if (result?.status?.status_str==='error') throw Error('ComfyUI не смог отрисовать изображение');
    if (!result) return wait(j,'ComfyUI рисует концепт',5000);
    const image=result.outputs?.[7]?.images?.[0];
    if (image?.type!=='temp' || image.subfolder || !/^[\w.-]+\.png$/.test(image.filename)) throw Error('Неподходящий результат ComfyUI');
    let response;
    try {response=await read('/view?'+new URLSearchParams({type:'temp',filename:image.filename}));}
    catch(error) {return wait(j,'Ожидание изображения',error.status===429?backoff(error):15000);}
    const bytes=Buffer.from(await response.arrayBuffer());
    const data=await require('./factory-queue.cjs').reference('data:image/png;base64,'+bytes.toString('base64'));
    fs.writeFileSync(output,data,{flush:true});
    j.concept=digest(data);
    q.persist();
    return output;
}
module.exports={select,config,providers,workflow,generate};
