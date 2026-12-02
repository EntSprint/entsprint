const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..');fs.mkdirSync(path.join(root,'.private/worker-build'),{recursive:true});
const testing=process.argv.includes('--test');
const bank=testing?Array.from({length:120},(_,i)=>({id:'synthetic_'+i,q:'Synthetic question '+i,options:['A','B','C','D'],correct:i%4})):['questions.json','questions-history-nct.json'].flatMap(file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))).filter(q=>!q.context&&!q.contextId&&!q.image).map(({id,q,options,correct})=>({id,q,options,correct}));
if(bank.length<10||new Set(bank.map(q=>q.id)).size!==bank.length||(!testing&&bank.some(q=>/^synthetic_/.test(q.id))))throw Error('Invalid bank for selected build');
const bankFile=path.join(root,'.private/worker-build',testing?'bank-test.json':'bank.json');fs.writeFileSync(bankFile,JSON.stringify(bank));
require('esbuild').buildSync({entryPoints:[path.join(root,'worker/index.js')],outfile:path.join(root,'.private/worker-build',testing?'index-test.mjs':'index.mjs'),bundle:true,format:'esm',platform:'node',target:'es2022',external:['cloudflare:workers','node:crypto'],banner:{js:"import * as nativeCrypto from 'node:crypto'; const require = name => { if(name === 'node:crypto') return nativeCrypto; throw Error('Unsupported builtin'); };"},alias:{'firebase-functions/v2/https':path.join(root,'worker/errors.cjs'),'gradeup:bank':bankFile},sourcemap:false,minify:true});
console.log(JSON.stringify({privateWorkerPrepared:true,testing,questions:bank.length,deployed:false,sourceAnswersPreviouslyPublic:!testing}));
