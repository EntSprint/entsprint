'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const sharp = require('sharp');
const provider = require('./factory-provider.cjs');
const { verify, inspectFrames, manifest, digest, files } = require('./factory-quality.cjs');

const names = { abu:'абу', nick:'ник(?:а|у)?', akela:'акел[ауеы]', diego:'диего', buklya:'букл[яюие]' };
const ids = Object.keys(names);
const inputName=i=>i===0?'input.png':'input-'+(i+1)+'.png';
const paletteOnly=prompt=>/цвета по референсу/i.test(prompt);
function log(job,message) {
    job.events??=[];
    job.events.push({at:new Date().toISOString(),message});
    if(job.events.length>80) job.events.shift();
}
function atomic(file,data) {
    fs.writeFileSync(file+'.tmp',data,{flush:true,mode:0o600});
    fs.renameSync(file+'.tmp',file);
}
function targetsFor(prompt, targets, image) {
    if (image && !paletteOnly(prompt)) return ['custom'];
    if (targets?.length) {
        if (!Array.isArray(targets) || targets.some(x => ![...ids,'custom'].includes(x))) throw Error('Неизвестный персонаж');
        return [...new Set(targets)];
    }
    if (/(?:^|[^а-яё])(?:все[хм]?|всю)(?![а-яё])/i.test(prompt)) return ids;
    const match = ids.filter(id => new RegExp('(?:^|[^а-яё])'+names[id]+'(?![а-яё])','i').test(prompt));
    return match.length ? match : [require('./factory-art.cjs').speciesFor(prompt) || /нов.+персонаж/i.test(prompt) ? 'custom' : 'abu'];
}

async function reference(data) {
    if (!data) return;
    if (typeof data !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(data)) throw Error('Нужен PNG, JPEG или WebP');
    const bytes = Buffer.from(data.split(',')[1], 'base64');
    if (bytes.length > 12*1024*1024) throw Error('Максимум 12 МБ');
    const input = sharp(bytes,{limitInputPixels:16777216,failOn:'warning'});
    const meta = await input.metadata();
    if (!['png','jpeg','webp'].includes(meta.format) || meta.pages > 1 || Math.min(meta.width,meta.height)<32) throw Error('Загрузите один кадр от 32 пикселей');
    return input.rotate().resize(2048,2048,{fit:'inside',withoutEnlargement:true}).png().toBuffer();
}

function sourceKey() {
    const hash = createHash('sha256');
    for (const rel of ['.private/avatar-studio/sources/monkey/all/base','assets/mascots-hd','scripts','avatar-studio']) {
        const dir = path.join(__dirname,'..',rel);
        if (!fs.existsSync(dir)) continue;
        for (const file of fs.readdirSync(dir).sort().filter(f=>/\.png$|^factory-.*\.cjs$|^rig\.mjs$/.test(f)))
            hash.update(file).update(fs.readFileSync(path.join(dir,file)));
    }
    return hash.digest('hex');
}

function validateEdits(actor,edits) {
    const within=(v,low,high)=>Number.isFinite(v)&&v>=low&&v<=high;
    if (!actor || Array.isArray(edits) || typeof edits!=='object' || JSON.stringify(edits).length>65536) throw Error('Проверьте пресет');
    for (const [id,j] of Object.entries(edits)) {
        if (!actor.layers.some(l=>l.id===id) || !within(j?.px,0,actor.width) || !within(j.py,0,actor.height)
            || !within(j.angle,-45,45) || (j.frames!==undefined && (!Array.isArray(j.frames) || j.frames.length>256 ||
            j.frames.some((f,i)=>!within(f?.t,0,4)||!within(f.angle,-45,45)||(i&&f.t<=j.frames[i-1].t)))))
            throw Error('Проверьте ось, угол и порядок кадров - '+id);
    }
}

// Reuse only the active local approval, including after rollback. Never
// transfer a pose to another species, an upload, or a different rig.
function approvedPose(active,actor){
    if(!active || active.status!=='published' || actor.id==='custom' ||
       active.digest!==digest(manifest(active)))return;
    const old=active.actors.find(a=>a.id===actor.id);
    if(!old?.sources?.master||old.sources.master!==actor.sources.master ||
       !old.edits||!Object.keys(old.edits).length || !old.anatomy || !actor.anatomy ||
       digest(old.anatomy)!==digest(actor.anatomy))return;
    validateEdits(actor,old.edits);
    return structuredClone(old.edits);
}

