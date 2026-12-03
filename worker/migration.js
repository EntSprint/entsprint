import { createHash } from 'node:crypto';
import domain from '../functions/domain.cjs';

const { freshUser, profile, publicProfile } = domain;
const modes = ['dry-run', 'apply', 'verify', 'rollback'];
const history = ['learned', 'streaks', 'errors', 'timeSeconds', 'examResults', 'lessonStats', 'unlockedTracks', 'achievements', 'subjects', 'questDay', 'questMilestones', 'avatarGrants'];
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export async function migrateAccount({ db, binding, mode, ownerUid }) {
    const { uid, sourceId, recordSha256, legacyPreserved: source, wallet, avatarConfig } = binding;
    if (!modes.includes(mode) || !/^[-a-zA-Z0-9_]{1,128}$/.test(uid) ||
        !/^[a-f0-9]{64}$/.test(sourceId) || !/^[a-f0-9]{64}$/.test(recordSha256) || !source ||
        !wallet || Buffer.byteLength(JSON.stringify(binding)) > 750_000) throw Error('Invalid reviewed migration');
    const fingerprint = digest(binding);
    const userRef = db.doc(`users/${uid}`);
    const publicRef = db.doc(`publicProfiles/${uid}`);
    const archiveRef = db.doc(`migrationArchives/${sourceId}`);
    const targetRef = db.doc(`migrationTargets/${uid}`);
    return db.runTransaction(async tx => {
        const [user, projection, archive, target] = await Promise.all([
            tx.get(userRef), tx.get(publicRef), tx.get(archiveRef), tx.get(targetRef)
        ]);
        const receipt = archive.data();
        if (target.exists !== archive.exists || (target.exists && target.data().sourceId !== sourceId) ||
            (receipt && (receipt.uid !== uid || receipt.fingerprint !== fingerprint))) throw Error('Different migration binding exists');
        const descendantExists = db.hasDescendants(userRef.path) || db.hasDescendants(`privateAttempts/${uid}`);
        const intact = receipt?.status === 'applied' && same(user.data(), receipt.initialState) &&
            same(projection.data(), receipt.initialProjection) && !descendantExists;
        if (mode === 'rollback') {
            if (receipt?.status === 'rolledBack') return { status: 'rolledBack' };
            if (!intact) throw Error('Rollback requires manual reconciliation');
            tx.delete(userRef);
            tx.delete(publicRef);
            tx.update(archiveRef, { status: 'rolledBack', rolledBackAt: Date.now() });
            return { status: 'rolledBack' };
        }
        if (receipt?.status === 'applied') {
            if (user.data()?.migrationId !== sourceId || !projection.exists) throw Error('Imported profile is incomplete');
            return { status: 'applied', intact };
        }
        if (mode === 'verify') return { status: receipt?.status || 'notApplied' };
        if (user.exists || projection.exists || descendantExists) throw Error('Target requires manual reconciliation');
        const now = Date.now();
        const state = freshUser(uid, now);
        state.wallet = wallet;
        state.profile = profile({ ...state.profile, fullName: source.fullName, branch: source.branch, avatarConfig,
            bio: source.bio || '', combination: source.combination || '', instagram: source.instagram || '',
            tiktok: source.tiktok || '' }, wallet.ownedItems);
        state.migrationId = sourceId;
        state.legacyTraining = Object.fromEntries(history.filter(key => Object.hasOwn(source, key)).map(key => [key, source[key]]));
        if (binding.subscriptions) state.subscriptions = binding.subscriptions;
        if (mode === 'dry-run') return { status: 'ready' };
        const initialProjection = publicProfile(state, uid === ownerUid);
        tx.create(userRef, state);
        tx.create(publicRef, initialProjection);
        if (!target.exists) tx.create(targetRef, { sourceId });
        tx.set(archiveRef, { uid, fingerprint, recordSha256, evidenceId: binding.evidenceId, status: 'applied', at: now,
            legacyPreserved: source, initialState: state, initialProjection, previousRollbackAt: receipt?.rolledBackAt ?? null });
        return { status: 'applied', intact: true };
    });
}
