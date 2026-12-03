'use strict';
// Imports reviewed questions only. It never invents a question or an answer.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {validatePaidBank,paidTiers}=require('../functions/paid-bank.cjs');
const root=path.resolve(__dirname,'..'),privateRoot=path.join(root,'.private');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function inside(file,dir){const relative=path.relative(fs.realpathSync(dir),fs.realpathSync(file));return !relative.startsWith('..')&&!path.isAbsolute(relative);}
function buildReviewedBank(rows, published) {
 if(!Array.isArray(rows)||!rows.length||rows.length>10000)throw Error('Expected reviewed question rows');
 const bank={},provenance=[];
 for(const row of rows){
  if(!row||row.approved!==true||!paidTiers.includes(row.tier)||!row.source||
    typeof row.source.file!=='string'||!Number.isSafeInteger(row.source.page)||row.source.page<1||
    !/^[a-f0-9]{64}$/.test(row.source.sha256||''))throw Error('Every question requires approval and an exact source page/hash');
  const file=path.resolve(root,row.source.file);
  if(!fs.existsSync(file)||(!inside(file,privateRoot)&&!inside(file,path.join(root,'nct_sources')))||!fs.statSync(file).isFile())throw Error('Use a private lesson source');
  const digest=sha(fs.readFileSync(file));if(digest!==row.source.sha256)throw Error('Source changed since review');
  (bank[row.tier]??=[]).push(Object.fromEntries(['id','q','options','correct'].map(key=>[key,row[key]])));
  provenance.push({id:row.id,tier:row.tier,source:{file:path.relative(root,file).replaceAll('\\','/'),page:row.source.page,sha256:digest}});
 }
 return {bank:validatePaidBank(bank,published),provenance};
}
function main(){
 const [inputName,outputName]=process.argv.slice(2);
 if(!inputName||!outputName)throw Error('Usage: node scripts/import-paid-bank.cjs .private/reviewed.json .private/paid-questions.json');
 const input=path.resolve(inputName),output=path.resolve(outputName);
 if(!inside(input,privateRoot)||!inside(path.dirname(output),privateRoot)||fs.existsSync(output)||fs.existsSync(output+'.sources.json'))throw Error('Use new files inside .private');
 const published=['questions.json','questions-history-nct.json'].flatMap(file=>JSON.parse(fs.readFileSync(path.join(root,file))));
 const {bank,provenance}=buildReviewedBank(JSON.parse(fs.readFileSync(input)),published);
 fs.writeFileSync(output+'.sources.json',JSON.stringify({bankSha256:sha(JSON.stringify(bank)),questions:provenance},null,2),{flag:'wx',mode:0o600});
 fs.writeFileSync(output,JSON.stringify(bank),{flag:'wx',mode:0o600});
 console.log(JSON.stringify({imported:Object.fromEntries(Object.entries(bank).map(([tier,rows])=>[tier,rows.length])),provenanceVerified:true,deployed:false}));
}
module.exports={buildReviewedBank};
if(require.main===module)try{main();}catch{console.error('Import stopped. Verify private input, approvals, source hashes, unique questions and unused output path.');process.exitCode=1;}
