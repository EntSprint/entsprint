// Check every option order against the original review, including expanded letter choices.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(require.resolve('../index.html'),'utf8');
const course = Function(fs.readFileSync(require.resolve('../assets/math.js'),'utf8')+';return mathCourse')();
const present = Function(html.slice(html.indexOf('function questionPresentation('),html.indexOf('function formatQuestionHTML('))+';return questionPresentation')();
const bank = [...require('../questions.json'),...require('../questions-history-nct.json')];
const review = Function(fs.readFileSync(require.resolve('../assets/review.js'),'utf8')+';return createReview')()(bank);
const orders = values => values.length ? values.flatMap(i=>orders(values.filter(x=>x!==i)).map(rest=>[i,...rest])) : [[]];
const permutations = orders([0,1,2,3]);
let total = 0;
const ru = course('ru'), kk = course('kk');
assert.deepEqual(ru.map(q=>[q.id,q.answer,q.options]),kk.map(q=>[q.id,q.answer,q.options]));
assert.equal(new Set([...bank,...ru].map(q=>q.id)).size,bank.length+ru.length);
for (const record of [...bank,...ru,...kk]) {
    const q = {...present(record), fullPrompt:record.q, answer:record.correct ?? record.answer};
    assert.equal(q.options.length,4);
    assert.equal(new Set(q.options).size,4,record.id);
    assert.ok(q.options[q.answer] && q.explanation,record.id);
    const reason = review(q);
    for (const order of permutations) {
        const shuffled = {...q,options: order.map(i=>q.options[i]),answer:order.indexOf(q.answer)};
        const details = review(shuffled);
        assert.equal(shuffled.options[shuffled.answer], q.options[q.answer], q.id);
        assert.equal(details.why,reason.why,q.id);
        assert.equal(details.memory,reason.memory,q.id);
        assert.deepEqual(details.practice,reason.practice,q.id);
        details.alternatives.forEach((text,i)=>assert.equal(text,reason.alternatives[order[i]],q.id));
        total++;
    }
}
console.log(total+" option orders passed");
