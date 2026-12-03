'use strict';
// Operator-only RPC. Payloads and encryption keys never reach stdout.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { seal, open } = require('./migrate-worker-account.cjs');
const privateRoot = path.resolve(__dirname, '../.private');
function privateFile(value) {
  const file = path.resolve(value), relative = path.relative(fs.realpathSync(privateRoot), fs.realpathSync(path.dirname(file)));
  assert.ok(!relative.startsWith('..') && !path.isAbsolute(relative), 'Use .private operator files');
  if (fs.existsSync(file)) assert.ok(!fs.lstatSync(file).isSymbolicLink());
  return file;
}
async function main() {
  const [mode, configName, archiveName] = process.argv.slice(2);
  assert.ok(['export', 'verify', 'restore'].includes(mode));
  const configFile = privateFile(configName), archiveFile = privateFile(archiveName);
  const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  const binding = config.services?.find(row => row.binding === 'GRADEUP_MIGRATION');
  assert.ok(binding?.remote === true && binding.entrypoint === 'MigrationOperator');
  const key = process.env.GRADEUP_MIGRATION_BACKUP_KEY || '';
  assert.match(key, /^[a-fA-F0-9]{64}$/);
  const bytes = Buffer.from(key, 'hex');
  if (mode === 'verify') {
    const archive = open(fs.readFileSync(archiveFile, 'utf8'), bytes);
    assert.equal(archive.worker, binding.service);
    assert.equal(archive.sha256, createHash('sha256').update(JSON.stringify(archive.snapshot)).digest('hex'));
    return { status:'verified', documents:archive.snapshot.documents.length };
  }
  const { getPlatformProxy } = require('wrangler');
  const proxy = await getPlatformProxy({configPath:configFile, remoteBindings:true, persist:false});
  try {
    if (mode === 'export') {
      const archive = await proxy.env.GRADEUP_MIGRATION.backup('export');
      assert.equal(archive.sha256, createHash('sha256').update(JSON.stringify(archive.snapshot)).digest('hex'));
      const encrypted = seal({...archive,worker:binding.service,createdAt:Date.now()}, bytes);
      assert.deepEqual(open(encrypted, bytes).snapshot, archive.snapshot);
      fs.writeFileSync(archiveFile, encrypted, {flag:'wx', mode:0o600});
      return {status:'encryptedBackupVerified',documents:archive.snapshot.documents.length};
    }
    const archive = open(fs.readFileSync(archiveFile, 'utf8'), bytes);
    assert.equal(archive.worker, binding.service, 'Restore requires the approved target service');
    const result = await proxy.env.GRADEUP_MIGRATION.backup('restore', {snapshot:archive.snapshot,sha256:archive.sha256});
    return {status:result.status,documents:result.documents};
  } finally { await proxy.dispose(); }
}
if (require.main === module) main().then(result=>console.log(JSON.stringify(result))).catch(()=>{
  console.error('Backup stopped. Check private configuration, approved checksum and encryption key.'); process.exitCode=1;
});
