import { createHash } from 'node:crypto';
import { createClerkClient, verifyToken } from '@clerk/backend';

// Clerk owns password verification, uniqueness, email binding and recovery.
// Firebase remains the identity presented to GradeUp. No email-based auto-linking.
export const usernameUid = (issuer, subject) => 'clerk_' + createHash('sha256').update(issuer + '\0' + subject).digest('hex');
const client = env => createClerkClient({ secretKey: env.CLERK_SECRET_KEY });

export async function currentUsernameSession(claims, env, provider = client(env)) {
    if (env.USERNAME_AUTH_ENABLED !== 'true' || !env.CLERK_ISSUER || !env.CLERK_SECRET_KEY ||
        claims.gradeup_provider !== 'clerk' || !/^user_[a-zA-Z0-9]+$/.test(claims.gradeup_sub || '') ||
        !/^sess_[a-zA-Z0-9]+$/.test(claims.gradeup_sid || '') ||
        claims.sub !== usernameUid(env.CLERK_ISSUER, claims.gradeup_sub)) throw Error('Untrusted username identity');
    const [session, user] = await Promise.all([
        provider.sessions.getSession(claims.gradeup_sid), provider.users.getUser(claims.gradeup_sub)
    ]);
    if (session.id !== claims.gradeup_sid || session.userId !== claims.gradeup_sub || session.status !== 'active' ||
        ![session.createdAt,session.expireAt,session.abandonAt].every(Number.isSafeInteger) || session.createdAt > Date.now() ||
        session.expireAt <= Date.now() || session.abandonAt <= Date.now() || user.id !== claims.gradeup_sub ||
        user.banned || user.locked || user.deprovisioned || !user.username || !user.passwordEnabled) throw Error('Username session unavailable');
    return { session, user };
}

export async function exchangeUsernameSession(token, env, { provider = client(env), verify = verifyToken, mint = mintFirebaseToken } = {}) {
    if (env.USERNAME_AUTH_ENABLED !== 'true' || !env.CLERK_JWT_PUBLIC_KEY || !env.FIREBASE_CUSTOM_AUTH_CREDENTIAL ||
        typeof token !== 'string' || token.length > 12000) throw Error('Username authentication is not configured');
    const parties = String(env.ALLOWED_ORIGINS || '').split(',').filter(Boolean);
    const verified = await verify(token, { jwtKey: env.CLERK_JWT_PUBLIC_KEY, authorizedParties: parties });
    const proof = verified;
    if (!proof || proof.iss !== env.CLERK_ISSUER || !parties.includes(proof.azp) ||
        !Number.isSafeInteger(proof.iat) || !Number.isSafeInteger(proof.exp) || proof.exp <= Date.now() / 1000 ||
        proof.iat > Date.now() / 1000 + 30 || (proof.nbf !== undefined && proof.nbf > Date.now() / 1000)) throw Error('Invalid provider proof');
    const uid = usernameUid(proof.iss, proof.sub);
    const claims = { gradeup_provider: 'clerk', gradeup_sub: proof.sub, gradeup_sid: proof.sid };
    const { session } = await currentUsernameSession({ ...claims, sub: uid }, env, provider);
    // Reject stale provider sessions for token issuance. Normal Firebase refresh is
    // checked against the live Clerk session on every GradeUp request.
    if (!Number.isSafeInteger(session.createdAt) || session.createdAt > Date.now()) throw Error('Invalid session age');
    return { customToken: await mint(uid, claims, env) };
}

async function mintFirebaseToken(uid, claims, env) {
    const credential = JSON.parse(env.FIREBASE_CUSTOM_AUTH_CREDENTIAL);
    if (credential.project_id !== env.FIREBASE_PROJECT_ID ||
        !String(credential.client_email).endsWith('@' + env.FIREBASE_PROJECT_ID + '.iam.gserviceaccount.com')) throw Error('Wrong Firebase signer');
    const der = Uint8Array.from(atob(credential.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const data = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({
        iss: credential.client_email, sub: credential.client_email,
        aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
        iat: now, exp: now + 300, uid, claims
    });
    return data + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, Buffer.from(data))).toString('base64url');
}
