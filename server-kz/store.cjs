'use strict';
// Same document contract as the Worker. A database lock serializes transactions
// across API processes, so receipts and balances commit as one unit.
function documentStore(pool) {
  const snapshot = async (client, path) => {
    const { rows } = await client.query('SELECT value FROM gradeup_documents WHERE path=$1', [path]);
    return { exists: rows.length > 0, data: () => rows[0] && structuredClone(rows[0].value) };
  };
  const reference = path => ({ path, get: () => snapshot(pool, path), collection: name => ({ doc: id => reference(`${path}/${name}/${id}`) }) });
  const listUsers = async (after = '') => (await pool.query("SELECT value FROM gradeup_documents WHERE path > $1 AND path < 'users0' AND path NOT LIKE 'users/%/%' ORDER BY path LIMIT 50", ['users/' + after])).rows.map(row => row.value);
  const cyrillic = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯӘҒҚҢӨҰҮҺІ';
  const searchUsers = async (term, after = '') => (await pool.query(`
    SELECT value FROM gradeup_documents
    WHERE path > $1 AND path < 'users0' AND path NOT LIKE 'users/%/%'
      AND position($2 IN translate(lower(concat_ws(chr(31), value#>>'{profile,fullName}', value->>'username', value->>'uid')), $3, $4)) > 0
    ORDER BY path LIMIT 50`, ['users/' + after, term.toLocaleLowerCase('ru'), cyrillic, cyrillic.toLocaleLowerCase('ru')])).rows.map(row => row.value);
  const listAudit = async before => (await pool.query("SELECT path,value FROM gradeup_documents WHERE path LIKE 'adminAudit/%' AND ($1::bigint IS NULL OR ((value->>'at')::bigint,path) < ($1,$2)) ORDER BY (value->>'at')::bigint DESC,path DESC LIMIT 25", [before?.at ?? null, before ? 'adminAudit/' + before.id : ''])).rows.map(row => ({...row.value,id:row.path.slice(11)}));
  return { doc: reference, listUsers, searchUsers, listAudit,
    async exportSubject(uid) {
      const base='users/'+uid;
      const rows=(await pool.query('SELECT path,value FROM gradeup_documents WHERE path=$1 OR (path>$2 AND path<$3) OR path=$4 OR path=$5 ORDER BY path',[base,base+'/',base+'0','consents/'+uid,'reviews/'+uid])).rows;
      return rows.map(row=>{
        if(!row.path.startsWith(base+'/attempts/'))return row;
        const {questions,...personal}=row.value;
        return {...row,value:{...personal,...(Array.isArray(questions)?{questionIds:questions.map(q=>q.id)}:{})}};
      });
    },
    async runTransaction(callback) {
      const client = await pool.connect();
      let reads = Promise.resolve();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(427136, 1)');
        const writes = []; let writing = false;
        const tx = {
          get(ref) {
            if (writing) throw Error('Read after write');
            const result=reads.then(()=>snapshot(client,ref.path));reads=result.then(()=>undefined,()=>undefined);return result;
          },
          set(ref, value) { writing = true; writes.push(['set',ref.path,structuredClone(value)]); },
          create(ref, value) { writing = true; writes.push(['create',ref.path,structuredClone(value)]); },
          update(ref, value) { writing = true; writes.push(['update',ref.path,structuredClone(value)]); },
          delete(ref) { writing = true; writes.push(['delete',ref.path]); }
        };
        const result = await callback(tx);
        await reads;
        for (const [kind,path,value] of writes) {
          if (kind === 'delete') await client.query('DELETE FROM gradeup_documents WHERE path=$1',[path]);
          else if (kind === 'create') await client.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2)',[path,JSON.stringify(value)]);
          else if (kind === 'update') {
            const r=await client.query('UPDATE gradeup_documents SET value=value || $2::jsonb WHERE path=$1 RETURNING path',[path,JSON.stringify(value)]);
            if (!r.rows.length) throw Error('Update target missing');
          } else await client.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2) ON CONFLICT(path) DO UPDATE SET value=EXCLUDED.value',[path,JSON.stringify(value)]);
        }
        await client.query('COMMIT'); return result;
      } catch (e) { await reads; await client.query('ROLLBACK'); throw e; }
      finally { client.release(); }
    },
    async publicRows(kind) {
      const prefixes={publicProfiles:'publicProfiles/',reviews:'reviews/'};
      if (!prefixes[kind]) return [];
      return (await pool.query('SELECT value FROM gradeup_documents WHERE path LIKE $1 AND path NOT LIKE $2 ORDER BY path LIMIT 100',[prefixes[kind]+'%',prefixes[kind]+'%/%'])).rows.map(r=>r.value);
    }
  };
}
module.exports = { documentStore };
