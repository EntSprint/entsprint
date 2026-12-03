// Verification depends only on Google's public keys and its current account lookup.
// No service-account key or user refresh token is stored in this backend.
import { currentUsernameSession } from './username-auth.js';
const keys = new Map();
const nextRefresh = new Map();
const decode = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0))));
async function signingKeys(url, kid, network) {
    const now = Date.now();
    const cached = keys.get(url);
    if (cached && now < cached.until && cached.values.some(key => key.kid === kid)) return cached.values;
    if (cached && now < cached.until && now < (nextRefresh.get(url) || 0)) return cached.values;
    if (cached && now < cached.until) nextRefresh.set(url, now + 60_000);
    const response = await network(url, {signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error('Signing keys unavailable');
    const data = await response.json();
    if (!Array.isArray(data.keys)) throw Error('Signing keys unavailable');
    keys.set(url, {values:data.keys,until:Date.now()+3600000});
    nextRefresh.set(url, Date.now() + 60_000);
    return data.keys;
}
export async function verifyJwt(token, url, expected, network = fetch) {
    if (typeof token !== 'string' || token.length > 12000) throw Error('Invalid token');
    const pieces = token.split('.'); if (pieces.length !== 3) throw Error('Invalid token');
    const header = decode(pieces[0]), claims = decode(pieces[1]);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid.length > 128) throw Error('Invalid signing key');
    const values = await signingKeys(url, header.kid, network);
    const jwk = values.find(key=>key.kid===header.kid && key.kty==='RSA'); if (!jwk) throw Error('Unknown signing key');
    const key = await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    const signature = Uint8Array.from(atob(pieces[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,signature,new TextEncoder().encode(pieces[0]+'.'+pieces[1]))) throw Error('Invalid signature');
    const now = Math.floor(Date.now()/1000);
    if (claims.iss !== expected.issuer || !(Array.isArray(claims.aud)?claims.aud:[claims.aud]).includes(expected.audience)
        || !Number.isInteger(claims.exp) || claims.exp <= now || !Number.isInteger(claims.iat) || claims.iat > now+60
        || (claims.nbf !== undefined && (!Number.isInteger(claims.nbf) || claims.nbf > now))
        || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 || /[\/\x00-\x20]/.test(claims.sub)) throw Error('Invalid token claims');
    return claims;
}
export async function identity(request, env, network = fetch) {
    const header = request.headers.get('Authorization') || '';
    if (!header.startsWith('Bearer ')) throw Error('ID token required');
    const token = header.slice(7);
    const decoded = await verifyJwt(token,'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',{
        issuer:`https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,audience:env.FIREBASE_PROJECT_ID
    },network);
    const pilot = String(env.PILOT_UIDS || '').split(',').filter(Boolean);
    if (pilot.length && !pilot.includes(decoded.sub)) throw Error('Pilot access is not approved for this UID');
    const username = decoded.firebase?.sign_in_provider === 'custom' && decoded.gradeup_provider === 'clerk';
    if ((!username && decoded.email_verified !== true) || !Number.isInteger(decoded.auth_time) || decoded.auth_time < 0 || decoded.auth_time > Date.now()/1000+60) throw Error('Verified identity required');
    const usernameSession = username ? await currentUsernameSession(decoded, env) : null;
    const response = await network(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(10000)
    });
    if (!response.ok) throw Error('Account unavailable');
    const account = (await response.json()).users?.[0];
    if (!account || account.localId !== decoded.sub || account.disabled === true || (!username && account.emailVerified !== true)
        || !/^\d+$/.test(String(account.validSince)) || decoded.auth_time < Number(account.validSince)) throw Error('Invalid or revoked session');
    const app = await appIdentity(request, env, network);
    return {token,decoded:{...decoded,uid:decoded.sub,gradeup_username_verified:username,
        ...(usernameSession ? {auth_time:Math.min(decoded.auth_time,Math.floor(usernameSession.session.createdAt/1000)),gradeup_username:usernameSession.user.username} : {})},account,app};
}
export async function appIdentity(request, env, network = fetch) {
    const appToken = request.headers.get('X-Firebase-AppCheck');
    const app = await verifyJwt(appToken,'https://firebaseappcheck.googleapis.com/v1/jwks',{
        issuer:`https://firebaseappcheck.googleapis.com/${env.FIREBASE_PROJECT_NUMBER}`,audience:`projects/${env.FIREBASE_PROJECT_NUMBER}`
    },network);
    if (app.sub !== env.FIREBASE_APP_ID || app.exp-app.iat > 3600) throw Error('App not allowed');
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(appToken)))].map(b=>b.toString(16).padStart(2,'0')).join('');
    return {tokenHash:digest,expiresAt:app.exp*1000};
}
