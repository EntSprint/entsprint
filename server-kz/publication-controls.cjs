'use strict';
const {createHash}=require('node:crypto');
const {fields,id,string,fail,publicProfile}=require('../functions/domain.cjs');
const defaultPolicy=require('../docs/legal-history.json').at(-1);
async function publicationAction(db,identity,action,data,{syntheticMode=false,policy=defaultPolicy}={}){
 const uid=identity.uid,moderating=action==='moderateReview',deleting=action==='deleteReview';
 fields(data,moderating?['operationId','targetUid','decision','reason']:deleting?['operationId']:['operationId','purpose','enabled','alias']);id(data.operationId);
 if(moderating){
  if(identity.admin!==true||identity.email_verified!==true||Date.now()/1000-identity.auth_time>300)fail('permission-denied','Recent MFA administrator required');
  if(!/^[-a-zA-Z0-9_]{1,128}$/.test(data.targetUid)||!['approved','rejected'].includes(data.decision))fail('invalid-argument','Invalid moderation');string(data.reason,500,10);
 }else if(!deleting&&(!['leaderboard','review'].includes(data.purpose)||typeof data.enabled!=='boolean'||! /^[\p{L}\p{N} _-]{3,40}$/u.test(data.alias)))fail('invalid-argument','Explicit publication and alias required');
 const target=moderating?data.targetUid:uid,receipt=db.doc(moderating?`adminAudit/${uid}_${data.operationId}`:`users/${uid}/publicationEvents/${data.operationId}`);
 return db.runTransaction(async tx=>{
  const actorRef=db.doc('users/'+uid),userRef=db.doc('users/'+target),reviewRef=db.doc('reviews/'+target),consentRef=db.doc('consents/'+target);
  const [old,actorSnap,userSnap,reviewSnap,consentSnap]=await Promise.all([tx.get(receipt),tx.get(actorRef),tx.get(userRef),tx.get(reviewRef),tx.get(consentRef)]);
  const actor=actorSnap.data(),user=userSnap.data(),review=reviewSnap.data(),consents=consentSnap.data()||{};
  if(!actor||actor.status!=='active'||identity.auth_time<=(actor.sessionCutoff||0))fail('permission-denied','Inactive session');
  const fingerprint=createHash('sha256').update(JSON.stringify({action,data})).digest('hex');
  if(old.exists){if(old.data().fingerprint!==fingerprint)fail('already-exists','Operation reused');return old.data().result;}
  if(!user)fail('not-found','Account unavailable');
  const purpose=moderating?'review':data.purpose;
  if(!deleting&&((moderating&&data.decision==='approved')||(!moderating&&data.enabled))){
   if((policy.status!=='approved'&&!syntheticMode)||consents[purpose]?.accepted!==true||consents[purpose]?.version!==policy.version)fail('failed-precondition','Current approved purpose-specific consent required');
  }
  const at=Date.now();
  if(deleting)tx.delete(reviewRef);
  else if(moderating){if(!review)fail('not-found','Review unavailable');tx.set(reviewRef,{...review,moderation:data.decision,moderatedAt:at,moderatedBy:uid});}
  else{
   user.publication={...user.publication,alias:data.alias,[data.purpose]:data.enabled};user.updatedAt=at;tx.set(userRef,user);
   if(data.purpose==='leaderboard'){
    const ref=db.doc('publicProfiles/'+uid);
    if(data.enabled)tx.set(ref,{...publicProfile(user,identity.owner===true),key:uid,publication:user.publication});else tx.delete(ref);
   }
   if(data.purpose==='review'&&review)tx.set(reviewRef,{...review,publication:{...user.publication}});
  }
  const result={saved:true,at,draft:policy.status!=='approved'};
  tx.create(receipt,{id:data.operationId,actor:uid,targets:[target],command:action,reason:moderating?data.reason:'subject-request',at,fingerprint,result});return result;
 });
}
module.exports={publicationAction};
