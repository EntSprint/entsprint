const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/\r\n/g,'\n');
const baseline = cp.execFileSync('git',['show','f95879c:index.html'],{cwd:root,maxBuffer:8e6}).toString().replace(/\r\n/g,'\n');
const between = (text,start,end) => text.slice(text.indexOf(start),text.indexOf(end,text.indexOf(start)));
let scripts=0;
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if(/\bsrc\s*=/.test(match[1])) continue;
  cp.execFileSync(process.execPath,['--check'],{input:match[2],stdio:['pipe','pipe','pipe']});scripts++;
}
cp.execFileSync(process.execPath,['--check',path.join(root,'config.js')]);
const ids = text => [...text.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]).sort();
// Only the retired controls is exempt from the pre-redesign ID check.
const retired = new Set(['achievements','journey','journeyBox','xpTitle','xpFill','week','goals','league','remind','mistakeSet','quickStart','connection','retryDialog','retryTitle','retryList','retryButton','retryCount','optionReasons']);
const baselineIds = ids(baseline).filter(id => !retired.has(id)), actualIds = ids(html);
assert.ok(!actualIds.some(id=>retired.has(id)), 'Retired controls must stay removed');
assert.equal(new Set(actualIds).size, actualIds.length, 'Static HTML IDs must be unique');
assert.deepEqual(actualIds.filter(id => baselineIds.includes(id)), baselineIds, 'Existing static HTML IDs must stay unchanged');
const logic = (source,start,end) => between(source,start,end).replace('Разберите ошибки.', 'Попробуй ещё раз!').replace(/^ +.*(?:Не хватает |Начислено ).*$/gm,'');
for(const [start,end] of [
  ['const AVATAR_CATALOG =','function loadJson('],
  ['function loadJson(','function shuffled('],
  ['function initializeGradeWallet(','function renderGradeQuests('],
  ['const price = ITEM_PRICES[value];','function validateRegistration(']
]) {
  // Only compare valid ranges; no production economy or Firebase code may change.
  if(html.includes(end)&&baseline.includes(end)) assert.equal(logic(html,start,end),logic(baseline,start,end),`Unchanged logic: ${start}`);
}
assert.equal(fs.readFileSync(path.join(root,'CNAME'),'utf8').trim(),cp.execFileSync('git',['show','f95879c:CNAME'],{cwd:root}).toString().trim());
assert.ok(!/user-scalable\s*=\s*no|maximum-scale/i.test(html),'Browser zoom remains enabled');
const added = cp.execFileSync('git',['diff','--unified=0','--','index.html'],{cwd:root}).toString().split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++')).join('\n');
assert.ok(!/[\u2013\u2014]/u.test(added),'New code uses short hyphens');
const context = vm.createContext({console,localStorage:{getItem:()=>null}});
vm.runInContext("let mode='learn';const displayedQuestions=new Map();",context);
vm.runInContext(between(html,'function studyHTML(', 'function renderHistoryTracks('),context);
vm.runInContext(between(html,'function escapeHtml(', 'function ensureAudioContext('),context);
vm.runInContext(between(html,'function formatQuestionHTML(', 'function renderQuestion('),context);
vm.runInContext(between(html,'function questionPresentation(','function formatQuestionHTML('),context);
vm.runInContext(between(html,'function shuffled(','async function loadQuestions('),context);
let expanded=0;
let total=0;
for(const file of ['questions.json','questions-history-nct.json']) {
  for(const record of JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))) {
    total++;
    if (record.nctLevel) {
      assert.ok(record.nctTopic>=1 && record.nctTopic<=55 && record.nctSection>=1 && record.nctSection<=7,record.id+' topic');
    }
    assert.ok(record.explanation?.trim(), record.id+' explanation');
    assert.ok(!record.sources && !/учебник|параграф|§|печатные страницы|материала[хм] (?:урока|курса)|в указателе|в главе |в биографическом разделе|указатель различает/iu.test(JSON.stringify(record)),record.id+' citation');
    context.input = {...record,answer:record.correct};
    const presentation = vm.runInContext('questionPresentation(input)',context);
    context.promptText = presentation.q;
    for (const expression of ['formatQuestionHTML(promptText)','studyHTML(input.explanation)','studyHTML(input.options[input.correct])']) {
      assert.match(vm.runInContext(expression,context), /class="study-key"/, record.id+' '+expression);
    }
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
console.log(JSON.stringify({inlineScriptsChecked:scripts,questions:total,expandedQuestions:expanded,shuffleChecks:total*5,idsPreserved:ids(html).length,criticalLogicUnchanged:true}));
