import { createRemoteJWKSet, jwtVerify } from 'jose';
export function createIdentity({ issuer, clientId, clientSecret, pool, network = fetch, authorizedParties = ['gradeup-web'] }) {
  const base = new URL(issuer);
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && base.hostname === '127.0.0.1')) throw Error('HTTPS identity issuer required');
  const jwks = createRemoteJWKSet(new URL(issuer + '/protocol/openid-connect/certs'));
  return async request => {
    const header = request.headers.authorization || '';
    if (!header.startsWith('Bearer ') || header.length > 16000) throw Error('Identity required');
    const token = header.slice(7);
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: clientId, algorithms: ['RS256'], requiredClaims:['sub','exp','iat','auth_time'],maxTokenAge:180,clockTolerance:5 });
    if (!authorizedParties.includes(payload.azp)) throw Error('Unapproved client');
    if (typeof payload.sub!=='string'||!payload.sub||!Number.isInteger(payload.auth_time)||payload.auth_time<0||payload.auth_time > Date.now()/1000+30) throw Error('Authentication time required');
    // Online introspection makes provider logout/block effective before JWT expiry.
    const body=new URLSearchParams({token,client_id:clientId,client_secret:clientSecret});
    const r=await network(issuer+'/protocol/openid-connect/token/introspect',{method:'POST',body,signal:AbortSignal.timeout(10000)});
    if (!r.ok) throw Error('Identity unavailable');
    const current=await r.json();
    if (current.active !== true || current.sub !== payload.sub || current.client_id !== payload.azp) throw Error('Inactive identity');
    const { rows }=await pool.query('SELECT uid,role FROM gradeup_identities WHERE issuer=$1 AND subject=$2',[issuer,payload.sub]);
    if (rows.length !== 1) throw Error('Explicit identity binding required');
    const binding=rows[0];
    const admin=['owner','admin','manager'].includes(binding.role) && payload.email_verified === true && payload.acr === '2';
    return { token, decoded:{...payload,uid:binding.uid,gradeup_username_verified:true,gradeup_provider:'keycloak',gradeup_sub:payload.sub,gradeup_username:payload.preferred_username,admin}, role:binding.role };
  };
}
