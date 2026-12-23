const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const {gateway} = require('../scripts/mobile-avatar.cjs');

test('Phone gateway limits peers, origins and publication routes', async t => {
    const host = 'owner.ts.net:8443';
    const server = gateway({hosts:new Set([host]), peers:new Set(['phone'])});
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    function request(path, extra={}, method='GET') {
        const headers = {host, 'x-forwarded-proto':'https', 'x-forwarded-for':'phone', ...extra};
        return new Promise((resolve,reject) => {
            http.request({hostname:'127.0.0.1', port:server.address().port, path, method, headers}, res => {
                res.resume();
                resolve(res.statusCode);
            }).on('error',reject).end();
        });
    }
    assert.equal(await request('/'),302);
    for (const headers of [{host:'other'}, {'x-forwarded-for':'unknown'}, {'x-forwarded-proto':'http'}])
        assert.equal(await request('/',headers),403);
    assert.equal(await request('/factory/publish',{},'POST'),403);
    assert.equal(await request('/factory/publish',{origin:'https://other'},'POST'),403);
    for (const path of ['/archive/factory/publish','/projects/factory/publish','/library/rollback','/library/publish','/factory/files/../state'])
        assert.equal(await request(path,{origin:'https://'+host},'POST'),403);
});
