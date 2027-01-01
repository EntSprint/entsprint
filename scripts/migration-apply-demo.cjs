// Operator rehearsal only. No route, secret, or production credential support.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { plan } = require('./migration-plan.cjs');
const { freshUser, profile, publicProfile } = require('../functions/domain.cjs');

const projectId = 'demo-gradeup-security';
const backendRequire = createRequire(path.resolve(__dirname, '../functions/package.json'));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const legacyKey = value => String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru');

function demoOnly() {
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):9099$/);
  assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):18080$/);
}

async function rehearsal({ snapshot, signedReview, publicKey, mode, uid }) {
  demoOnly();
  assert.ok(['apply', 'rollback'].includes(mode));
  const approved = plan(snapshot, signedReview, publicKey).accounts.find(account => account.uid === uid);
  assert.ok(approved, 'UID is absent from the signed review');
  const source = approved.legacyPreserved;
  const identity = [legacyKey(source.fullName), legacyKey(source.branch)];
  assert.ok(identity.every(Boolean), 'Missing stable legacy identity');
  const matching = JSON.parse(snapshot).filter(record =>
    legacyKey(record.fullName) === identity[0] && legacyKey(record.branch) === identity[1]);
  assert.equal(matching.length, 1, 'Resolve duplicate source records through administrative review');
  const { initializeApp, getApps } = backendRequire('firebase-admin/app');
  const { getAuth } = backendRequire('firebase-admin/auth');
  const { getFirestore } = backendRequire('firebase-admin/firestore');
  const app = getApps().find(candidate => candidate.name === 'gradeup-migration-demo')
    || initializeApp({ projectId }, 'gradeup-migration-demo');
  const targetIdentity = await getAuth(app).getUser(uid);
  assert.ok(!targetIdentity.disabled && targetIdentity.emailVerified &&
    targetIdentity.email?.trim().toLowerCase() === approved.verifiedEmail.trim().toLowerCase(), 'Verified Auth UID/email mismatch');

  const db = getFirestore(app);
  const sourceId = digest(identity);
  const userRef = db.doc(`users/${uid}`);
  const publicRef = db.doc(`publicProfiles/${uid}`);
  const archiveRef = db.doc(`migrationArchives/${sourceId}`);
  return db.runTransaction(async tx => {
    const [user, projection, record] = await Promise.all([tx.get(userRef), tx.get(publicRef), tx.get(archiveRef)]);
    const previous = record.data();
    if (previous && (previous.uid !== uid || previous.recordSha256 !== approved.recordSha256)) throw Error('Source already reviewed under a different binding');
    if (mode === 'rollback') {
      if (previous?.status === 'rolledBack') return { status: 'rolledBack' };
      assert.equal(previous?.status, 'applied', 'No applied receipt');
      assert.deepEqual(user.data(), previous.initialState, 'Target changed. A reviewed reconciliation is required');
      assert.deepEqual(projection.data(), previous.initialProjection, 'Projection changed. A reviewed reconciliation is required');
      tx.delete(userRef);
      tx.delete(publicRef);
      tx.update(archiveRef, { status: 'rolledBack', rolledBackAt: Date.now() });
      return { status: 'rolledBack' };
    }
    if (previous?.status === 'applied') {
      assert.equal(user.data()?.migrationId, sourceId);
      return { status: 'applied' };
    }
    assert.ok(!user.exists && !projection.exists, 'Target already has a profile. Reconcile without overwriting');
    const now = Date.now();
    const state = freshUser(uid, now);
    state.wallet = approved.wallet;
    state.profile = profile({
      ...state.profile, fullName: source.fullName, branch: source.branch,
      bio: source.bio || '', combination: source.combination || '',
      instagram: source.instagram || '', tiktok: source.tiktok || '', avatarConfig: approved.avatarConfig
    }, state.wallet.ownedItems);
    state.migrationId = sourceId;
    state.legacyTraining = Object.fromEntries(['learned', 'streaks', 'errors', 'timeSeconds', 'examResults', 'lessonStats', 'unlockedTracks', 'achievements', 'subjects', 'questDay', 'questMilestones', 'avatarGrants']
      .filter(key => Object.hasOwn(source, key)).map(key => [key, source[key]]));
    const initialProjection = publicProfile(state);
    tx.create(userRef, state);
    tx.create(publicRef, initialProjection);
    tx.set(archiveRef, {
      uid, recordSha256: approved.recordSha256, evidenceId: approved.evidenceId, status: 'applied', at: now,
      initialState: state, initialProjection, formerReceipt: previous ? { at: previous.at, rolledBackAt: previous.rolledBackAt } : null,
      legacyPreserved: source
    });
    return { status: 'applied' };
  });
}

module.exports = { rehearsal };
if (require.main === module) {
  const [mode, uid, snapshotFile, reviewFile, publicKeyFile] = process.argv.slice(2);
  (async () => {
    demoOnly();
    const result = await rehearsal({
      mode, uid, snapshot: readFileSync(snapshotFile), signedReview: JSON.parse(readFileSync(reviewFile)), publicKey: readFileSync(publicKeyFile)
    });
    console.log(result.status);
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
