'use strict';
const {createHash}=require('node:crypto');
const {seal,open}=require('../scripts/migrate-worker-account.cjs');
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const digest=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
async function exportDatabase(pool,key){
 const client=await pool.connect();
 try{await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const documents=(await client.query('SELECT path,value FROM gradeup_documents ORDER BY path')).rows;
  const identities=(await client.query('SELECT issuer,subject,uid,role,evidence_id FROM gradeup_identities ORDER BY issuer,subject')).rows;
  const snapshot={schema:1,documents,identities};
  await client.query('COMMIT');return seal({snapshot,sha256:digest(snapshot),createdAt:Date.now()},key);
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
async function restoreDatabase(pool,encrypted,key,approvedDigest){
 const archive=open(encrypted,key);
 if(archive.snapshot?.schema!==1||digest(archive.snapshot)!==archive.sha256||approvedDigest!==archive.sha256)throw Error('Approved intact snapshot required');
 const client=await pool.connect();
 try{await client.query('BEGIN');await client.query('LOCK TABLE gradeup_documents,gradeup_identities IN EXCLUSIVE MODE');
  const count=await client.query('SELECT (SELECT count(*) FROM gradeup_documents)+(SELECT count(*) FROM gradeup_identities) AS count');
  if(Number(count.rows[0].count)!==0)throw Error('Restore requires an empty database');
  for(const row of archive.snapshot.documents)await client.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2)',[row.path,JSON.stringify(row.value)]);
  for(const row of archive.snapshot.identities)await client.query('INSERT INTO gradeup_identities(issuer,subject,uid,role,evidence_id) VALUES ($1,$2,$3,$4,$5)',[row.issuer,row.subject,row.uid,row.role,row.evidence_id]);
  const restored={schema:1,documents:(await client.query('SELECT path,value FROM gradeup_documents ORDER BY path')).rows,identities:(await client.query('SELECT issuer,subject,uid,role,evidence_id FROM gradeup_identities ORDER BY issuer,subject')).rows};
  if(digest(restored)!==archive.sha256)throw Error('Restore reconciliation failed');
  await client.query('COMMIT');return{intact:true,documents:restored.documents.length,identities:restored.identities.length};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
module.exports={exportDatabase,restoreDatabase,digest};
