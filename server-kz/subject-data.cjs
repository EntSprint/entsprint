'use strict';
const {createHash}=require('node:crypto');
const {fields,string,id,fail}=require('../functions/domain.cjs');
const document=require('../docs/legal-history.json').at(-1);
const version=document.version;
// Draft documents can be rehearsed locally. Real acceptance is gated at rollout.
const purposes=['terms','personal-data','leaderboard','review','cross-border'];
async function dataAction(db,identity,action,payload) {
 const uid=identity.uid;
 if(action==='exportData'){
  fields(payload,[]);
  const user=(await db.doc('users/'+uid).get()).data();
  return {schema:1,exportedAt:new Date().toISOString(),user,consents:(await db.doc('consents/'+uid).get()).data()||{},records:db.exportSubject?await db.exportSubject(uid):[]};
 }
 fields(payload,['operationId',...(action==='requestDeletion'?[]:action==='withdrawConsent'?['purpose']:['purpose','version','accepted','representativeEvidence'])],['operationId',...(action==='requestDeletion'?[]:['purpose']),...(action==='consent'?['version','accepted']:[])]);
 id(payload.operationId);
 if(action!=='requestDeletion'&&!purposes.includes(payload.purpose))fail('invalid-argument','Unknown purpose');
 if(action==='consent'&&(payload.version!==version||payload.accepted!==true))fail('invalid-argument','Explicit versioned acceptance required');
 if(payload.representativeEvidence!==undefined)string(payload.representativeEvidence,128,1);
 return db.runTransaction(async tx=>{
  const ref=db.doc('consents/'+uid), event=db.doc(`users/${uid}/consentEvents/${payload.operationId}`), userRef=db.doc('users/'+uid);
  const [before,old,userSnap]=await Promise.all([tx.get(ref),tx.get(event),tx.get(userRef)]);
  const fingerprint=createHash('sha256').update(JSON.stringify({action,payload})).digest('hex');
  if(old.exists){if(old.data().fingerprint!==fingerprint)fail('already-exists','Operation reused');return old.data().result;}
  const at=Date.now(),current=before.data()||{},user=userSnap.data();
  if(action==='requestDeletion'){
   user.deletionRequestedAt=at;user.status='suspended';user.sessionCutoff=Math.floor(at/1000);
   tx.set(userRef,user);tx.delete(db.doc('publicProfiles/'+uid));tx.delete(db.doc('reviews/'+uid));
  }else{
   current[payload.purpose]={version:payload.version||current[payload.purpose]?.version||version,accepted:action==='consent',at,representativeEvidence:payload.representativeEvidence||null,representativeVerified:false,legalStatus:document.status};
   tx.set(ref,current);
   if(action==='withdrawConsent'&&['leaderboard','review'].includes(payload.purpose)){
    user.publication={...user.publication,[payload.purpose]:false};user.updatedAt=at;tx.set(userRef,user);
   }
   if(action==='withdrawConsent'&&payload.purpose==='leaderboard')tx.delete(db.doc('publicProfiles/'+uid));
   if(action==='withdrawConsent'&&payload.purpose==='review')tx.delete(db.doc('reviews/'+uid));
  }
  const result={recorded:true,at,status:action==='requestDeletion'?'pending-operator-review':'recorded',draft:true};
  tx.create(event,{uid,action,purpose:payload.purpose||'deletion',version:payload.version||version,at,fingerprint,result,documentSha256:document.documents[payload.purpose==='terms'?'terms.html':'consent.html'],legalStatus:document.status,representativeVerified:false,representativeEvidence:payload.representativeEvidence||null});return result;
 });
}
module.exports={dataAction,version,purposes};
