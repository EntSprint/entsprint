const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/\r\n/g,'\n');
const baseline = cp.execFileSync('git',['show','404585e:index.html'],{cwd:root,maxBuffer:8e6}).toString().replace(/\r\n/g,'\n');
const between = (text,start,end) => text.slice(text.indexOf(start),text.indexOf(end,text.indexOf(start)));
let scripts=0;
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if(/\bsrc\s*=/.test(match[1])) continue;
  cp.execFileSync(process.execPath,['--check'],{input:match[2],stdio:['pipe','pipe','pipe']});scripts++;
}
cp.execFileSync(process.execPath,['--check',path.join(root,'config.js')]);
// Updating a legacy marker must never erase progress, purchases, sessions or unrelated storage.
for(const marker of [undefined,'legacy-marker']) {
  const saved = new Map([['ent_accounts_v2','[{"fullName":"QA","coins":50,"ownedItems":["wolf"]}]'],['ent_profile_v2','{"fullName":"QA"}'],['unrelated-key','keep']]);
  if(marker)saved.set('ent_global_reset',marker);
  const original = new Map(saved);
  const localStorage = {getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value),clear:()=>assert.fail('No global storage reset is permitted')};
  const bootstrap = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].find(m=>! /\bsrc\s*=/.test(m[1]));
  vm.runInNewContext(bootstrap[2],{localStorage});
  for(const [key,value]of original)if(key!=='ent_global_reset')assert.equal(saved.get(key),value);
  assert.equal(saved.get('ent_global_reset'),'fresh-start-2026-11-19');
}
const ids = text => [...text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]).sort();
const baselineIds = ids(baseline), actualIds = ids(html);
assert.equal(new Set(actualIds).size, actualIds.length, 'Static HTML IDs must be unique');
assert.deepEqual(actualIds.filter(id => baselineIds.includes(id)), baselineIds, 'Existing static HTML IDs must stay unchanged');
for(const [start,end] of [
  ['const AVATAR_CATALOG =','const MASCOT_GARMENT_PATHS ='],
  ['const ITEM_PRICES =','function rewardForClaim(']
]) {
  // Visual catalog and legacy prices remain unchanged. Security logic has dedicated emulator tests.
  if(html.includes(end)&&baseline.includes(end)) assert.equal(between(html,start,end),between(baseline,start,end),`Unchanged logic: ${start}`);
}
assert.equal(fs.readFileSync(path.join(root,'CNAME'),'utf8').trim(),cp.execFileSync('git',['show','404585e:CNAME'],{cwd:root}).toString().trim());
assert.ok(!/user-scalable\s*=\s*no|maximum-scale/i.test(html),'Browser zoom remains enabled');
const added = cp.execFileSync('git',['diff','--unified=0','--','index.html'],{cwd:root}).toString().split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++')).join('\n');
assert.ok(!/[\u2013\u2014]/u.test(added),'New code uses short hyphens');
const context = vm.createContext({console});
vm.runInContext("let mode='learn';const displayedQuestions=new Map();",context);
vm.runInContext(between(html,'function questionPresentation(','function formatQuestionHTML('),context);
vm.runInContext(between(html,'function shuffled(','async function loadQuestions('),context);
let expanded=0;
let total=0;
for(const file of ['questions.json','questions-history-nct.json']) {
  for(const record of JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))) {
    total++;
    context.input = {...record,answer:record.correct};
    const presentation = vm.runInContext('questionPresentation(input)',context);
    assert.equal(presentation.options.length,record.options.length);
    if(presentation.q!==record.q) {
      expanded++;
      assert.equal(new Set(presentation.options).size,record.options.length);
      record.options.forEach((label,i)=>assert.ok(presentation.options[i].startsWith(`${label}. `)));
    } else assert.deepEqual(Array.from(presentation.options),record.options);
    for(let i=0;i<5;i++) {
      const prepared = vm.runInContext('prepareDisplayedQuestion(input)',context);
      assert.equal(prepared.options[prepared.answer],presentation.options[record.correct],record.id);
      assert.deepEqual([...prepared.options].sort(),[...presentation.options].sort());
    }
    vm.runInContext("mode='exam'; displayedQuestions.clear();",context);
    assert.equal(vm.runInContext('prepareDisplayedQuestion(input) === prepareDisplayedQuestion(input)',context),true,'Exam choices remain stable');
    vm.runInContext("mode='learn'; displayedQuestions.clear();",context);
  }
}
context.input={q:'Задание А. Первый Б. Второй В. Третий Г. Четвёртый',options:['А-1','Б-2','В-3','Г-4']};
assert.equal(vm.runInContext('questionPresentation(input)===input',context),true,'Matching tasks stay unchanged');
context.input={q:'Задание А. Первый А. Неоднозначный',options:['А','Б']};
assert.equal(vm.runInContext('questionPresentation(input)===input',context),true,'Ambiguous labels stay unchanged');
console.log(JSON.stringify({inlineScriptsChecked:scripts,questions:total,expandedQuestions:expanded,shuffleChecks:total*5,idsPreserved:baselineIds.length,visualCatalogPreserved:true}));
