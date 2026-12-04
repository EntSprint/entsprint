const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const test = require('node:test');
const { chromium } = require('playwright');
const { createTestDatabase } = require('../server-kz/test-database.cjs');

const root = path.resolve(__dirname, '..');
const keycloakOrigin = 'http://127.0.0.1:8180';
const webOrigin = 'http://127.0.0.1:4281';
const secret = () => randomBytes(24).toString('base64url');

function levelFlow(level, form) {
    return {
        alias: 'Level ' + level, providerId: 'basic-flow', topLevel: false,
        authenticationExecutions: [
            { authenticator: 'conditional-level-of-authentication', requirement: 'REQUIRED', priority: 10, authenticatorConfig: 'LoA ' + level },
            { authenticator: form, requirement: 'REQUIRED', priority: 20 }
        ]
    };
}

function realmFixture(realm, clientSecret, password, otpSecret) {
    const subflow = (flowAlias, priority, requirement) => ({ flowAlias, priority, requirement, authenticatorFlow: true });
    const audienceMapper = {
        name: 'gradeup-api-audience', protocol: 'openid-connect', protocolMapper: 'oidc-audience-mapper',
        config: { 'included.client.audience': 'gradeup-api', 'access.token.claim': 'true', 'id.token.claim': 'false' }
    };
    return {
        realm, enabled: true, accessTokenLifespan: 120, browserFlow: 'GradeUp browser',
        attributes: { 'acr.loa.map': '{"password":1,"2":2}' },
        authenticatorConfig: [1, 2].map(level => ({
            alias: 'LoA ' + level, config: { 'loa-condition-level': String(level), 'loa-max-age': level === 1 ? '300' : '0' }
        })),
        authenticationFlows: [
            { alias: 'GradeUp browser', providerId: 'basic-flow', topLevel: true, authenticationExecutions: [
                { authenticator: 'auth-cookie', priority: 10, requirement: 'ALTERNATIVE' },
                subflow('GradeUp credentials', 20, 'ALTERNATIVE')
            ] },
            { alias: 'GradeUp credentials', providerId: 'basic-flow', topLevel: false, authenticationExecutions: [
                subflow('Level 1', 10, 'CONDITIONAL'), subflow('Level 2', 20, 'CONDITIONAL')
            ] },
            levelFlow(1, 'auth-username-password-form'), levelFlow(2, 'auth-otp-form')
        ],
        clients: [
            { clientId: 'gradeup-api', enabled: true, protocol: 'openid-connect', publicClient: false, secret: clientSecret,
                standardFlowEnabled: false, directAccessGrantsEnabled: false },
            { clientId: 'gradeup-web', enabled: true, protocol: 'openid-connect', publicClient: true,
                standardFlowEnabled: true, directAccessGrantsEnabled: false, redirectUris: [webOrigin + '/'], webOrigins: [webOrigin],
                defaultClientScopes: ['basic', 'profile', 'email', 'acr'], protocolMappers: [audienceMapper],
                attributes: { 'pkce.code.challenge.method': 'S256' } }
        ],
        users: [{
            username: 'synthetic-owner', enabled: true, email: 'synthetic-owner@example.invalid',
            emailVerified: true, firstName: 'Synthetic', lastName: 'Owner',
            credentials: [
                { type: 'password', value: password, temporary: false },
                { type: 'otp', userLabel: 'Synthetic test OTP', secretData: JSON.stringify({ value: otpSecret }),
                    credentialData: JSON.stringify({ subType: 'totp', digits: 6, counter: 0, period: 30, algorithm: 'HmacSHA1' }) }
            ]
        }]
    };
}

