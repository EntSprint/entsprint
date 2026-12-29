const fs=require("node:fs");
process.chdir(require('path').join(__dirname,'../www'));
const html=fs.readFileSync('index.html','utf8');
const present=Function(html.slice(html.indexOf('function questionPresentation('),html.indexOf('function formatQuestionHTML('))+"; return questionPresentation;")();
const qs=['questions.json','questions-history-nct.json'].flatMap(f=>JSON.parse(fs.readFileSync(f,'utf8'))).map(q=>({...q,answer:q.correct}));
const review=Function(fs.readFileSync('assets/review.js','utf8')+';return createReview;')()(qs);
function permutations(a) {return a.length?a.flatMap((x,i)=>permutations(a.filter(v=>v!==x)).map(t=>[x,...t])):[[]]}
let count=0,missing=new Set(),differ=new Set(),justAnswer=new Set(),zero=new Set(),generic=new Set();
const perm=permutations([0,1,2,3]);
for(const raw of qs){
  const q={...present(raw),fullPrompt:raw.q};
  const base=review(q);
  if(!base.why||typeof base.why!=="string"||!base.why.trim()) zero.add(q.id);
  if(base.why===q.options[q.answer])justAnswer.add(q.id);
  for(const arr of perm){
    const x={...q,options:arr.map(i=>q.options[i]),answer:arr.indexOf(q.answer)};
    const y=review(x);
    if(y.why!==base.why||x.options[x.answer]!==q.options[q.answer])differ.add(x.id);
    for(const [i,v] of y.alternatives.entries()){
      if(arr[i]!==q.answer && (!v||!v.trim()))missing.add(q.id);
      if(v!==base.alternatives[arr[i]]) differ.add(q.id);
      if(v?.includes("Искомое событие относится"))generic.add(q.id);
    }
    count++;
  }
}
console.log({count,missing:missing.size,differ:differ.size,justAnswer:justAnswer.size,zero:zero.size,generic:generic.size});
console.log("differences",Array.from(differ).slice(0,7));

const assert=require('node:assert/strict');
for(const bad of [missing,differ,justAnswer,zero,generic])assert.equal(bad.size,0);
assert.equal(count,99840);
for (const q of qs.filter(q=>q.kk)){
 for(const arr of perm){
   const x={...q,...q.kk,kz:true,options:arr.map(i=>q.options[i]),answer:arr.indexOf(q.answer)};
   const y=review(x);assert.equal(y.why,q.kk.explanation);assert.equal(y.alternatives.filter(Boolean).length,3);
 }
}
console.log('Kazakh explanations for 60 x 24 orders passed')
