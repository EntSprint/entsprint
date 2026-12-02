// Private SQLite-backed Durable Object adapter for the existing service.
// fetch() is serialized by the object. Writes commit together after all reads.
export function documentStore(storage) {
    const sql = storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS documents (path TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const read = path => {
        const rows = [...sql.exec('SELECT value FROM documents WHERE path = ?', path)];
        const value = rows.length ? JSON.parse(rows[0].value) : undefined;
        return { exists: rows.length > 0, data: () => value && structuredClone(value) };
    };
    const reference = path => ({ path, get: async () => read(path), collection: name => ({doc: id => reference(`${path}/${name}/${id}`)}) });
    return {
        doc: reference,
        listUsers(after = '') {
            const prefix = 'users/' + after;
            return Array.from(sql.exec("SELECT value FROM documents WHERE path > ? AND path < 'users0' AND path NOT GLOB 'users/*/*' ORDER BY path LIMIT 50", prefix), row => JSON.parse(row.value));
        },
        async runTransaction(callback) {
            const writes = []; let writing = false;
            const tx = {
                async get(ref) { if (writing) throw Error('Read after write'); return read(ref.path); },
                set(ref, value) { writing = true; writes.push(['set', ref.path, structuredClone(value)]); },
                create(ref, value) { writing = true; writes.push(['create', ref.path, structuredClone(value)]); },
                update(ref, value) { writing = true; writes.push(['update', ref.path, structuredClone(value)]); },
                delete(ref) { writing = true; writes.push(['delete', ref.path]); }
            };
            const result = await callback(tx);
            storage.transactionSync(() => {
                for (const [kind, path, value] of writes) {
                    if (kind === 'delete') sql.exec('DELETE FROM documents WHERE path = ?', path);
                    else if (kind === 'create') sql.exec('INSERT INTO documents(path,value) VALUES (?,?)', path, JSON.stringify(value));
                    else if (kind === 'update') {
                        const previous = read(path); if (!previous.exists) throw Error('Update target missing');
                        sql.exec('UPDATE documents SET value = ? WHERE path = ?', JSON.stringify({...previous.data(),...value}), path);
                    } else sql.exec('INSERT INTO documents(path,value) VALUES (?,?) ON CONFLICT(path) DO UPDATE SET value=excluded.value', path, JSON.stringify(value));
                }
            });
            return result;
        },
        publicRows(kind) {
            const glob = {publicProfiles:'publicProfiles/*',reviews:'reviews/*',reactions:'reviews/*/reactions/*'}[kind];
            if (!glob) throw Error('Unknown projection');
            return [...sql.exec("SELECT path,value FROM documents WHERE path GLOB ? AND LENGTH(path)-LENGTH(REPLACE(path,'/','')) = ? ORDER BY path LIMIT 100",glob,kind==='reactions'?3:1)]
                .map(row => ({...JSON.parse(row.value),...(kind === 'publicProfiles' ? {key:row.path.split('/')[1]}:{})}));
        }
    };
}
