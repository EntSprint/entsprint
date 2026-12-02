const path=require('node:path'),fs=require('node:fs');
const { validatePaidBank } = require('../functions/paid-bank.cjs');
const root=path.resolve(__dirname,'..');fs.mkdirSync(path.join(root,'.private/worker-build'),{recursive:true});
const testing=process.argv.includes('--test');
const published = testing ? [] : ['questions.json','questions-history-nct.json'].flatMap(file => JSON.parse(fs.readFileSync(path.join(root,file),'utf8')));
const bank=testing?Array.from({length:120},(_,i)=>({id:'synthetic_'+i,q:'Synthetic question '+i,options:['A','B','C','D'],correct:i%4})):published.filter(q=>!q.context&&!q.contextId&&!q.image).map(({id,q,options,correct})=>({id,q,options,correct}));
if(bank.length<10||new Set(bank.map(q=>q.id)).size!==bank.length||(!testing&&bank.some(q=>/^synthetic_/.test(q.id))))throw Error('Invalid bank for selected build');
const bankFile=path.join(root,'.private/worker-build',testing?'bank-test.json':'bank.json');fs.writeFileSync(bankFile,JSON.stringify(bank));
const paidSource = path.join(root, '.private/paid-questions.json');
const paidBank = validatePaidBank(testing ? Object.fromEntries(['pro', 'ultra'].map(tier => [tier,
  Array.from({length: 20}, (_, index) => ({id: `paid_${tier}_${index}`, q: `Synthetic ${tier} question ${index}`, options: ['A','B','C','D'], correct: index % 4}))
])) : fs.existsSync(paidSource) ? JSON.parse(fs.readFileSync(paidSource, 'utf8')) : {}, published);
const paidFile = path.join(root, '.private/worker-build', testing ? 'paid-test.json' : 'paid.json');
fs.writeFileSync(paidFile, JSON.stringify(paidBank));
require('esbuild').buildSync({entryPoints:[path.join(root,'worker/index.js')],outfile:path.join(root,'.private/worker-build',testing?'index-test.mjs':'index.mjs'),bundle:true,format:'esm',platform:'node',target:'es2022',external:['cloudflare:workers','node:crypto'],banner:{js:"import * as nativeCrypto from 'node:crypto'; const require = name => { if(name === 'node:crypto') return nativeCrypto; throw Error('Unsupported builtin'); };"},alias:{'firebase-functions/v2/https':path.join(root,'worker/errors.cjs'),'gradeup:bank':bankFile,'gradeup:paid-bank':paidFile},sourcemap:false,minify:true});
console.log(JSON.stringify({privateWorkerPrepared:true,testing,questions:bank.length,deployed:false,sourceAnswersPreviouslyPublic:!testing}));
