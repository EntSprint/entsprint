'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {rows,drawWild}=require('../scripts/factory-wild.cjs');
const {Queue}=require('../scripts/factory-queue.cjs');
const {stageWild}=require('../scripts/wild-publish.cjs');

test('Wildlife has 100 distinct heads and one release adds only the selected animal',async t=>{
    assert.equal(new Set(rows.map(row=>row[0])).size,100);
    assert.equal(new Set(rows.map(row=>drawWild(row).head)).size,100);
    const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'wild-'));
    const queue=new Queue(root);
    t.after(async()=>{await queue.close();fs.rmSync(root,{recursive:true,force:true,maxRetries:4});});
    const j=await queue.create({prompt:'Фауна - Жираф',targets:['custom'],generator:'vector'});
    await queue.busy;
    assert.equal(j.status,'review',j.error);
    const index=path.join(root,'index.html');
    fs.writeFileSync(index,'    <!-- GradeUp wildlife -->');
    fs.mkdirSync(path.join(root,'assets/actors'),{recursive:true});
    const stage=name=>stageWild(root,queue.dir(j),j,name);
    await assert.rejects(stage('<script>'));
    const files=await stage('Жираф');
    assert.equal(files.length,3);
    assert.ok(files.every(f=>f.startsWith('assets/actors/wild31-')));
    assert.equal(fs.readFileSync(index,'utf8').match(/<script/g).length,1);
    await assert.rejects(stage('Жираф'),/уже на сайте/);
    assert.equal(queue.state.active,null);
});

test('An owner can rename a published animal without changing the catalog or accepting stale edits',async t=>{
    const {stageName}=require('../scripts/wild-publish.cjs');
    const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'rename-'));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    const index=path.join(root,'index.html');
    const html='<script src="./assets/actors/wild1-data.js"></script>\nconst publishedNames = {};';
    fs.writeFileSync(index,html);
    fs.mkdirSync(path.join(root,'assets/actors'),{recursive:true});
    fs.writeFileSync(path.join(root,'assets/actors/wild1-data.js'),'window.wildActors.wild1={"name":"Арыстан"};');
    const rename=(confirm,previous,name)=>stageName(root,{confirm,previous,name});
    await assert.rejects(rename('wild1','Арыстан','<script>'));
    await assert.rejects(rename('../index','Абу','Тим'));
    await assert.rejects(rename('wild2','Тигр','Тим'));
    await rename('monkey','Абу','Тим');
    await rename('wild1','Арыстан','Лев');
    await assert.rejects(rename('monkey','Абу','Арчи'));
    assert.equal(fs.readFileSync(index,'utf8'),html.replace('{}','{"monkey":"Тим","wild1":"Лев"}'));
});
