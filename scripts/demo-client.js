// Identity for the isolated, loopback-only demo. It is never bundled into Pages.
const sessionKey = 'gradeup_beta_demo_session_v1';
let session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
let state = null;

function setSession(next) {
    session = next;
    if (next) sessionStorage.setItem(sessionKey, JSON.stringify(next));
    else sessionStorage.removeItem(sessionKey);
}

async function request(action, payload = {}) {
    const response = await fetch('/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session?.token },
        body: JSON.stringify({ action, payload })
    });
    const body = await response.json();
    if (!response.ok) throw Object.assign(Error('Demo operation failed'), { code: body.error?.code });
    return body.result;
}

const changed = () => window.dispatchEvent(new Event('gradeup-auth-changed'));
async function refresh() {
    const current = session;
    const next = await request('getState');
    if (session === current) {
        state = next;
        changed();
    }
    return state;
}

async function login(profile) {
    const response = await fetch('/demo-session/' + encodeURIComponent(profile), { method: 'POST' });
    if (!response.ok) throw Error('Demo sign-in failed');
    setSession(await response.json());
    try {
        await refresh();
    } catch (error) {
        await logout();
        throw error;
    }
}

async function logout() {
    const token = session?.token;
    setSession(null);
    state = null;
    changed();
    if (token) await fetch('/demo-session/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }).catch(() => {});
}

const ready = session ? refresh().catch(() => logout()) : Promise.resolve(null);
window.GradeUpSecurity = {
    enabled: true,
    get user() { return state && { uid: state.uid }; },
    get state() { return state; },
    ready: () => ready,
    refresh,
    request,
    operationId: () => crypto.randomUUID(),
    errorMessage: error => error?.code === 'permission-denied'
        ? 'У этого профиля нет доступа к операции. Если сеанс завершён, войдите снова.'
        : 'Демонстрационная операция не подтверждена. Попробуйте ещё раз.',
    async mayOpenAdmin() {
        return Boolean(session && (await request('adminAccess')).enabled);
    },
    async mutate(action, payload, operationId = crypto.randomUUID()) {
        const result = await request(action, { operationId, ...payload });
        await refresh();
        return result;
    },
    publicProfiles: () => fetch('/publicProfiles').then(response => response.json()).then(body => body.result),
    reviews: () => fetch('/reviews').then(response => response.json()).then(body => body.result),
    reactions: async () => [],
    login,
    logout
};
