// Private SQLite-backed Durable Object adapter for the existing service.
// fetch() is serialized by the object. Writes commit together after all reads.
export function documentStore(storage) {
    const sql = storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS documents (path TEXT PRIMARY KEY, value TEXT NOT NULL)');
    sql.exec("CREATE INDEX IF NOT EXISTS audit_by_time ON documents (json_extract(value, '$.at') DESC, path DESC) WHERE path GLOB 'adminAudit/*'");
    const read = path => {
        const rows = [...sql.exec('SELECT value FROM documents WHERE path = ?', path)];
        const value = rows.length ? JSON.parse(rows[0].value) : undefined;
        return { exists: rows.length > 0, data: () => value && structuredClone(value) };
    };
    const reference = path => ({ path, get: async () => read(path), collection: name => ({doc: id => reference(`${path}/${name}/${id}`)}) });
    return {
        doc: reference,
        hasDescendants(path) {
            return [...sql.exec('SELECT 1 FROM documents WHERE path > ? AND path < ? LIMIT 1', `${path}/`, `${path}0`)].length > 0;
        },
        listUsers(after = '') {
            const prefix = 'users/' + after;
            return Array.from(sql.exec("SELECT value FROM documents WHERE path > ? AND path < 'users0' AND path NOT GLOB 'users/*/*' ORDER BY path LIMIT 50", prefix), row => JSON.parse(row.value));
        },
        listAudit(before) {
            const cursor = before ? " AND (json_extract(value, '$.at'), path) < (?, ?)" : '';
            const params = before ? [before.at, `adminAudit/${before.id}`] : [];
            return Array.from(sql.exec("SELECT path, value FROM documents WHERE path GLOB 'adminAudit/*'" + cursor +
                " ORDER BY json_extract(value, '$.at') DESC, path DESC LIMIT 25", ...params),
                row => ({...JSON.parse(row.value), id:row.path.slice('adminAudit/'.length)}));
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
