// Offline planner only. Deliberately contains no Admin SDK, network or production apply mode.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const {prices,categories,defaults}=require('../functions/catalog.cjs');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
function plan(snapshotBytes, signedReview, reviewerPublicKey) {
  const {review,signature}=signedReview;
  if (!review || !crypto.verify(null,Buffer.from(JSON.stringify(review)),reviewerPublicKey,Buffer.from(signature||'','base64'))) throw Error('Independent reviewer signature required');
  if(review.snapshotSha256!==digest(snapshotBytes)||review.source!=='owner-admin-export'||!Array.isArray(review.mappings))throw Error('Trusted snapshot mismatch');
  const records=JSON.parse(snapshotBytes); if(!Array.isArray(records))throw Error('Expected account array');
  const used=new Set(),uids=new Set(),accounts=[];
  for(const mapping of review.mappings){
    if(!Number.isSafeInteger(mapping.index)||mapping.index<0||!records[mapping.index]||used.has(mapping.index)||uids.has(mapping.uid)||!/^[-a-zA-Z0-9_]{1,128}$/.test(mapping.uid))throw Error('Ambiguous or invalid mapping');
    const record=records[mapping.index];
    if(mapping.recordSha256!==digest(JSON.stringify(record))||mapping.method!=='independent-owner-verification'||!mapping.evidenceId||!mapping.verifiedEmail||mapping.approved!==true)throw Error('Unverified ownership');
    const wallet=mapping.reconciledWallet;
    if(!wallet||!Number.isSafeInteger(wallet.coins)||wallet.coins<0||!Array.isArray(wallet.ownedItems)||wallet.ownedItems.some(item=>!Object.hasOwn(prices,item)))throw Error('Wallet reconciliation required');
    if(Number.isSafeInteger(record.coins)&&record.coins!==wallet.coins)throw Error('Balance difference requires separate owner resolution; migration cannot reset it');
    if((record.ownedItems||[]).some(item=>!wallet.ownedItems.includes(item)))throw Error('Previously owned items must be preserved');
    if(Object.entries(record.coinClaims||{}).some(([key,value])=>!isDeepStrictEqual(wallet.coinClaims?.[key],value)))throw Error('Previously claimed rewards must be preserved');
    if(Object.entries(record.coinPurchases||{}).some(([key,value])=>!isDeepStrictEqual(wallet.coinPurchases?.[key],value)))throw Error('Historical purchase ledger must be preserved');
    const avatar={...defaults,...record.avatarConfig};
    for(const [category,item]of Object.entries(avatar))if(!Object.hasOwn(categories[category]||{},item)||!wallet.ownedItems.includes(item))throw Error('Reconcile all selected items before migration');
    // Preserve historical stats separately. Never use imported unverified history for new rewards/ranking.
    const {salt,hash,...legacy}=record;
    accounts.push({uid:mapping.uid,verifiedEmail:mapping.verifiedEmail,evidenceId:mapping.evidenceId,recordSha256:mapping.recordSha256,
      wallet:structuredClone(wallet),avatarConfig:avatar,legacyPreserved:legacy,legacyStatsVerified:false});
    used.add(mapping.index);uids.add(mapping.uid);
  }
  return {version:1,snapshotSha256:review.snapshotSha256,applySupported:false,accounts,unmapped:records.map((_,i)=>i).filter(i=>!used.has(i)),requires:['Auth UID and email verification against Admin export','No conflicting target state','Exact financial, inventory and progress reconciliation','Encrypted preimages and rollback manifest','Separate owner approval before production changes']};
}
module.exports={plan};
if(require.main===module){
  const [snapshotFile,reviewFile,keyFile,outFile]=process.argv.slice(2);
  if(!outFile)throw Error('Usage: node scripts/migration-plan.cjs snapshot signed-review reviewer-public-key .private/plan.json');
  const privateRoot=path.resolve(__dirname,'../.private')+path.sep;
  if(!path.resolve(outFile).startsWith(privateRoot))throw Error('Output must stay inside .private');
  const result=plan(fs.readFileSync(snapshotFile),JSON.parse(fs.readFileSync(reviewFile,'utf8')),fs.readFileSync(keyFile));
  fs.writeFileSync(outFile,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({planned:result.accounts.length,unmapped:result.unmapped.length,applySupported:false}));
}
