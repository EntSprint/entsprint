'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync,execFile}=require('node:child_process');
const runChecks=require('node:util').promisify(execFile);
const sharp=require('sharp');
const {atlas}=require('./avatar-package.cjs');
const {verify,digest,inspectFrames}=require('./factory-quality.cjs');
const {rows}=require('./factory-wild.cjs');
const repo=path.resolve(__dirname,'..');
const marker='    <!-- GradeUp wildlife -->';
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',timeout:120000,stdio:'pipe',env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim();

async function stageWild(site,dir,job,name){
    const {validName}=await import('../avatar-studio/factory-names.mjs');
    assert(validName(name),'Проверьте имя');
    assert.equal(job.actors.length,1);
    const {id,species,width,height,style,wild,layers,palette,tempo,variant,edits}=structuredClone(job.actors[0]);
    assert(id==='custom' && /^wild([1-9]\d?|100)$/.test(species) && rows[Number(species.slice(4))-1]);
    assert(['review','published','archived'].includes(job.status));
    await verify(job,dir);
    const index=path.join(site,'index.html');
    const html=fs.readFileSync(index,'utf8');
    assert(html.includes(marker),'На сайте нет поддержки коллекции');
    assert(!html.includes('/actors/'+species+'-data.js'),'Это животное уже на сайте');
    const base=path.join(dir,id);
    const {file,sheet}=await atlas(base,species,layers);
    const portrait=species+'-portrait.webp';
    const image=await sharp({create:{width,height,channels:4,background:'#0000'}})
        .composite(layers.filter(l=>!l.id.startsWith('face-')).map(l=>({input:path.join(base,l.src),left:l.x,top:l.y}))).webp().toBuffer();
    const actor={id,species,name,width,height,style,wild,layers,palette,tempo,variant,edits,file,portrait,items:[]};
    const data=species+'-data.js';
    const assets={[file]:sheet,[portrait]:image,[data]:'window.wildActors.'+species+'='+JSON.stringify(actor)+';\n'};
    for(const [key,bytes] of Object.entries(assets))fs.writeFileSync(path.join(site,'assets/actors',key),bytes,{flag:'wx'});
    fs.writeFileSync(index,html.replace(marker,'    <script src="./assets/actors/'+data+'"></script>\n'+marker));
    return Object.keys(assets).map(k=>'assets/actors/'+k);
}
const originals={monkey:'Абу',fox:'Ник',wolf:'Акела',leopard:'Диего',owl:'Букля'};
async function stageName(site,{confirm:id,name,previous}){
    const {validName}=await import('../avatar-studio/factory-names.mjs');
    assert(validName(name) && name!==previous && typeof id==='string');
    const index=path.join(site,'index.html');
    const html=fs.readFileSync(index,'utf8');
    const pattern=/const publishedNames = (\{[^\n]*\});/;
    const names=JSON.parse(html.match(pattern)[1]);
    let current;
    if(Object.hasOwn(originals,id))current=originals[id];
    else{
        assert(/^wild([1-9]\d?|100)$/.test(id) && html.includes('/actors/'+id+'-data.js'));
        const data=fs.readFileSync(path.join(site,'assets/actors',id+'-data.js'),'utf8');
        current=JSON.parse(data.slice(data.indexOf('=')+1,data.lastIndexOf(';'))).name;
    }
    assert.equal(names[id]??current,previous,'Имя на сайте изменилось');
    names[id]=name;
    fs.writeFileSync(index,html.replace(pattern,'const publishedNames = '+JSON.stringify(names)+';'));
    return [];
}
let busy=false;
async function publish(queue,body,rename=false){
    if(busy)throw Error('Уже идёт публикация');
    const job=rename?null:structuredClone(queue.job(body.id));
    if(job)assert(job.digest && job.digest===body.digest && body.confirm===job.actors[0].species,'Обновите страницу');
    const site=path.join(queue.root,'release-'+require('node:crypto').randomUUID());
    let added=false;
    busy=true;
    try{
        if(job)await inspectFrames(job,queue.dir(job));
        const remote=git(repo,'remote','get-url','origin');
        assert(/^https:\/\/github.com\/EntSprint\/entsprint(?:\.git)?$/i.test(remote));
        assert.equal(remote,git(repo,'remote','get-url','--push','origin'));
        git(repo,'fetch','origin','refs/heads/main');
        git(repo,'worktree','add','--detach',site,git(repo,'rev-parse','FETCH_HEAD'));
        added=true;
        const files=rename?await stageName(site,body):await stageWild(site,queue.dir(job),job,body.name);
        git(site,'add','--','index.html',...files);
        assert.deepEqual(git(site,'diff','--cached','--name-only').split('\n').sort(),['index.html',...files].sort());
        git(site,'diff','--cached','--check');
        const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
        await runChecks(process.execPath,[path.join(site,'scripts/check-actors.cjs')],{cwd:site,timeout:540000,env:{...process.env,CHROME_PATH:fs.existsSync(chrome)?chrome:process.env.CHROME_PATH}});
        if(job)assert.equal(queue.job(job.id).digest,body.digest);
        git(site,'commit','-m','up');
        const sha=git(site,'rev-parse','HEAD');
        git(site,'push','origin','HEAD:refs/heads/main');
        const result={sha,species:body.confirm,name:body.name,at:new Date().toISOString(),files:Object.fromEntries(files.map(f=>[f,digest(fs.readFileSync(path.join(site,f)))]))};
        fs.writeFileSync(path.join(queue.root,body.confirm+'.release.json'),JSON.stringify(result));
        return result;
    }finally{
        busy=false;
        if(added)git(repo,'worktree','remove','--force',site);
    }
}
module.exports={stageWild,publish,stageName,originals};