class Queue {
    constructor(root) {
        this.root = root;
        this.config=provider.config();
        fs.mkdirSync(root,{recursive:true});
        this.db = new DatabaseSync(path.join(root,'queue.sqlite'));
        this.db.exec('PRAGMA locking_mode=EXCLUSIVE; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, data TEXT)');
        this.save = this.db.prepare('INSERT OR REPLACE INTO state VALUES(1,?)');
        this.state = JSON.parse(this.db.prepare('SELECT data FROM state WHERE id=1').get()?.data || 'null') ||
            { jobs:[], active:null, previous:null, history:[] };
        this.state.usage??={};
        this.state.stopped??=false;
        this.backup=path.join(root,'backup');
        fs.mkdirSync(this.backup,{recursive:true,mode:0o700});
        for (const j of this.state.jobs) if (j.status==='running') {
            log(j,'Восстановлено после остановки, готово персонажей: '+j.actors.length);
            j.status='queued';
        }
        this.persist();
        sharp.cache(false);
        sharp.concurrency(1);
        this.start();
    }
    persist() {
        const data=JSON.stringify(this.state);
        this.save.run(data);
        // Rolling state snapshots. The database stays authoritative even if the disk is full.
        try {
            this.slot=(this.slot??0)^1;
            atomic(path.join(this.backup,'queue-'+this.slot+'.json'),data);
            delete this.backupError;
        } catch { this.backupError='Не удалось сохранить резервную копию очереди'; }
    }
    archive(bytes) {
        const hash=digest(bytes), file=path.join(this.backup,hash);
        if (!fs.existsSync(file) || digest(fs.readFileSync(file))!==hash) atomic(file,bytes);
        return hash;
    }
    restore(file,hash) {
        if (!/^[0-9a-f]{64}$/.test(hash)) throw Error('Нет контрольной суммы');
        const data=fs.readFileSync(path.join(this.backup,hash));
        if (digest(data)!==hash) throw Error('Повреждена резервная копия');
        atomic(file,data);
    }
    repair(j) {
        // Draft-only recovery. Never rewrite reviewed or released files during approval.
        for(const actor of j.actors) for(const name of files(actor)) {
            const file=path.join(this.dir(j),actor.id,name);
            const hash=actor.hashes[name];
            if(fs.existsSync(file) && digest(fs.readFileSync(file))===hash) continue;
            fs.mkdirSync(path.dirname(file),{recursive:true});
            this.restore(file,hash);
            log(j,'Восстановлен по SHA-256: '+actor.id+'/'+name);
        }
    }
    job(id) {
        const j = this.state.jobs.find(x=>x.id===id);
        if (!j) throw Error('Партия не найдена');
        return j;
    }
    dir(j) { return path.join(this.root,j.id); }