test('Keycloak MFA grants ADMIN only after password and OTP yield ACR 2', { timeout: 90000 }, async () => {
    const config = JSON.parse(fs.readFileSync(path.join(root, '.private/kz-local/identity.json'), 'utf8'));
    assert.equal(config.issuer, keycloakOrigin + '/realms/gradeup-local');
    const realm = 'gradeup-synthetic-mfa-' + randomBytes(6).toString('hex');
    const issuer = keycloakOrigin + '/realms/' + realm;
    const clientSecret = secret(), password = secret(), otpSecret = secret();
    const auth = await fetch(keycloakOrigin + '/realms/master/protocol/openid-connect/token', {
        method: 'POST',
        body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: config.adminUsername, password: config.adminPassword })
    });
    assert.equal(auth.status, 200, 'Local Keycloak operator authentication');
    const headers = { Authorization: 'Bearer ' + (await auth.json()).access_token, 'Content-Type': 'application/json' };
    const created = await fetch(keycloakOrigin + '/admin/realms', { method: 'POST', headers, body: JSON.stringify(realmFixture(realm, clientSecret, password, otpSecret)) });
    assert.equal(created.status, 201, 'Create a disposable synthetic realm');
    let browser, web, database;
    try {
        database = await createTestDatabase();
        const { createIdentity } = await import('../server-kz/identity.mjs');
        const verify = createIdentity({ issuer, clientId: 'gradeup-api', clientSecret, pool: database.pool });
        const { createApi } = await import('../server-kz/server.mjs');
        const uid = 'synthetic-mfa-owner';
        const api = createApi({ pool: database.pool, verify, ownerUid: uid });
        const bundle = require('esbuild').buildSync({
            stdin: { resolveDir: root, contents: `
                import Keycloak from 'keycloak-js';
                const requested = new URLSearchParams(location.search).get('level');
                const kc = new Keycloak({ url: ${JSON.stringify(keycloakOrigin)}, realm: ${JSON.stringify(realm)}, clientId: 'gradeup-web' });
                kc.init({checkLoginIframe:false,pkceMethod:'S256'}).then(authenticated => {
                    if (authenticated) { window.accessToken = kc.token; return; }
                    return kc.login({ redirectUri: location.origin + '/', acr: { essential: true, values: [requested] } });
                });
            ` },
            write: false, bundle: true, format: 'iife'
        }).outputFiles[0].contents;
        web = http.createServer((req, res) => {
            if (req.url === '/api') return api.emit('request', req, res);
            res.setHeader('Content-Type', req.url === '/client.js' ? 'text/javascript' : 'text/html');
            res.end(req.url === '/client.js' ? bundle : '<!doctype html><script src="/client.js"></script>');
        });
        await new Promise((resolve, reject) => web.once('error', reject).listen(4281, '127.0.0.1', resolve));
        browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

        async function browserLogin(level, withOtp) {
            const page = await browser.newPage();
            try {
                await page.goto(webOrigin + '/?level=' + level);
                await page.locator('#username').fill('synthetic-owner');
                await page.locator('#password').fill(password);
                await page.locator('#kc-login').click();
                if (withOtp) {
                    await page.locator('#otp').waitFor();
                    const java = path.join(root, '.tools/java/jdk-21.0.13.1+2/bin/java.exe');
                    const jars = path.join(root, '.tools/keycloak/keycloak-26.8.2/lib/lib/main/*');
                    const otp = execFileSync(java, ['-cp', jars, path.join(__dirname, 'keycloak-totp-fixture.java')], { input: otpSecret, encoding: 'utf8' });
                    await page.locator('#otp').fill(otp.trim());
                    await page.locator('#kc-otp-login-form [type=submit]').click();
                }
                await page.waitForFunction(() => Boolean(window.accessToken), undefined, { timeout: 10000 });
                return await page.evaluate(() => window.accessToken);
            } finally { await page.close(); }
        }
        const weakToken = await browserLogin('password', false);
        const claims = JSON.parse(Buffer.from(weakToken.split('.')[1], 'base64url'));
        assert.equal(claims.acr, 'password');
        await database.pool.query('INSERT INTO gradeup_identities VALUES ($1,$2,$3,$4,$5)', [issuer, claims.sub, uid, 'owner', 'synthetic-mfa-test']);
        const request = (token, action, payload = {}) => fetch(webOrigin + '/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
            body: JSON.stringify({ action, payload })
        });
        assert.equal((await request(weakToken, 'bootstrap')).status, 200);
        assert.equal((await request(weakToken, 'admin', { command: 'list' })).status, 403);
        const strongToken = await browserLogin('2', true);
        const admin = await request(strongToken, 'adminAccess');
        assert.equal(admin.status, 200);
        assert.deepEqual((await admin.json()).result, { enabled: true, recent: true });
        assert.equal((await request(strongToken, 'admin', { command: 'list' })).status, 200);
    } finally {
        if (browser) await browser.close();
        if (web?.listening) await new Promise(resolve => web.close(resolve));
        if (database) await database.pg.close();
        const removed = await fetch(keycloakOrigin + '/admin/realms/' + realm, { method: 'DELETE', headers });
        assert.equal(removed.status, 204, 'Remove the disposable synthetic realm');
    }
});
