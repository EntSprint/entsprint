'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { browser } = require('../scripts/factory-quality.cjs');
const { createServer } = require('../scripts/serve-avatar-factory.cjs');

test('Avatar Factory - review real Abu, change motion, publish locally and roll back', {
    timeout: 150000
}, async t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-ui-'));
    const server = createServer({root});
    let b;
    t.after(async () => {
        if (b) await b.close();
        if (server.listening) await new Promise(resolve => server.close(resolve));
        fs.rmSync(root, {recursive:true, force:true, maxRetries:5});
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    b = await browser();
    const page = await b.newPage({ reducedMotion:'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (!r.url().startsWith(origin+'/')) errors.push(r.url()); });
    await page.goto(origin+'/factory.html');
    const click = selector => page.locator(selector).click();
    async function review(count) {
        await page.waitForFunction(n => document.querySelectorAll('#queue article').length === n
            && ((!document.querySelector('#approve').hidden && !document.querySelector('#approve').disabled)
                || !document.querySelector('#error').hidden || document.querySelector('#status').textContent.includes('Ошибка')),
            count, {timeout:50000});
        assert.equal(await page.locator('#error').textContent(), '');
        assert.equal(server.queue.state.jobs[0].status,'review',await page.locator('#status').textContent());
    }
    await click('#dock [href="#/wardrobe"]');
    await click('#submit');
    await review(1);
    const original = server.queue.state.jobs[0].id;
    assert.equal(await page.locator('#title').textContent(), 'Абу');
    assert.equal(await page.locator('#play').textContent(),'Пуск');
    await click('#gallery summary');
    assert.equal(await page.locator('#poses canvas').count(),10);
    await click('#poses button:nth-child(3)');
    assert.equal(await page.locator('#motion').inputValue(),'correct');
    assert.equal(await page.locator('#items button').count(),3);
    await click('#sheet');
    await page.locator('#contact img').waitFor();
    assert.equal(await page.locator('#contact img').evaluate(img=>img.naturalWidth),1232);
    const pixels = () => page.locator('#scene').evaluate(c => c.toDataURL());
    const before = await pixels();
    await click('#items button:first-child');
    assert.ok(await pixels() !== before, 'Removing clothing changes the canvas');
    await click('#items button:first-child');
    await click('#approve');
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Опубликовано') || !document.querySelector('#error').hidden);
    assert.equal(await page.locator('#error').textContent(),'');
    assert.equal(server.queue.state.active, original);
    await click('#edit');
    await page.selectOption('#joint','head');
    await page.locator('#angle').press('ArrowRight');
    await click('#key');
    await click('#undo');
    assert.equal(await page.locator('#keys button').count(),0);
    await click('#redo');
    assert.equal(await page.locator('#keys button').count(),2);
    for (const width of [320,360,375,390,412,430,768,1024,1440,1920]) {
        await page.setViewportSize({width,height:800});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await click('#version');
    await review(2);
    assert.equal(server.queue.state.jobs[0].actors[0].edits.head.frames[0].angle,1);
    await click('#approve');
    await page.locator('#rollback').waitFor();
    assert.notEqual(server.queue.state.active,original);
    page.once('dialog', d => d.accept());
    await click('#rollback');
    await page.waitForFunction(id => document.querySelector('#download').href.endsWith(id), original);
    assert.equal(server.queue.state.active, original);
    assert.deepEqual(errors, []);
});

test('Factory on mobile - reference preview, palette and queue controls', {timeout:30000}, async t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-mobile-'));
    const server = createServer({root});
    let b;
    t.after(async () => {
        if (b) await b.close();
        if (server.listening) await new Promise(resolve => server.close(resolve));
        fs.rmSync(root, {recursive:true, force:true, maxRetries:5});
    });
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    b = await browser();
    const page = await b.newPage({viewport:{width:320,height:720}});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/factory.html');
    await page.click('#dock [href="#/queue"]');
    await page.click('#stop');
    await page.waitForFunction(() => document.querySelector('#stop').textContent.includes('Продолжить'));
    await page.click('#dock [href="#/create"]');
    const image = path.resolve(__dirname,'../assets/mascots-abu/idle.webp');
    await page.waitForSelector('#image');
    await page.setInputFiles('#image', image);
    await page.waitForSelector('#thumbnails img');
    assert.equal(await page.locator('#custom').getAttribute('aria-pressed'), 'true');
    await page.selectOption('#purpose','palette');
    assert.equal(await page.locator('#targets [data-id=abu]').getAttribute('aria-pressed'), 'true');
    await page.click('#submit');
    await page.waitForSelector('#work',{timeout:5000});
    const [job] = server.queue.state.jobs;
    assert.equal(job.status,'queued');
    assert.match(job.prompt,/цвета по референсу/);
    assert.deepEqual(job.targets,['abu']);
    assert.equal(job.imageCount,1);
    for (const width of [320,390,768,1440]) {
        await page.setViewportSize({width,height:720});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
    }
    page.once('dialog', d => d.accept());
    await page.getByRole('button',{name:'Отменить',exact:true}).click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Отменено'));
    await page.click('#stop');
    await page.waitForFunction(() => document.querySelector('#stop').textContent.includes('Приостановить'));
    assert.equal(server.queue.state.stopped,false);
    assert.deepEqual(errors,[]);
});

test('Unified mobile library - create, approve, dress a copy and reopen via legacy link', {timeout:150000}, async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'factory-library-ui-'));
    const server=createServer({root});
    const b=await browser();
    t.after(async()=>{
        await b.close();
        await new Promise(resolve=>server.close(resolve));
        await server.queue.busy;
        fs.rmSync(root,{recursive:true,force:true,maxRetries:5});
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await b.newPage({viewport:{width:360,height:760},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/factory.html');
    await page.click('#shelf .primary');
    await page.selectOption('#generator','vector');
    async function create(count){
        await page.click('#submit');
        await page.waitForFunction(n=>document.querySelectorAll('#queue article').length===n &&
            !document.querySelector('#approve').hidden && !document.querySelector('#approve').disabled,count,{timeout:50000});
        assert.equal(server.queue.state.jobs[0].status,'review');
    }
    await create(1);
    const draft=server.queue.state.jobs[0];
    const originalDigest=draft.digest;
    await assert.rejects(server.queue.release({id:draft.id,digest:originalDigest,name:'<bad>'}),/имя/);
    await assert.rejects(server.queue.release({id:draft.id,digest:'old',name:'Огонёк'}),/просмотр/);
    assert.equal(draft.digest,originalDigest);
    await page.click('#randomName');
    const suggestion=await page.inputValue('#actorName');
    assert.match(suggestion,/^[А-Яа-яЁё -]+$/u);
    await page.click('#randomName');
    assert.notEqual(await page.inputValue('#actorName'),suggestion);
    await page.locator('#nameChoices button').first().click();
    assert.equal(await page.inputValue('#actorName'),await page.locator('#nameChoices button').first().textContent());
    await page.fill('#actorName','Max');
    await page.click('#approve');
    assert.equal(await page.locator('#actorName').evaluate(el=>el.validity.valid),false);
    await page.fill('#actorName','   ');
    await page.click('#approve');
    assert.equal(draft.status,'review');
    await page.fill('#actorName','  Огонёк  ');
    await page.click('#approve');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Опубликовано'));
    const original=server.queue.state.jobs[0];
    assert.equal(original.actors[0].name,'Огонёк');
    assert.notEqual(original.digest,originalDigest);
    const manifest=JSON.parse(fs.readFileSync(path.join(root,original.id,'manifest.json')));
    assert.equal(manifest.actors[0].name,'Огонёк');
    const active=await (await fetch(origin+'/factory/actor/active/custom/')).json();
    assert.equal(active.actor.name,'Огонёк');
    assert.equal(await page.locator('#portraits strong').last().innerText(),'Огонёк');
    const before=JSON.stringify(original.actors);
    await page.getByRole('button',{name:'Скрыть из библиотеки'}).click();
    await page.waitForFunction(()=>!document.querySelector('#portraits canvas') && document.querySelector('#baseJob').length===1);
    assert.equal(server.queue.state.active,original.id);
    await page.getByRole('button',{name:'Вернуть в библиотеку'}).click();
    await page.waitForFunction(()=>document.querySelector('#baseJob').length===2);
    await page.click('#dock a:nth-child(2)');
    await page.click('#portraits a:last-child');
    await page.click('#dress');
    await page.waitForSelector('#baseJob');
    assert.equal(await page.inputValue('#baseJob'),original.id);
    await page.fill('#prompt','Синее худи и белые кроссовки');
    await create(2);
    const copy=server.queue.state.jobs[0];
    assert.equal(copy.baseJob,original.id);
    assert.equal(copy.model,null);
    assert.equal(JSON.stringify(original.actors),before);
    assert.equal(copy.actors[0].items.length,2);
    for(const l of original.actors[0].layers)
        assert.equal(copy.actors[0].hashes[l.src],original.actors[0].hashes[l.src]);
    await assert.rejects(server.queue.create({prompt:'Худи',baseJob:'missing',generator:'vector'}));
    const checked=await server.queue.create(copy,copy,{recheck:true});
    await server.queue.busy;
    assert.equal(checked.status,'review',checked.error);
    assert.deepEqual(checked.actors,copy.actors);
    await page.goto(origin+'/factory-library.html');
    await page.waitForSelector('#library canvas');
    await page.getByText('Все пять',{exact:true}).click();
    await page.locator('#library canvas').nth(4).waitFor();
    await page.click('#dock a:first-child');
    await page.locator('#portraits canvas').nth(1).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
    assert.deepEqual(errors,[]);
});

test('Russian names fit the species and avoid taken names',async()=>{
    const {availableNames,validName}=await import('../avatar-studio/factory-names.mjs');
    for(const name of ['Жұлдыз','Max','Тай-2','Мэй!',' ','Вася--Кот']) assert.equal(validName(name),false);
    for(const name of ['Огонёк','Винни-Пух','Крошка Енот']) assert.ok(validName(name));
    const panda=availableNames('red-panda','',['огонек']);
    assert.ok(panda.includes('Мэй') && !panda.includes('Огонёк'));
    const hippo=availableNames('custom','Создай бегемота',[]);
    assert.ok(hippo.includes('Глория') && !hippo.includes('Мэй'));
    assert.deepEqual(availableNames('hippo','',hippo),[]);
    for(const species of ['hippo','red-panda','bear','rabbit','cat','raccoon','custom'])
        assert.ok(availableNames(species,'',[]).every(validName));
});
