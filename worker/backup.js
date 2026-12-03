import { createHash } from 'node:crypto';

const checksum = snapshot => createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
const limit = 10 * 1024 * 1024;

export function exportStore(storage) {
    return storage.transactionSync(() => {
        const snapshot = { version: 1,
            documents: Array.from(storage.sql.exec('SELECT path,value FROM documents ORDER BY path')),
            attestations: Array.from(storage.sql.exec('SELECT hash,expires FROM attestations ORDER BY hash')) };
        if (Buffer.byteLength(JSON.stringify(snapshot)) > limit) throw Error('Use a paginated backup for this store');
        return { snapshot, sha256: checksum(snapshot) };
    });
}

export function restoreStore(storage, backup, approvedHash) {
    const { snapshot, sha256 } = backup || {};
    if (!/^[a-f0-9]{64}$/.test(approvedHash || '') || sha256 !== approvedHash || !snapshot ||
        checksum(snapshot) !== approvedHash || snapshot.version !== 1 ||
        Buffer.byteLength(JSON.stringify(snapshot)) > limit ||
        !Array.isArray(snapshot.documents) || !Array.isArray(snapshot.attestations)) throw Error('Unapproved backup');
    const paths = new Set(), hashes = new Set();
    for (const row of snapshot.documents) {
        if (!row || typeof row.path !== 'string' || row.path.length > 1500 ||
            !/^[^\x00-\x20/]+(?:\/[^\x00-\x20/]+)+$/.test(row.path) || paths.has(row.path) ||
            typeof row.value !== 'string') throw Error('Invalid backup row');
        JSON.parse(row.value); paths.add(row.path);
    }
    for (const row of snapshot.attestations) {
        if (!row || !/^[a-f0-9]{64}$/.test(row.hash) || hashes.has(row.hash) ||
            !Number.isSafeInteger(row.expires) || row.expires < 0) throw Error('Invalid attestation');
        hashes.add(row.hash);
    }
    return storage.transactionSync(() => {
        const current = exportStore(storage);
        if (current.sha256 === sha256) return { status: 'alreadyRestored', documents: paths.size, sha256 };
        if (current.snapshot.documents.length || current.snapshot.attestations.length) throw Error('Restore target must be empty');
        for (const { path, value } of snapshot.documents) storage.sql.exec('INSERT INTO documents(path,value) VALUES (?,?)', path, value);
        for (const { hash, expires } of snapshot.attestations) storage.sql.exec('INSERT INTO attestations(hash,expires) VALUES (?,?)', hash, expires);
        if (exportStore(storage).sha256 !== sha256) throw Error('Restore reconciliation failed');
        return { status: 'restored', documents: paths.size, sha256 };
    });
}
