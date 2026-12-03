'use strict';
// Test harness only, deliberately not exposed by the API.
async function purgeSynthetic(pool,uid,syntheticOnly){
 if(syntheticOnly!==true||!/^synthetic[-_][a-zA-Z0-9_-]+$/.test(uid))throw Error('Synthetic-only purge');
 const client=await pool.connect();try{
  await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(427136,1)');
  await client.query('DELETE FROM gradeup_documents WHERE path=$1 OR (path>$2 AND path<$3) OR path=$4 OR path=$5 OR path=$6',['users/'+uid,'users/'+uid+'/','users/'+uid+'0','consents/'+uid,'publicProfiles/'+uid,'reviews/'+uid]);
  await client.query('DELETE FROM gradeup_identities WHERE uid=$1',[uid]);await client.query('COMMIT');return{deleted:true};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
module.exports={purgeSynthetic};
