const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const html = read('index.html');
const present = Function(html.slice(html.indexOf('function questionPresentation('),html.indexOf('function formatQuestionHTML('))+';return questionPresentation')();
const bank = ['questions.json','questions-history-nct.json'].flatMap(file=>JSON.parse(read(file)));
const explain = Function(read('assets/review.js')+';return createReview')()(bank);
let total=0;
for(const q of bank) {
    const question = {...present(q),fullPrompt:q.q,answer:q.correct};
    const {why,alternatives}=explain(question);
    const reverse=explain({...question,options:[...question.options].reverse(),answer:question.options.length-1-question.answer});
    assert.deepEqual(reverse.alternatives.reverse(),alternatives,q.id);
    assert.ok(why && alternatives.length===4,q.id);
    alternatives.forEach((reason,index)=>{
        if(index===q.correct) return assert.equal(reason,null);
        assert.ok(reason && !/undefined|NaN|учебник|§/i.test(reason),q.id+' '+reason);
        total++;
    });
    if(q.id==='nct-book-early-002') {
        assert.match(why,/Жетысу/);
        assert.match(alternatives[question.options.indexOf('Мукан')],/сыном/);
        assert.match(alternatives[question.options.indexOf('Тон-ябгу')],/VII/);
    }
}
console.log(bank.length+' reviews, '+total+' distractors checked in both orders');
