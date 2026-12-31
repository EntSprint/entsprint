// After editing inline scripts run node scripts/check-page-security.cjs --write.
// External hashes come from independently pinned integrity attributes.
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const redirect = fs.readFileSync('study/index.html', 'utf8');
assert.match(redirect, /http-equiv="refresh" content="0; url=\.\.\/"/);
assert.doesNotMatch(redirect, /<script/i);
{
    const file = 'index.html';
    const page = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const allowed = new Set(["'self'"]);
    for (const [,attrs,code] of page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        const src = attrs.match(/\bsrc="([^"]+)"/)?.[1];
        if (!src) {
            allowed.add("'sha256-" + crypto.createHash('sha256').update(code).digest('base64') + "'");
        } else if (!src.startsWith('./')) {
            assert.ok(src.startsWith('https://www.gstatic.com/firebasejs/'));
            const integrity = attrs.match(/integrity="(sha384-[A-Za-z0-9+/]{64})"/)?.[1];
            assert.ok(integrity && attrs.includes('crossorigin="anonymous"'));
            allowed.add("'" + integrity + "'");
        }
    }
    const policy = page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    const updated = policy.replace(/script-src [^;]+;/,'script-src '+[...allowed].join(' ')+';');
    assert.ok(updated.includes("script-src-attr 'none'") && updated.includes("base-uri 'none'"));
    if (process.argv.includes('--write')) fs.writeFileSync(file, page.replace(policy,updated));
    else assert.equal(policy,updated,'Stale script hashes in '+file);
    console.log(file,'verified');
}
