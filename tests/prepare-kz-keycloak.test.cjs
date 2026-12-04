'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('Keycloak bootstrap limits the Admin API service account to explicit roles and scope', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gradeup-keycloak-setup-'));
    try {
        const scripts = path.join(root, 'scripts');
        fs.mkdirSync(scripts);
        const script = path.join(scripts, 'prepare-kz-keycloak.cjs');
        fs.copyFileSync(path.resolve(__dirname, '../scripts/prepare-kz-keycloak.cjs'), script);
        const result = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);

        const realmPath = path.join(root, '.tools/keycloak/keycloak-26.8.2/data/import/gradeup-local-realm.json');
        const realm = JSON.parse(fs.readFileSync(realmPath, 'utf8'));
        const operator = realm.clients.find(client => client.clientId === 'gradeup-admin-ops');
        assert.equal(operator.serviceAccountsEnabled, true);
        assert.equal(operator.publicClient, false);
        assert.equal(operator.standardFlowEnabled, false);
        assert.equal(operator.directAccessGrantsEnabled, false);
        assert.equal(operator.fullScopeAllowed, false);
        assert.deepEqual(operator.defaultClientScopes, ['kc-admin-api']);
        assert.deepEqual(realm.clientScopeMappings['gradeup-admin-ops'], [
            { client: 'realm-management', roles: ['view-users', 'manage-users'] }
        ]);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});
