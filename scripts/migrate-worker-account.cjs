'use strict';

const assert = require('node:assert/strict');
const { createCipheriv, createDecipheriv, createHash, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { selectAccount } = require('./migration-plan.cjs');

const privateRoot = path.resolve(__dirname, '../.private');
const backendRequire = createRequire(path.resolve(__dirname, '../functions/package.json'));

function privateFile(name) {
  const file = path.resolve(name);
  const dir = fs.realpathSync(path.dirname(file));
  const relative = path.relative(fs.realpathSync(privateRoot), dir);
  assert.ok(!relative.startsWith('..') && !path.isAbsolute(relative), 'Operator files must stay in .private');
  if (fs.existsSync(file)) assert.ok(!fs.lstatSync(file).isSymbolicLink(), 'Symbolic links are unavailable');
  return file;
}

function seal(value, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') });
}

function open(text, key) {
  const { iv, tag, data } = JSON.parse(text);
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'), { authTagLength: 16 });
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]));
}

async function main({ credential } = {}) {
  const [mode, uid, snapshotFile, reviewFile, keyFile, configFile, backupFile] = process.argv.slice(2);
  assert.ok(['fingerprint', 'dry-run', 'apply', 'verify', 'rollback'].includes(mode), 'Invalid mode');
  const binding = selectAccount(fs.readFileSync(privateFile(snapshotFile)),
    JSON.parse(fs.readFileSync(privateFile(reviewFile), 'utf8')), fs.readFileSync(privateFile(keyFile)), uid);
  const fingerprint = createHash('sha256').update(JSON.stringify(binding)).digest('hex');
  if (mode === 'fingerprint') return { fingerprint };

  const projectId = process.env.GRADEUP_MIGRATION_PROJECT;
  assert.match(projectId || '', /^[a-z][a-z0-9-]{4,29}$/);
  assert.ok(!process.env.FIREBASE_AUTH_EMULATOR_HOST, 'Use a current Admin read in the approved Firebase project');
  const configPath = privateFile(configFile), backupPath = privateFile(backupFile);
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const service = config.services?.find(candidate => candidate.binding === 'GRADEUP_MIGRATION');
  assert.ok(service?.entrypoint === 'MigrationOperator' && service.remote === true && service.service, 'Private operator binding is required');
  const backup = { projectId, worker: service.service, environment: service.environment ?? null, fingerprint, binding };
  const key = process.env.GRADEUP_MIGRATION_BACKUP_KEY || '';
  assert.match(key, /^[a-fA-F0-9]{64}$/, 'Set the operator backup key from a trusted password vault');
  const backupKey = Buffer.from(key, 'hex');
  if (mode !== 'dry-run') assert.deepEqual(open(fs.readFileSync(backupPath, 'utf8'), backupKey), backup);

  const { initializeApp, applicationDefault } = backendRequire('firebase-admin/app');
  const { getAuth } = backendRequire('firebase-admin/auth');
  if (mode === 'dry-run' || mode === 'apply') {
    const app = initializeApp({ projectId, credential: credential || applicationDefault() });
    const account = await getAuth(app).getUser(uid);
    assert.ok(account.emailVerified && !account.disabled &&
      account.email?.trim().toLowerCase() === binding.verifiedEmail.trim().toLowerCase(), 'Verified Firebase UID/email mismatch');
  }
  const { getPlatformProxy } = require('wrangler');
  const proxy = await getPlatformProxy({ configPath, remoteBindings: true, persist: false });
  try {
    const { status, intact } = await proxy.env.GRADEUP_MIGRATION.migrate(binding, mode);
    if (mode === 'dry-run' && status === 'ready') {
      fs.writeFileSync(backupPath, seal(backup, backupKey), { flag: 'wx', mode: 0o600 });
    }
    return { status, intact };
  } finally {
    await proxy.dispose();
  }
}

if (require.main === module) {
  main().then(result => console.log(JSON.stringify(result))).catch(() => {
    console.error('Migration stopped. Check the signed review, target identity, private binding and encrypted backup.');
    process.exitCode = 1;
  });
}

module.exports = { seal, open, main };