    async create({prompt,targets,image,images,generator='auto',baseJob,creationId}, parent, change={}) {
        if (typeof prompt!=='string' || prompt.length>1500) throw Error('Описание до 1500 знаков');
        prompt = prompt.trim() || 'Базовый комплект';
        let base;
        if (baseJob !== undefined) {
            const batch=this.job(baseJob);
            base=batch.actors.find(a=>a.id==='custom');
            if (!base || !['review','published','archived'].includes(batch.status) ||
                image || images || generator!=='vector') throw Error('Выберите готового персонажа для локальной примерки');
            targets=['custom'];
        }
        const refs=[];
        if (parent?.image) {
            for(let i=0;i<(parent.imageCount||1);i++) {
                const file=path.join(this.dir(parent),inputName(i));
                const data=fs.readFileSync(file);
                if(parent.inputs && digest(data)!==parent.inputs[i]) throw Error('Изменён референс');
                refs.push(data);
            }
        } else {
            const list=images??(image?[image]:[]);
            if(!Array.isArray(list)||list.length>3||list.some(v=>typeof v!=='string'||!v)) throw Error('До трёх референсов');
            for(const value of list) refs.push(await reference(value));
        }
        const bytes=refs[0];
        targets = targetsFor(prompt,targets,bytes);
        const source = sourceKey();
        if(!['auto','comfy','vector','cloud'].includes(generator)) throw Error('Неизвестный генератор');
        if(refs.length>1 && (generator!=='cloud'||paletteOnly(prompt))) throw Error('Несколько референсов доступны для облачного персонажа');
        if(generator==='cloud' && (!targets.includes('custom')||paletteOnly(prompt))) throw Error('Выберите нового персонажа для облачной генерации');
        const model=change.recheck || change.edits ? parent.model : !base && targets.includes('custom')&&!paletteOnly(prompt)?provider.select(this.config,generator,prompt,bytes):null;
        const inputs=refs.map(digest);
        const approved=this.state.jobs.find(old=>old.id===this.state.active);
        const reusable=!parent && approved?.actors.some(a=>targets.includes(a.id)&&a.id!=='custom'&&Object.keys(a.edits||{}).length);
        const template=baseJob || (reusable?approved.id:null);
        const fresh=!parent && !base && targets.includes('custom') && (!bytes || model);
        if(creationId!==undefined && (typeof creationId!=='string'||!/^[a-f0-9-]{36}$/.test(creationId)))
            throw Error('Некорректный идентификатор создания');
        const identity=[prompt,targets,inputs,source,model,generator,template];
        if(fresh) identity.push(creationId||randomUUID());
        const key = digest(identity);
        const hit = !parent && this.state.jobs.find(j=>!j.hidden && j.key===key && !j.parent && ['queued','waiting','paused','running','review','published'].includes(j.status));
        if (parent?.pending || parent?.cloudPending || (model && this.state.jobs.some(old=>
            (old.pending||old.cloudPending) && old.prompt===prompt && old.model===model &&
            JSON.stringify(old.inputs||[])===JSON.stringify(inputs)))) {
            throw Error('Исход отправки неизвестен. Повтор заблокирован до сверки с провайдером');
        }
        if (hit) {
            if (hit.digest) await verify(hit,this.dir(hit));
            return hit;
        }
        const j = {id:randomUUID(),prompt,targets,key,source,model,generator,template,image:Boolean(bytes),imageCount:refs.length,inputs,created:new Date().toISOString(),
            status:'queued',progress:'В очереди',actors:[],checks:[],parent:parent?.id,edits:structuredClone(parent?.edits||{})};
        if(fresh){
            j.variant=1+this.state.jobs.reduce((max,old)=>Math.max(max,old.variant||0),0);
            if(model){
                const looks=['amber eyes, constellation freckles','jade eyes, ivory markings','hazel eyes, cheek stripes','blue eyes, a swept tuft'];
                j.designPrompt=prompt+'\nDistinct design '+j.variant+', '+looks[j.variant%looks.length]+'.';
            }
        } else if(parent?.variant){
            j.variant=parent.variant;
            if(parent.designPrompt) j.designPrompt=parent.designPrompt;
        }
        if (base) {
            j.baseJob=baseJob;
            if (!parent) j.edits.custom=structuredClone(base.edits||{});
        }
        if (change.target && !targets.includes(change.target)) throw Error('Нет такого персонажа в партии');
        if (change.edits) {
            validateEdits(parent.actors.find(a=>a.id===change.target),change.edits);
            j.edits[change.target] = change.edits;
        }
        fs.mkdirSync(this.dir(j));
        if (parent?.concept && parent.model===model) {
            fs.copyFileSync(path.join(this.dir(parent),'concept.png'),path.join(this.dir(j),'concept.png'));
            j.concept=parent.concept;
        }
        refs.forEach((data,i)=>{
            this.archive(data);
            atomic(path.join(this.dir(j),inputName(i)),data);
        });
        log(j,'Запланировано: '+targets.join(', ')+' - '+(model||'локальная сборка'));
        if (parent && (source===parent.source || change.recheck || change.edits)) {
            for (const actor of parent.actors) {
                if (!change.recheck && !change.edits && (!change.target || actor.id===change.target)) continue;
                const dir = path.join(this.dir(j),actor.id);
                fs.mkdirSync(dir);
                for (const file of files(actor)) {
                    const data = fs.readFileSync(path.join(this.dir(parent),actor.id,file));
                    if (digest(data)!==actor.hashes[file]) throw Error('Изменён файл исходной версии. Пересоберите партию');
                    fs.writeFileSync(path.join(dir,file),data);
                }
                j.actors.push({...actor,edits:j.edits[actor.id]||actor.edits||{}});
            }
        }
        this.state.jobs.unshift(j);
        this.persist();
        this.start();
        return j;
    }
    control({id,action}) {
        if(action==='stopAll'||action==='startAll') {
            this.state.stopped=action==='stopAll';
            clearTimeout(this.timer);
            this.persist();
            this.start();
            return {id:null};
        }
        const j = this.job(id);
        if (action==='hide' || action==='show') {
            if (!['review','published','archived'].includes(j.status) || !j.actors.some(a=>a.id==='custom'))
                throw Error('Недоступное действие');
            if (action==='hide') j.hidden=true;
            else delete j.hidden;
            this.persist();
            return j;
        }
        if (!['running','paused','queued','waiting'].includes(j.status)) throw Error('Задание уже завершено');
        if (action==='priority') j.priority = !j.priority;
        else if (action==='pause') { j.status='paused'; j.progress='Пауза после текущего этапа'; }
        else if (action==='resume' && j.status==='paused') {
            j.status=j.wake>Date.now()?'waiting':'queued';
            j.progress=j.status==='waiting'?'Ожидание лимита':'В очереди';
        }
        else if (action==='cancel') { j.status='cancelled'; j.progress='Отменено'; }
        else throw Error('Недоступное действие');
        log(j,j.progress+' - '+action);
        this.persist();
        this.start();
        return j;
    }
    start() {
        if (!this.busy && !this.stopping) this.busy = new Promise(resolve=>setImmediate(resolve))
            .then(()=>this.run()).finally(()=>{ this.busy=null; });
    }
    async run() {
        clearTimeout(this.timer);
        while (!this.stopping && !this.state.stopped) {
            for(const job of this.state.jobs) if(job.status==='waiting' && job.wake<=Date.now()) job.status='queued';
            const j = this.state.jobs.slice().reverse().filter(j=>j.status==='queued')
                .sort((a,b)=>Number(!!b.priority)-Number(!!a.priority))[0];
            if (!j) {
                const next=Math.min(...this.state.jobs.filter(x=>x.status==='waiting').map(x=>x.wake));
                if (isFinite(next)) this.timer=setTimeout(()=>this.start(),Math.min(2147483647,Math.max(1,next-Date.now()))).unref();
                break;
            }
            j.status='running';
            try {
                if(j.source!==sourceKey()) throw Error('Исходники изменились. Повторите сборку');
                const id = j.targets.find(id=>!j.actors.some(a=>a.id===id));
                if (id) {
                    j.progress = (j.actors.length+1)+' / '+j.targets.length+' - '+id;
                    log(j,j.progress);
                    this.persist();
                    const dir = path.join(this.dir(j),id);
                    fs.mkdirSync(dir,{recursive:true});
                    let image = j.image ? path.join(this.dir(j),'input.png') : null;
                    for(const [i,hash] of (j.inputs||[]).entries()) {
                        const file=path.join(this.dir(j),inputName(i));
                        if(!fs.existsSync(file)||digest(fs.readFileSync(file))!==hash) {
                            this.restore(file,hash);
                            log(j,'Восстановлен референс '+(i+1));
                        }
                    }
                    const palette=paletteOnly(j.prompt)?image:null;
                    if(palette) image=null;
                    if (id==='custom' && j.model) {
                        const concept=path.join(this.dir(j),'concept.png');
                        if(j.concept && (!fs.existsSync(concept)||digest(fs.readFileSync(concept))!==j.concept)){
                            this.restore(concept,j.concept);
                            log(j,'Восстановлен концепт по SHA-256');
                        }
                        image=await provider.generate(this,j);
                        if (j.status!=='running') {log(j,j.progress);this.persist();continue;}
                        if (j.concept && image) this.archive(fs.readFileSync(image));
                    }
                    let actor;
                    if (j.baseJob) {
                        const base=this.job(j.baseJob);
                        actor=structuredClone(base.actors.find(a=>a.id===id));
                        actor.items=[];
                        for (const name of files(actor)) {
                            const data=fs.readFileSync(path.join(this.dir(base),id,name));
                            if (digest(data)!==actor.hashes[name]) throw Error('Изменён слой исходного персонажа');
                            atomic(path.join(dir,name),data);
                        }
                    } else actor=await require('./factory-art.cjs').buildActor({id,prompt:j.prompt,image,dir,variant:j.variant});
                    if(id==='custom' && j.variant && !j.parent && !j.baseJob){
                        const head=actor.anatomy.masks.head;
                        if(!head || !actor.layers.some(l=>l.id==='hand-right' && l.parent==='arm-right'))
                            throw Error('Не удалось выделить голову и кисть. Нужна фронтальная поза с просветами между руками и телом.');
                        if(this.state.jobs.some(other=>other.id!==j.id && other.actors.some(a=>a.id==='custom' && a.anatomy?.masks.head===head)))
                            throw Error('Такое лицо уже есть в очереди. Создайте новый вариант или измените описание.');
                    }
                    if(j.fallback) actor.warnings.push(j.fallback+' - использован локальный конструктор');
                    actor.items = await require('./factory-clothes.cjs').buildItems({actor,prompt:j.prompt,dir,reference:palette});
                    if(!j.baseJob && j.template && j.template===this.state.active && !j.edits[id]){
                        const preset=approvedPose(this.job(j.template),actor);
                        if(preset){
                            j.edits[id]=preset;
                            log(j,'Применена одобренная поза - '+id);
                        }
                    }
                    actor.edits = j.edits[id]||{};
                    actor.hashes = Object.fromEntries(files(actor).map(f=>[f,this.archive(fs.readFileSync(path.join(dir,f)))]));
                    j.actors.push(actor);
                    log(j,'Готов персонаж: '+id);
                    if (j.status==='running') j.status='queued';
                } else {
                    j.progress='Проверка файлов и движения';
                    this.persist();
                    if (j.source!==sourceKey()) throw Error('Исходники изменились. Повторите сборку');
                    this.repair(j);
                    j.digest = digest(manifest(j));
                    await verify(j,this.dir(j));
                    const checks = await inspectFrames(j,this.dir(j));
                    if (j.status==='running') {
                        j.checks = checks;
                        j.progress='Готово к просмотру';
                        j.status='review';
                    }
                }
            } catch(e) {
                if (j.status==='running') {
                    if(['EMFILE','EBUSY','EAGAIN','ETIMEDOUT'].includes(e.code) && !j.pending && !j.cloudPending && (j.retries||0)<2) {
                        j.retries=(j.retries||0)+1;
                        j.wake=Date.now()+5000*j.retries;
                        j.status='waiting';
                        j.progress='Временная ошибка '+e.code+', повтор '+j.retries+' из 2';
                        log(j,j.progress);
                        this.persist();
                        continue;
                    }
                    j.status='failed';
                    j.progress='Нужна проверка';
                    j.error=e.message;
                }
            }
            if(j.status==='review'||j.status==='failed') log(j,j.error||j.progress);
            this.persist();
        }
    }
    async release({id,digest:expected,name}, rollback=false) {
        if (this.releasing) throw Error('Публикация уже выполняется');
        this.releasing=true;
        try {
            const s=this.state;
            if (rollback && (s.active!==id || !s.previous)) throw Error('Нет предыдущей версии');
            const j=this.job(rollback?s.previous:id);
            if (rollback ? j.status!=='archived' : j.status!=='review' || j.digest!==expected) throw Error('Обновите просмотр партии');
            const dir=this.dir(j);
            const original={actors:j.actors,digest:j.digest};
            let release=j;
            if(name!==undefined){
                if(rollback || j.actors.length!==1 || j.actors[0].id!=='custom')
                    throw Error('Имя можно задать только новому персонажу');
                if(typeof name!=='string' || !/^[\p{L}\p{N}]+(?:[ '-][\p{L}\p{N}]+)*$/u.test(name) || name.length>28)
                    throw Error('Введите имя до 28 символов из букв и цифр. Можно использовать пробел, дефис и апостроф.');
                release={...j,actors:[{...j.actors[0],name}]};
                release.digest=digest(manifest(release));
            }
            // Validate the reviewed draft before accepting a new manifest with a display name.
            await verify(j,dir);
            await inspectFrames(release,dir);
            await verify(release,dir);
            const data=JSON.stringify(manifest(release));
            fs.writeFileSync(path.join(dir,'manifest.json.tmp'),data,{flush:true});
            fs.renameSync(path.join(dir,'manifest.json.tmp'),path.join(dir,'manifest.json'));
            if (digest(JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))))!==release.digest) throw Error('Повреждён манифест');
            const old=s.active, previous=s.previous;
            fs.writeFileSync(path.join(dir,'review.json'),JSON.stringify({checks:j.checks,digest:release.digest,previous:old}),{flush:true});
            j.actors=release.actors;
            j.digest=release.digest;
            if (old) this.job(old).status='archived';
            s.previous=old;
            s.active=j.id;
            j.status='published';
            s.history.push({id:j.id,at:new Date().toISOString(),rollback,digest:j.digest});
            try {
                this.persist();
                const stored=JSON.parse(this.db.prepare('SELECT data FROM state WHERE id=1').get().data);
                if (stored.active!==j.id || digest(JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))))!==j.digest)
                    throw Error('Не удалось проверить активную версию');
            }
            catch (error) {
                Object.assign(j,original);
                s.history.pop();
                s.active=old;
                s.previous=previous;
                j.status=rollback?'archived':'review';
                if (old) this.job(old).status='published';
                this.persist();
                throw error;
            }
            return j;
        } finally { this.releasing=false; }
    }
    async close() { this.stopping=true; clearTimeout(this.timer); await this.busy; this.db.close(); }
}
module.exports={Queue,targetsFor,reference,approvedPose};
