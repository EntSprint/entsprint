'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {setTimeout:delay}=require('node:timers/promises');
const {integrate}=require('./avatar-integrate.cjs');
const {check}=require('./avatar-check.cjs');
const {validate,assemble}=require('./avatar-package.cjs');
const repo=path.resolve(__dirname,'..');
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',timeout:120000,stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim();
const pattern=/^(?:index\.html|assets\/actors\/(?:actors-[a-f0-9]{12}\.js|(?:monkey|fox|wolf|leopard|owl)-[a-f0-9]{12}\.webp))$/;
async function verifyLive(script){
    const until=Date.now()+360000;
    for(;;){
        try{return await check(null,script,true);}
        catch(e){
            if(Date.now()>=until)throw Error('Коммит отправлен, Pages не подтверждён. '+e.message);
            await delay(10000);
        }
    }
}
// Bootstrap the journal on laptops that predate the first Pages release.
const initialRelease={
    sha:'dc0dcb9ce14192b3cad79073d6c67f2a1eefd821',
    base:'e8abca2fcd931ddecdc23829d29adc254f019114',
    at:'2026-12-22T06:06:08Z',script:'actors-86810857b4fe.js',status:'Первый выпуск',edits:{}
};
function library(root){
    const file=path.join(root,'library.json');
    const state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{versions:[],saved:{},releases:[initialRelease]};
    let bundle,busy=false;
    const persist=()=>{
        fs.writeFileSync(file+'.tmp',JSON.stringify(state),{flush:true,mode:0o600});
        fs.renameSync(file+'.tmp',file);
    };
    async function get(){
        try{return await (bundle??=assemble(root));}catch(e){bundle=null;throw e;}
    }
    async function update(cmd,body){
        if(!['save','publish','rollback'].includes(cmd))throw Error('Команда');
        if(busy||body.version!==state.versions.length)throw Error('Операция занята или версия изменилась. Обновите страницу.');
        if(cmd==='save'){
            validate({[body.id]:body.edits});
            state.saved[body.id]=body.edits;
            state.versions.push({at:new Date().toISOString(),id:body.id,edits:body.edits});
            persist();return;
        }
        busy=true;
        const site=path.join(root,'pages-'+require('node:crypto').randomUUID());
        let added=false;
        try{
            assert(/^(https:\/\/github.com\/|git@github.com:)EntSprint\/entsprint(\.git)?$/i.test(git(repo,'remote','get-url','origin')));
            assert.equal(git(repo,'remote','get-url','--push','origin'),git(repo,'remote','get-url','origin'));
            assert(!git(repo,'status','--porcelain','--','scripts','avatar-studio','assets/mascots-hd','index.html'),'Сначала сохраните изменения исходного кода в Git');
            git(repo,'fetch','origin','refs/heads/main');
            const base=git(repo,'rev-parse','FETCH_HEAD');
            git(repo,'worktree','add','--detach',site,base);added=true;
            const run=(...args)=>git(site,...args);
            const currentHtml=fs.readFileSync(path.join(site,'index.html'),'utf8');
            const last=state.releases.at(-1);
            const active=currentHtml.match(/assets\/actors\/(actors-[a-f0-9]+\.js)/)?.[1];
            if(last && active!==last.script)throw Error('На сайте уже другая версия. Сверьте журнал с main.');
            let script;
            if(cmd==='rollback'){
                const current=state.releases.at(-1);
                if(!current||current.sha!==body.sha||!/^[a-f0-9]{40}$/.test(body.sha))throw Error('Откат выполняется в обратном порядке');
                run('merge-base','--is-ancestor',current.sha,base);
                run('revert','--no-commit',current.sha);
                script=fs.readFileSync(path.join(site,'index.html'),'utf8').match(/assets\/actors\/(actors-[a-f0-9]+\.js)/)?.[1];
            }else{
                ({script}=await integrate(site,root,state.saved));
            }
            run('add','-A');
            const files=run('diff','--cached','--name-only').split('\n');
            if(!files.includes('index.html'))throw Error('Сайт уже содержит эту версию');
            assert(files.every(f=>pattern.test(f)));
            run('diff','--cached','--check');
            await check(site,script);
            run('commit','-m','up');
            const sha=run('rev-parse','HEAD');
            const entry={sha,base,at:new Date().toISOString(),script,status:'Подготовлено',edits:structuredClone(state.saved)};
            fs.writeFileSync(path.join(root,sha+'.json'),JSON.stringify(entry),{flag:'wx'});
            run('push','origin','HEAD:refs/heads/main');
            entry.status='Отправлено';state.releases.push(entry);persist();
            await verifyLive(script);
            entry.status='Проверено';persist();
        }finally{
            busy=false;
            if(added)git(repo,'worktree','remove','--force',site);
        }
    }
    return {get,update,state};
}
module.exports={library,verifyLive};
