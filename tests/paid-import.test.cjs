const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {buildReviewedBank}=require('../scripts/import-paid-bank.cjs');
test('Paid importer requires source integrity, explicit approval and private provenance',()=>{
 const root=path.resolve(__dirname,'..'),file=path.join(root,'.private','import-fixture-'+randomUUID()+'.txt');
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'Synthetic lesson content');
 try{
  const source={file:path.relative(root,file),page:1,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
  const rows=Array.from({length:10},(_,i)=>({tier:'pro',id:'paid_fixture_'+i,q:'Synthetic private question '+i,options:['A','B'],correct:0,approved:true,source}));
  const result=buildReviewedBank(rows,[]);assert.equal(result.bank.pro.length,10);assert.equal(result.provenance.length,10);
  assert.ok(!('source' in result.bank.pro[0]));assert.equal(result.provenance[0].source.sha256,source.sha256);
  const denied=structuredClone(rows);denied[0].approved=false;assert.throws(()=>buildReviewedBank(denied,[]));
  assert.throws(()=>buildReviewedBank(rows,[{q:rows[0].q}]));
  const publicSource=structuredClone(rows);publicSource[0].source.file='questions.json';assert.throws(()=>buildReviewedBank(publicSource,[]));
  fs.writeFileSync(file,'Changed after approval');assert.throws(()=>buildReviewedBank(rows,[]),/Source changed/);
 }finally{fs.unlinkSync(file);}
});
