const fs=require('fs'), assert=require('assert/strict'),pw=require('playwright');
(async()=>{
const host='http://127.0.0.1:8791';
const srv=require('node:child_process').spawn(process.execPath,['server.cjs'],{env:{...process.env,GU_TEST:'1',PORT:'8791'}});
process.on('exit',()=>srv.kill());
const adm=await new Promise((resolve,reject)=>{
 srv.once('exit',()=>reject(Error('Test server stopped')));
 srv.stdout.on('data',buf=>{const m=String(buf).match(/Owner (\w+)/);if(m)resolve(m[1])});
});
async function call(action,data={},key='',status=200){
 const r=await fetch(host+'/api',{method:'POST',headers:{'x-session':key,origin:host,'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
 assert.equal(r.status,status,action);return r.json()
}
await call('list',{},'',400);
const {uid,code}=await call('issue',{},adm), {session}=await call('login',{code});
await call('login',{code},'',400);
const qs=require("../www/questions.json");
for(let i=0;i<10;i++)await call('answer',{task:qs[i].id,choice:qs[i].correct},session);
assert.equal((await call('answer',{task:qs[0].id,choice:qs[0].correct},session)).xp,100);
assert.equal((await call('buy',{sku:'canvas_blue'},session)).coins,5);
await call('buy',{sku:'canvas_blue'},session,400);
const {ref}=await call('order',{tier:'PRO'},session);
await call('confirm',{ref,receipt:'mock0001'},session,400);
assert.equal((await call('confirm',{ref,receipt:'mock0001'},adm)).tier,'PRO');
await call('confirm',{ref,receipt:'mock0001'},adm,400);
await call('block',{id:uid},adm);await call('me',{},session,400);
console.log('API tests passed');
const browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH});
try{
const ctx=await browser.newContext({viewport:{width:360,height:740}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
const panel=await ctx.newPage();await panel.goto(host+'/admin');await panel.fill('#key',adm);await panel.click('#auth button');await panel.waitForSelector('#desk');await panel.click('[data-tab=orders]');await panel.click('[data-tab=users]');await panel.close();
const u=await call('issue',{},adm);
await p.goto(host+'/');
await p.waitForFunction(()=>document.getElementById('connection').textContent==='Скачано');
await p.screenshot({path:'../welcome-new.png'});
await p.click('#quickStart');await p.click('[data-pace=detail]');await p.waitForFunction(()=>questions.length===4160);
await p.click('#achievements');await p.fill('#invite',u.code);await p.click('#join');await p.waitForSelector('#plans',{state:'visible'});await p.keyboard.press('Escape');
await p.click('[data-subject="Мат. грамотность"]');
await p.waitForFunction(()=>currentQuestion?.kk);
await p.click('#switchLang');assert.ok(await p.evaluate(()=>currentQuestion.kz));
const answer=()=>p.evaluate(()=>{let q=currentQuestion;if(q.options[q.answer]!==document.querySelectorAll('#optionsList button')[q.answer].children[1].textContent) throw Error('text');document.querySelectorAll('#optionsList button')[q.answer].click()});
await answer();await p.waitForSelector('#answerReview');await p.waitForFunction(async()=> (await clubCall('me')).xp===10);
await p.screenshot({path:'../math-new.png'});
await p.click('#nextPractice');
await p.evaluate(()=>{let q=currentQuestion;document.querySelectorAll('#optionsList .option')[(q.answer+1)%4].click();updateProgress()});
assert.deepEqual(await p.evaluate(()=>['Math','Hist'].map(t=>document.getElementById('progressErrors-'+t).textContent)),['1','0']);
await answer();await p.click('#nextPractice');
await p.click('[data-subject="История Казахстана"]');
await p.waitForFunction(()=>currentQuestion?.id.startsWith('u1-'));
await ctx.setOffline(true);await p.reload();await p.waitForFunction(()=>questions.length===4160&&currentQuestion);
for(const width of [320,360,375,390,412,768,900,1024,1280,1440]){
 await p.setViewportSize({width,height:780});
 const size=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
 console.log(width,size);assert.equal(size[0],size[1]);if([360,1280].includes(width))await p.screenshot({path:'../gu'+width+'.png'});
}
await p.setViewportSize({width:360,height:780});
await p.click('[data-history-track="3"]');await p.waitForFunction(()=>baseQuestions.length===4000);
await answer();await p.waitForSelector('#answerReview');
await p.click('#achievements');await p.screenshot({path:'../stats-new.png'});await p.keyboard.press('Escape');
for(const sel of ['#avatarNav','#leadersNav','#menuNav','#practiceNav'])await p.click(sel);
assert.deepEqual(errors,[]);console.log('Offline 4160, club XP, 4000 track, navigation, math language passed');
}finally{await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exit(1)})
