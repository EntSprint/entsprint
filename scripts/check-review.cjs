const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
for (const file of ['questions.json','questions-history-nct.json','assets/review.js']) {
    assert.ok(read(file) === read('study/'+file), 'Offline copy differs for '+file);
}
const html = read('index.html');
const present = Function(html.slice(html.indexOf('function questionPresentation('),html.indexOf('function formatQuestionHTML('))+';return questionPresentation')();
const bank = ['questions.json','questions-history-nct.json'].flatMap(file=>JSON.parse(read(file)));
const explain = Function(read('assets/review.js')+';return createReview')()(bank);
const tracks=[500,2000,4000];
const ids=Function(read('assets/nct-ids.js')+';return historyIds')();
assert.deepEqual(ids,bank.filter(q=>q.nctLevel).map(q=>q.id));
assert.equal(new Set(bank.map(q=>q.id)).size,bank.length);
assert.equal(bank.filter(q=>!q.nctLevel && !q.kk).length,100);
assert.equal(bank.length,4100);
assert.ok(bank.every(q => !q.id.startsWith('gu-math-') && !q.kk && (!q.subject || q.subject === 'История Казахстана')));
const byId = new Map(bank.map(q=>[q.id,q]));
for (const [id,expected] of Object.entries({
    'nct-hist-date-022': '1382',
    'nct-hist-date-073': '1961',
    'nct-hist-date-076': '1969',
    'hist_2_14': 'Волга и Алтай',
    'nct-grant-25-09': 'Строительство Ново-Илецкой линии.'
})) {
    const q=byId.get(id);
    assert.equal(q.options[q.correct],expected,id);
}
const reasons=new Set();
tracks.forEach((size,i)=>assert.equal(bank.filter(q=>q.nctLevel && q.nctLevel<=i+1).length,size));
let total=0, shared=0, cues=0, recall=0;
for(const q of bank) {
    const question = {...present(q),fullPrompt:q.q,answer:q.correct};
    const {why,alternatives,memory,practice}=explain(question);
    assert.doesNotMatch([q.q,q.context,why,memory,...alternatives].join(' '),
        /Новолинейное укрепление|съезд Советов в Кзыл-Орде после переноса столицы/i,q.id);
    const reverse=explain({...question,options:[...question.options].reverse(),answer:question.options.length-1-question.answer});
    assert.deepEqual(reverse.alternatives.reverse(),alternatives,q.id);
    assert.ok(why && alternatives.length===4,q.id);
    assert.ok(!reasons.has(why.trim()),'Repeated explanation: '+q.id);
    reasons.add(why.trim());
    assert.equal(reverse.why,why,q.id);
    assert.equal(reverse.memory,memory,q.id);
    assert.deepEqual(reverse.practice,practice,q.id);
    if(new Set(alternatives).size<4) shared++;
    if(memory) cues++;
    if(practice) {
        assert.equal(practice.length,2);
        assert.ok(practice.every(text=>text.trim()));
        assert.ok(!practice[0].includes(practice[1]),q.id);
        recall++;
    }
    assert.doesNotMatch([why,memory,...(practice || [])].join(' '),/undefined|NaN|учебник|§/i);
    if(q.id==='u1-25') {
        assert.match(why,/1865.*Берельский курган/);
        assert.match(memory,/Пантусов.*петроглифы/);
        assert.match(alternatives[q.options.indexOf('Виктор Зайберт')],/Ботая/);
    }
    alternatives.forEach((reason,index)=>{
        if(index===q.correct) return assert.equal(reason,null);
        assert.ok(reason && !/undefined|NaN|учебник|§/i.test(reason),q.id+' '+reason);
        assert.notEqual(reason,why,q.id);
        total++;
    });
    if(q.id==='nct-book-early-002') {
        assert.match(why,/Жетысу/);
        assert.match(alternatives[question.options.indexOf('Мукан')],/сыном/);
        assert.match(alternatives[question.options.indexOf('Тон-ябгу')],/VII/);
    }
}
console.log(bank.length+' reviews, '+total+' distractors checked in both orders');
console.log({tracks,shared,cues,recall});
