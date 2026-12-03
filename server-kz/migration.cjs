'use strict';
const {createHash}=require('node:crypto');
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const digest=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
function planMigration(snapshot,approval){
 if(snapshot.schema!==1||!Array.isArray(snapshot.documents)||approval.snapshotSha256!==digest(snapshot)||approval.approved!==true||!approval.evidenceId)throw Error('Exact snapshot and independent approval required');
 const users=snapshot.documents.filter(r=>/^users\/[^/]+$/.test(r.path));
 const mappings=approval.mappings||[],subjects=new Set(),uids=new Set();
 if(users.length!==mappings.length)throw Error('Complete explicit identity mapping required');
 for(const m of mappings){
  if(!/^[-a-zA-Z0-9_]{1,128}$/.test(m.uid)||uids.has(m.uid)||typeof m.subject!=='string'||!m.subject||!m.issuer||subjects.has(m.issuer+'|'+m.subject)||m.ownershipVerified!==true||!m.evidenceId)throw Error('Ambiguous ownership mapping');
  if(!users.some(r=>r.path==='users/'+m.uid)||!['student','manager','admin','owner'].includes(m.role))throw Error('Invalid identity mapping');
  if(m.role!=='student'&&m.privilegeApproval!==true)throw Error('Separate role approval required');
  uids.add(m.uid);subjects.add(m.issuer+'|'+m.subject);
 }
 if(new Set(snapshot.documents.map(r=>r.path)).size!==snapshot.documents.length)throw Error('Duplicate source path');
 // Publish nothing automatically. Original projections and feedback remain in a
 // private source archive; publication requires separate purpose-specific review.
 const documents=snapshot.documents.filter(r=>!/^publicProfiles\/|^reviews\//.test(r.path)).map(row=>{
  const mapping=mappings.find(m=>row.path==='users/'+m.uid);
  if(!mapping)return row;
  return {...row,value:{...row.value,...(row.value.identityProvider?{legacyIdentityProvider:row.value.identityProvider}:{}),identityProvider:{provider:'keycloak',subject:mapping.subject}}};
 });
 const sourceArchive={path:'migrationSources/'+digest(snapshot),value:snapshot};
 const plan={schema:1,sourceSha256:digest(snapshot),evidenceId:approval.evidenceId,mappings:structuredClone(mappings),documents:[...structuredClone(documents),sourceArchive]};
 return{...plan,planSha256:digest(plan)};
}
async function migrate(pool,plan,mode,approvedPlan){
 const {planSha256,...body}=plan;
 if(approvedPlan!==planSha256||digest(body)!==planSha256||!['dry-run','apply','verify','rollback'].includes(mode))throw Error('Pinned approved plan required');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(427136,1)');
  const runPath='migrationRuns/'+planSha256;
  const old=(await client.query('SELECT value FROM gradeup_documents WHERE path=$1',[runPath])).rows[0]?.value;
  if(mode==='rollback'||mode==='verify'){
   if(!old)throw Error('Migration not applied');
   for(const row of plan.documents){const current=(await client.query('SELECT value FROM gradeup_documents WHERE path=$1',[row.path])).rows[0]?.value;if(digest(current)!==digest(row.value))throw Error('Changed data blocks rollback or verification');}
   for(const m of plan.mappings){const current=(await client.query('SELECT uid,role,evidence_id FROM gradeup_identities WHERE issuer=$1 AND subject=$2',[m.issuer,m.subject])).rows[0];if(!current||current.uid!==m.uid||current.role!==m.role||current.evidence_id!==m.evidenceId)throw Error('Changed identity blocks rollback');}
   if(mode==='rollback'){
    for(const row of plan.documents){const child=await client.query('SELECT 1 FROM gradeup_documents WHERE path LIKE $1 LIMIT 1',[row.path+'/%']);if(child.rows.some(()=>true)&&!plan.documents.some(r=>r.path.startsWith(row.path+'/')))throw Error('New descendants block rollback');}
    const paths=plan.documents.map(r=>r.path);
    const all=(await client.query('SELECT path FROM gradeup_documents')).rows;
    if(all.some(r=>plan.mappings.some(m=>r.path.startsWith('users/'+m.uid+'/'))&&!paths.includes(r.path)))throw Error('New account data blocks rollback');
    for(const row of plan.documents)await client.query('DELETE FROM gradeup_documents WHERE path=$1',[row.path]);
    for(const m of plan.mappings)await client.query('DELETE FROM gradeup_identities WHERE issuer=$1 AND subject=$2',[m.issuer,m.subject]);
    await client.query('DELETE FROM gradeup_documents WHERE path=$1',[runPath]);
   }
   await client.query('COMMIT');return{status:mode==='verify'?'intact':'rolled-back'};
  }
  if(old){await client.query('COMMIT');return{status:'already-applied'};}
  for(const row of plan.documents)if((await client.query('SELECT 1 FROM gradeup_documents WHERE path=$1',[row.path])).rows.length)throw Error('Existing data will not be overwritten');
  for(const m of plan.mappings)if((await client.query('SELECT 1 FROM gradeup_identities WHERE uid=$1 OR (issuer=$2 AND subject=$3)',[m.uid,m.issuer,m.subject])).rows.length)throw Error('Existing identity will not be overwritten');
  if(mode==='dry-run'){await client.query('ROLLBACK');return{status:'ready',documents:plan.documents.length};}
  for(const row of plan.documents)await client.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2)',[row.path,JSON.stringify(row.value)]);
  for(const m of plan.mappings)await client.query('INSERT INTO gradeup_identities VALUES ($1,$2,$3,$4,$5)',[m.issuer,m.subject,m.uid,m.role,m.evidenceId]);
  await client.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2)',[runPath,JSON.stringify({planSha256,sourceSha256:plan.sourceSha256,appliedAt:Date.now()})]);
  await client.query('COMMIT');return{status:'applied',published:false};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
module.exports={planMigration,migrate,digest};
