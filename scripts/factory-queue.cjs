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
function targetsFor(prompt, targets, image) {
    if (image) return ['custom'];
    if (targets?.length) {
        if (!Array.isArray(targets) || targets.some(x => ![...ids,'custom'].includes(x))) throw Error('Неизвестный персонаж');
        return [...new Set(targets)];
    }
    if (/все[хм]?|всю/i.test(prompt)) return ids;
    const match = ids.filter(id => new RegExp('(?:^|[^а-яё])'+names[id]+'(?![а-яё])','i').test(prompt));
    return match.length ? match : [/панд|нов.+персонаж/i.test(prompt) ? 'custom' : 'abu'];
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
        for (const j of this.state.jobs) if (j.status==='running') j.status='queued';
        this.persist();
        sharp.cache(false);
        sharp.concurrency(1);
        this.start();
    }
    persist() { this.save.run(JSON.stringify(this.state)); }
    job(id) {
        const j = this.state.jobs.find(x=>x.id===id);
        if (!j) throw Error('Партия не найдена');
        return j;
    }
    dir(j) { return path.join(this.root,j.id); }

    async create({prompt,targets,image,generator='auto'}, parent, change={}) {
        if (typeof prompt!=='string' || prompt.length>1500) throw Error('Описание до 1500 знаков');
        prompt = prompt.trim() || 'Базовый комплект';
        const bytes = parent?.image ? fs.readFileSync(path.join(this.dir(parent),'input.png')) : await reference(image);
        targets = targetsFor(prompt,targets,bytes);
        const source = sourceKey();
        const useModel=targets.includes('custom') && !bytes && (generator==='comfy' ||
            (generator==='auto' && this.config && !/панд|енот|кошк|кот|panda|cat|raccoon/i.test(prompt)));
        if (useModel && !this.config) throw Error('Локальная модель не настроена');
        const model=useModel?this.config.model:null;
        const key = digest([prompt,targets,bytes && digest(bytes),source,model,generator]);
        const hit = !parent && this.state.jobs.find(j=>j.key===key && !j.parent && ['queued','waiting','paused','running','review','published'].includes(j.status));
        if (hit) {
            if (hit.digest) await verify(hit,this.dir(hit));
            return hit;
        }
        const j = {id:randomUUID(),prompt,targets,key,source,model,generator,image:Boolean(bytes),created:new Date().toISOString(),
            status:'queued',progress:'В очереди',actors:[],checks:[],parent:parent?.id,edits:structuredClone(parent?.edits||{})};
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
        if (bytes) fs.writeFileSync(path.join(this.dir(j),'input.png'),bytes);
        if (parent && source===parent.source) {
            for (const actor of parent.actors) {
                if (!change.edits && (!change.target || actor.id===change.target)) continue;
                const dir = path.join(this.dir(j),actor.id);
                fs.mkdirSync(dir);
                for (const file of files(actor)) {
                    const data = fs.readFileSync(path.join(this.dir(parent),actor.id,file));
                    if (digest(data)!==actor.hashes[file]) throw Error('Изменён файл исходной версии. Пересоберите партию');
                    fs.writeFileSync(path.join(dir,file),data);
                }
                j.actors.push({...actor,edits:j.edits[actor.id]||{}});
            }
        }
        this.state.jobs.unshift(j);
        this.persist();
        this.start();
        return j;
    }
    control({id,action}) {
        const j = this.job(id);
        if (!['running','paused','queued','waiting'].includes(j.status)) throw Error('Задание уже завершено');
        if (action==='priority') j.priority = !j.priority;
        else if (action==='pause') { j.status='paused'; j.progress='Пауза после текущего этапа'; }
        else if (action==='resume' && j.status==='paused') { j.status='queued'; j.progress='В очереди'; }
        else if (action==='cancel') { j.status='cancelled'; j.progress='Отменено'; }
        else throw Error('Недоступное действие');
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
        while (!this.stopping) {
            for(const job of this.state.jobs) if(job.status==='waiting' && job.wake<=Date.now()) job.status='queued';
            const j = this.state.jobs.slice().reverse().filter(j=>j.status==='queued')
                .sort((a,b)=>Number(!!b.priority)-Number(!!a.priority))[0];
            if (!j) {
                const next=Math.min(...this.state.jobs.filter(x=>x.status==='waiting').map(x=>x.wake));
                if (isFinite(next)) this.timer=setTimeout(()=>this.start(),Math.max(1,next-Date.now())).unref();
                break;
            }
            j.status='running';
            try {
                const id = j.targets.find(id=>!j.actors.some(a=>a.id===id));
                if (id) {
                    j.progress = (j.actors.length+1)+' / '+j.targets.length+' - '+id;
                    this.persist();
                    const dir = path.join(this.dir(j),id);
                    fs.mkdirSync(dir,{recursive:true});
                    let image = j.image ? path.join(this.dir(j),'input.png') : null;
                    if (id==='custom' && j.model) {
                        image=await provider.generate(this,j);
                        if (j.status!=='running') {this.persist();continue;}
                    }
                    const actor = await require('./factory-art.cjs').buildActor({id,prompt:j.prompt,image,dir});
                    if(j.fallback) actor.warnings.push(j.fallback+' - использован локальный конструктор');
                    actor.items = await require('./factory-clothes.cjs').buildItems({actor,prompt:j.prompt,dir});
                    actor.edits = j.edits[id]||{};
                    actor.hashes = Object.fromEntries(files(actor).map(f=>[f,digest(fs.readFileSync(path.join(dir,f)))]));
                    j.actors.push(actor);
                    if (j.status==='running') j.status='queued';
                } else {
                    j.progress='Проверка файлов и движения';
                    this.persist();
                    if (j.source!==sourceKey()) throw Error('Исходники изменились. Повторите сборку');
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
                    j.status='failed';
                    j.progress='Нужна проверка';
                    j.error=e.message;
                }
            }
            this.persist();
        }
    }
    async release({id,digest:expected}, rollback=false) {
        if (this.releasing) throw Error('Публикация уже выполняется');
        this.releasing=true;
        try {
            const s=this.state;
            if (rollback && (s.active!==id || !s.previous)) throw Error('Нет предыдущей версии');
            const j=this.job(rollback?s.previous:id);
            if (rollback ? j.status!=='archived' : j.status!=='review' || j.digest!==expected) throw Error('Обновите просмотр партии');
            const dir=this.dir(j);
            await verify(j,dir);
            await inspectFrames(j,dir);
            const data=JSON.stringify(manifest(j));
            fs.writeFileSync(path.join(dir,'manifest.json.tmp'),data,{flush:true});
            fs.renameSync(path.join(dir,'manifest.json.tmp'),path.join(dir,'manifest.json'));
            // Verify the actual release before switching the durable pointer.
            if (digest(JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))))!==j.digest) throw Error('Повреждён манифест');
            await verify(j,dir);
            const old=s.active, previous=s.previous;
            fs.writeFileSync(path.join(dir,'review.json'),JSON.stringify({checks:j.checks,digest:j.digest,previous:old}),{flush:true});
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
module.exports={Queue,targetsFor,reference};
