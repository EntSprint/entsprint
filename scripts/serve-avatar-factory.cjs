'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {randomBytes} = require('node:crypto');
const {prices,character}=require('./factory-prices.cjs');
const {Queue} = require('./factory-queue.cjs');
const {files,verify,manifest,digest,rigPath} = require('./factory-quality.cjs');
const studio = path.dirname(rigPath);
const {providers}=require('./factory-provider.cjs');
async function input(req) {
    const chunks=[];
    let size=0;
    for await (const chunk of req.iterator({destroyOnReturn:false})) {
        size+=chunk.length;
        if (size>49*1024*1024) { req.resume(); throw Error('Слишком большой запрос'); }
        chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks));
}
function createServer({wildRelease=false,root=path.resolve(__dirname,'../.private/avatar-factory')}={}) {
    const queue=new Queue(root);
    const releases={};
    if(wildRelease)for(const [species,name] of Object.entries(require('./wild-publish.cjs').originals))releases[species]={species,name};
    if(wildRelease)for(const file of fs.readdirSync(root).filter(f=>/^(wild\d+|monkey|fox|wolf|leopard|owl)\.release\.json$/.test(f))){
        const entry=JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
        releases[entry.species]=entry;
    }
    const token=randomBytes(32).toString('hex');
    let demo,manual;
    const library=require('./avatar-publish.cjs').library(root);
    const poseDir=path.join(root,'poses');
    const poseScript=wildRelease && fs.existsSync(poseDir) && fs.readdirSync(poseDir).find(f=>/^actors-[a-f0-9]{12}\.js$/.test(f));
    const snapshot=async()=>({...library.state,token,prices,names:releases,script:poseScript||(await library.get()).script});
    const server=http.createServer(async (req,res)=>{
        const origin='http://127.0.0.1:'+req.socket.localPort;
        const url=req.url;
        const send=(value,status=200)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(value));
        res.setHeader('Cache-Control','no-store');
        res.setHeader('X-Content-Type-Options','nosniff');
        res.setHeader('Cross-Origin-Resource-Policy','same-origin');
        res.setHeader('Referrer-Policy','no-referrer');
        res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
        if ('http://'+req.headers.host!==origin || (req.headers.origin && req.headers.origin!==origin)) return res.writeHead(403).end();
        try {
            const ref=/^\/reference\/(idle|correct|encourage|finish|monkey|fox|wolf|leopard|owl)\.webp$/.exec(url);
            if (ref && req.method==='GET') {
                const group=['idle','correct','encourage','finish'].includes(ref[1])?'mascots-abu':'mascots-hd';
                const bytes=fs.readFileSync(path.join(studio,'../assets',group,ref[1]+'.webp'));
                return res.writeHead(200,{'Content-Type':'image/webp'}).end(bytes);
            }
            if (url==='/' || /^\/(?:studio|automation|model|prompts|review)\.(?:mjs|css)$|^\/(?:catalog\.json|review|export|api\/.+|review\/.+)$/.test(url)) {
                manual??=require('./serve-avatar-studio.cjs').createServer();
                return manual.emit('request',req,res);
            }
            if (req.method==='POST') {
                if (req.headers.origin!==origin || req.headers['x-factory']!==token || !req.headers['content-type']?.startsWith('application/json')) return send({error:'Обновите вкладку'},403);
                const body=await input(req);
                if(url==='/factory/publish'){
                    if(!wildRelease)return send({error:'Выпуск отключён'},403);
                    const rename=body.rename===true;
                    if(rename && (!Object.hasOwn(releases,body.confirm) || releases[body.confirm].name!==body.previous))
                        return send({error:'Обновите список опубликованных персонажей'},409);
                    if(!rename && releases[body.confirm])return send({error:'Персонаж уже отправлен'},409);
                    try {
                        const entry=await require('./wild-publish.cjs').publish(queue,body,rename);
                        releases[entry.species]=entry;
                        return send(entry);
                    }catch(error){
                        console.error(error.message);
                        return send({error:'Не удалось подтвердить выпуск. Проверьте журнал GitHub и обновите страницу.'},409);
                    }
                }
                if(/^\/library\/(save|publish|rollback)$/.test(url)){
                    await library.update(url.slice(9),body);
                    return send(await snapshot());
                }
                let j;
                if (url==='/factory/create') j=await queue.create(body);
                else if (url==='/factory/control') j=queue.control(body);
                else if (url==='/factory/recheck') {
                    const old=queue.job(body.id);
                    if (!['review','published','archived'].includes(old.status) || old.digest!==body.digest ||
                        old.targets.length!==old.actors.length || !old.targets.every(id=>old.actors.some(a=>a.id===id)))
                        throw Error('Обновите просмотр партии');
                    j=await queue.create(old,old,{recheck:true});
                }
                else if (url==='/factory/retry'||url==='/factory/edit') {
                    const old=queue.job(body.id);
                    if (!['failed','review','published','archived','cancelled'].includes(old.status)) throw Error('Дождитесь окончания задания');
                    j=await queue.create(old,old,{target:body.target,edits:url==='/factory/edit'?body.edits:null});
                } else if (['/factory/approve','/factory/rollback'].includes(url)) j=await queue.release(body,url.endsWith('rollback'));
                else return send({error:'Нет такой команды'},404);
                return send({id:j.id});
            }
            if (req.method!=='GET') return res.writeHead(405).end();
            if (/^\/(?:factory(?:-[a-z-]+)?|rig)\.(?:html|css|mjs)$/.test(url)) {
                const type={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'}[path.extname(url)];
                const data=fs.readFileSync(path.join(studio,url.slice(1)));
                return res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(data);
            }
            if (url==='/factory/state') return send({...queue.state,prices,wildRelease,releases,sitePoses:!!poseScript,
                characterPrices:Object.fromEntries(queue.state.jobs.map(j=>[j.id,j.actors.map(character)])),
                recheck:queue.state.jobs.filter(j=>j.digest && digest(manifest(j))!==j.digest).map(j=>j.id),
                providers:providers(queue),comfy:!!queue.config?.local,cloud:!!queue.config?.cloud,backupError:queue.backupError,token});
            if(url==='/library/state')return send(await snapshot());
            if(/^\/library\/[a-z]+-[a-f0-9]{12}\.(js|webp)$/.test(url)){
                const bytes=poseScript?fs.readFileSync(path.join(poseDir,url.slice(9))):(await library.get()).files[url.slice(9)];
                if(!bytes)return res.writeHead(404).end();
                return res.writeHead(200,{'Content-Type':url.endsWith('.js')?'text/javascript':'image/webp'}).end(bytes);
            }
            const pose=/^\/factory\/thumb\/(abu|nick|akela|diego|buklya)\.png$/.exec(url);
            if(poseScript && pose){
                const bytes=fs.readFileSync(path.join(poseDir,pose[1]+'.png'));
                return res.writeHead(200,{'Content-Type':'image/png'}).end(bytes);
            }
            const thumb=/^\/factory\/thumb\/(?:hd-|stage-)?(\d{3})\.png$/.exec(url);
            if(wildRelease && thumb){
                const bytes=fs.readFileSync(path.join(root,thumb[1]+'.png'));
                return res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, max-age=3600'}).end(bytes);
            }
            const file=/^\/factory\/files\/([\da-f-]+)\/([a-z]+)\/([\w-]+\.png)$/.exec(url);
            if (file) {
                const j=queue.job(file[1]);
                const a=j.actors.find(a=>a.id===file[2]);
                if (!a || !files(a).includes(file[3])) return res.writeHead(404).end();
                const bytes=fs.readFileSync(path.join(queue.dir(j),a.id,file[3]));
                if (digest(bytes)!==a.hashes[file[3]]) throw Error('SHA-256 не совпадает');
                return res.writeHead(200,{'Content-Type':'image/png'}).end(bytes);
            }
            const route=/^\/factory\/(export|preview|actor)\/([a-f0-9-]+|active)(?:\/([a-z]+)\/)?$/.exec(url);
            if (!route) return res.writeHead(404).end();
            const j=queue.job(route[2]==='active'?queue.state.active:route[2]);
            if (!['review','published','archived'].includes(j.status)) throw Error('Партия не прошла проверку');
            await verify(j,queue.dir(j));
            if (route[1]==='export') {
                const zip=require('archiver')('zip',{store:true});
                zip.on('error',()=>res.destroy());
                res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="gradeup-'+j.id+'.zip"'});
                zip.pipe(res);
                zip.append(JSON.stringify(manifest(j),null,2),{name:'manifest.json'});
                zip.append(fs.readFileSync(rigPath),{name:'rig.mjs'});
                if(j.actors.some(a=>a.style==='illustrated')){
                    zip.append(fs.readFileSync(path.join(studio,'factory-wild-motion.mjs')),{name:'factory-wild-motion.mjs'});
                    const {frameSheet}=await import('../avatar-studio/factory-wild-motion.mjs');
                    for(const actor of j.actors.filter(a=>a.style==='illustrated')){
                        zip.append(JSON.stringify(frameSheet(actor)),{name:actor.id+'/frames.json'});
                    }
                }
                for (const a of j.actors) for (const f of files(a)) zip.append(fs.readFileSync(path.join(queue.dir(j),a.id,f)),{name:a.id+'/'+f});
                return await zip.finalize();
            }
            const actor=j.actors.find(a=>a.id===route[3]);
            if (!actor) throw Error('Нет персонажа');
            if (route[1]==='actor') return send({id:j.id,actor});
            demo??=import('./serve-demo.mjs').then(m=>m.createDemo({factoryPreview:true})).then(d=>{
                const [handle]=d.server.listeners('request');
                d.server.removeListener('request',handle);
                d.server.on('request',(r,s)=>{
                    if (r.headers.host!=='127.0.0.1:'+r.socket.localPort) return s.writeHead(403).end();
                    if (r.method==='GET' && /^\/(?:factory\/(?:actor|files)\/|(?:factory-preview|factory-wild-motion|rig)\.mjs$)/.test(r.url))
                        return server.emit('request',r,s);
                    return handle(r,s);
                });
                return new Promise((resolve,reject)=>d.server.once('error',reject).listen(0,'127.0.0.1',()=>resolve(d)));
            }).catch(e=>{demo=null;throw e;});
            const port=(await demo).server.address().port;
            return res.writeHead(302,{Location:'http://127.0.0.1:'+port+'/?batch='+j.id+'&actor='+actor.id}).end();
        } catch(e) {
            if (res.headersSent) return res.destroy();
            send({error:e.message},400);
        }
    });
    server.queue=queue;
    server.once('close',async ()=>{
        manual?.emit('close');
        await queue.close();
        if (demo) await (await demo).close();
    });
    return server;
}
if (require.main===module) {
    const port=Number(process.env.AVATAR_FACTORY_PORT||4183);
    createServer().listen(port,'127.0.0.1',function(){
        console.log('GradeUp Avatar Factory - http://127.0.0.1:'+this.address().port+'/factory.html');
    });
}
module.exports={createServer};
