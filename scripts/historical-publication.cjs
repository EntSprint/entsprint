'use strict';
// Pure offline preparation. It never publishes or matches identities by name.
const {createHash}=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function prepareReview({sourcePath,record,sourceSha256,evidenceId}){
 if(!/^feedback_v2\/[^/]{1,200}$/.test(sourcePath)||sha(record)!==sourceSha256||!evidenceId)throw Error('Verified source required');
 if(!Number.isInteger(record.rating)||record.rating<1||record.rating>5||typeof record.text!=='string'||record.text.length>2000||!Number.isFinite(Date.parse(record.date)))throw Error('Invalid historical review');
 const sourceId=sha(sourcePath);
 return{path:'historicalReviews/'+sourceId,value:{sourceId,sourcePath,sourceSha256,evidenceId,text:record.text,rating:record.rating,date:record.date,moderation:'pending',publication:{review:false}}};
}
async function importReview(db,prepared){
 return db.runTransaction(async tx=>{const ref=db.doc(prepared.path),old=await tx.get(ref);if(old.exists){if(!isDeepStrictEqual(old.data(),prepared.value))throw Error('Historical source changed');return{status:'already-present'};}tx.create(ref,prepared.value);return{status:'prepared',published:false};});
}
module.exports={prepareReview,importReview,sha};
