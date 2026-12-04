const failure = (code, message) => Object.assign(new Error(message), { code });

export function createKeycloakAdmin({ issuer, clientId, clientSecret, network = fetch, now = Date.now }) {
  const base = new URL(issuer);
  const realmMatch = /^\/realms\/([^/]+)$/.exec(base.pathname);
  if ((!['https:', 'http:'].includes(base.protocol) ||
      (base.protocol === 'http:' && base.hostname !== '127.0.0.1')) ||
      !realmMatch || !/^[-a-zA-Z0-9_.]{1,128}$/.test(realmMatch[1]) || ['.', '..'].includes(realmMatch[1]) ||
      base.username || base.password || base.search || base.hash ||
      typeof clientId !== 'string' || !clientId || typeof clientSecret !== 'string' || !clientSecret) {
    throw Error('A trusted Keycloak issuer and confidential client are required');
  }

  const tokenUrl = new URL(`${base.pathname}/protocol/openid-connect/token`, base.origin);
  const usersUrl = new URL(`/admin/realms/${encodeURIComponent(realmMatch[1])}/users/`, base.origin);
  let token = '';
  let tokenExpiresAt = 0;
  let pendingToken;

  async function accessToken() {
    if (token && tokenExpiresAt > now() + 15000) return token;
    if (pendingToken) return pendingToken;
    pendingToken = (async () => {
      let response;
      try {
        response = await network(tokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret
          }),
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        });
      } catch {
        throw failure('unavailable', 'Keycloak Admin API unavailable');
      }
      if (!response.ok) throw failure('unavailable', 'Keycloak operator credentials were rejected');
      let result;
      try { result = await response.json(); }
      catch { throw failure('unavailable', 'Keycloak returned an invalid operator token'); }
      if (typeof result.access_token !== 'string' || !Number.isInteger(result.expires_in) || result.expires_in < 1) {
        throw failure('unavailable', 'Keycloak returned an invalid operator token');
      }
      token = result.access_token;
      tokenExpiresAt = now() + result.expires_in * 1000;
      return token;
    })();
    try { return await pendingToken; }
    finally { pendingToken = undefined; }
  }

  async function requestUser(subject, method, body) {
    if (typeof subject !== 'string' || !/^[-a-zA-Z0-9_]{1,128}$/.test(subject)) {
      throw failure('invalid-argument', 'Invalid Keycloak subject');
    }
    let response;
    try {
      response = await network(new URL(encodeURIComponent(subject), usersUrl), {
        method,
        headers: {
          Authorization: `Bearer ${await accessToken()}`,
          ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        redirect: 'error',
        signal: AbortSignal.timeout(10000)
      });
    } catch (error) {
      if (error?.code === 'invalid-argument' || error?.code === 'unavailable') throw error;
      throw failure('unavailable', 'Keycloak Admin API unavailable');
    }
    if (response.status === 404) throw failure('not-found', 'Keycloak account not found');
    if (response.status === 409) throw failure('already-exists', 'Keycloak rejected the duplicate login');
    if (response.status === 401 || response.status === 403) {
      token = '';
      tokenExpiresAt = 0;
      throw failure('unavailable', 'Keycloak operator lacks the required user-management role');
    }
    return response;
  }

  return {
    async getUser(requestIssuer, subject) {
      if (requestIssuer !== issuer) throw failure('permission-denied', 'Issuer mismatch');
      const response = await requestUser(subject, 'GET');
      if (!response.ok) throw failure('unavailable', 'Keycloak Admin API unavailable');
      let user;
      try { user = await response.json(); }
      catch { throw failure('unavailable', 'Keycloak returned an invalid user record'); }
      if (user.id !== subject || typeof user.username !== 'string') {
        throw failure('unavailable', 'Keycloak returned an inconsistent user record');
      }
      return { id: user.id, username: user.username };
    },
    async setUsername(requestIssuer, subject, username) {
      if (requestIssuer !== issuer) throw failure('permission-denied', 'Issuer mismatch');
      const response = await requestUser(subject, 'PUT', { username });
      if (!response.ok && response.status !== 204) throw failure('unavailable', 'Keycloak rejected the login update');
      const updated = await this.getUser(requestIssuer, subject);
      if (updated.username !== username) throw failure('unavailable', 'Keycloak did not confirm the login update');
      return updated;
    }
  };
}
