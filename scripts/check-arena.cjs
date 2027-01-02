// Local browser regression. No production account or remote requests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const lightweight = process.argv.includes('--light');
(async () => {
    const browser = await chromium.launch({
        executablePath: process.env.CHROME_PATH,
        args: lightweight ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
    });
    try {
        const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
        const errors = [];
        page.on('pageerror', (e) => {
            errors.push(e.message);
            console.error(e.stack);
        });
        page.on('console', (msg) => {
            if (msg.type() === 'error' && !msg.text().includes('net::ERR_FAILED'))
                console.error(msg.text().slice(0, 190));
        });
        page.setDefaultTimeout(13000);
        let role = 'guest',
            gameLoads = 0;
        await page.route('**/*', (route) => {
            const url = new URL(route.request().url());
            if (url.origin !== 'http://localhost') return route.abort();
            if (url.pathname === '/config.js')
                return route.fulfill({
                    contentType: 'text/javascript',
                    body: 'window.ENTSPRINT_CONFIG={cloudEnabled:false}',
                });
            if (url.pathname === '/arena.html' && role !== 'guest')
                return route.fulfill({
                    contentType: 'text/html',
                    body: fs.readFileSync(path.join(root, 'arena.html'), 'utf8').replace(/ integrity="[^"]*"/g, ''),
                });
            if (url.pathname === '/assets/security-pilot.js' && role !== 'guest') {
                const state = {
                    uid: 'demo',
                    offlineCache: role === 'cached',
                    status: 'active',
                    profile: { avatarConfig: { animal: 'fox' } },
                    access: { allAccess: role !== 'student' },
                };
                const live = { ...state, access: { allAccess: role === 'owner' } };
                return route.fulfill({
                    contentType: 'text/javascript',
                    body: `window.GradeUpSecurity={enabled:true,user:{uid:"demo"},state:${JSON.stringify(state)},request:async()=> (${JSON.stringify(live)}),logout:async()=>{GradeUpSecurity.user=null;dispatchEvent(new Event("gradeup-auth-changed"))}}`,
                });
            }
            if (url.pathname === '/assets/arena.js') gameLoads++;
            const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
            if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
            return route.fulfill({ path: file });
        });
        const gate = 'http://localhost/arena.html';
        await page.goto(gate);
        await page.waitForSelector('#gateLogin');
        for (role of ['student', 'revoked', 'cached']) {
            await page.goto(gate);
            await page.waitForFunction(
                () =>
                    document.querySelector('#gateStatus').textContent.includes('только') ||
                    document.querySelector('#gateStatus').textContent.includes('Не удалось'),
            );
            assert.equal(await page.isVisible('#arena'), false);
            assert.equal(gameLoads, 0);
        }
        await assert.rejects(
            page.evaluate(async () => {
                await (await import('/assets/arena.js?v=4')).launch({ animal: 'wolf' });
            }),
            /Owner session required/,
        );
        role = 'owner';
        await page.goto('http://localhost/');
        const name = process.env.ARENA_SHORTCUT_NAME;
        await page.evaluate((fullName) => {
            const profile = { fullName, branch: 'Тест' };
            localStorage.setItem('ent_reset_welcome_v2', 'done');
            localStorage.setItem('ent_profile_v2', JSON.stringify(profile));
            localStorage.setItem('ent_session_v2', JSON.stringify(profile.fullName));
            localStorage.setItem(
                'ent_accounts_v2',
                JSON.stringify([
                    {
                        ...profile,
                        avatarConfig: { animal: 'wolf', outfit: 'jacket_sport', accessory: 'cap' },
                        learned: [],
                        streaks: {},
                        examResults: [],
                    },
                ]),
            );
        }, name || 'Тест арены');
        await page.reload();
        await page.click('[data-pace=detail]');
        if (name) {
            await page.waitForSelector('#arenaNav');
            assert.equal(await page.locator('.nav-btn:visible').count(), 6);
            await page.click('#creatorNav');
            await page.waitForSelector('#creatorPage:visible');
            for(const width of [320,390,768,1080]) {
                await page.setViewportSize({width,height:800});
                assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.nav-btn:not([hidden])')].every(node=>node.scrollWidth<=node.clientWidth+1)), 'Navigation width '+width);
            }
            await page.setViewportSize({width:390,height:800});
            await page.click('#arenaNav');
        }
        else {
            assert.equal(await page.isVisible('#arenaNav'), false);
            await page.evaluate(() =>
                sessionStorage.setItem(
                    'gu-arena-appearance',
                    JSON.stringify({ at: Date.now(), avatar: getCurrentAccount().avatarConfig }),
                ),
            );
            await page.goto(gate);
        }
        const shot = async (name) => {
            if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') });
        };
        if (lightweight) {
            await page.click('.ga-go');
            await page.waitForSelector('.ga-wheel');
            await page.click('.ga-top button');
        } else {
            await page.waitForSelector('.gp-avatar[data-animated=wolf]');
            await page.waitForTimeout(650);
            await shot('arena-profile');
            await page.click('.gp-primary');
            await page.waitForSelector('.gp-flying[data-animated=wolf]');
            await page.waitForSelector('.gp-slot:nth-child(3).ready');
            await shot('arena-match');
            await page.click('.gp-party button');
            await page.click('.gp-primary');
            await page.waitForSelector('.gp-slot:nth-child(5).ready');
            await page.waitForSelector('.gp-wheel');
            await page.locator('.gp-controls button').first().click();
            await page.click('#gateStart');
            for (const field of ['race', 'stars', 'lava']) {
                await page.locator('.gp-side').last().click();
                await page.click('.gp-primary');
                await page.click('.brief .gp-primary');
                await page.waitForSelector('.gp-hud.' + field);
                await page.keyboard.down('KeyW');
                await page.waitForTimeout(3500);
                await page.keyboard.up('KeyW');
                await shot('arena-new-' + field);
                await page.click('.gp-pause');
                await page.click('.gp-cover .gp-sub');
            }
            await page.click('.gp-tabs button:last-child');
            await page.locator('.gp-side').first().click();
            await page.click('.gp-primary');
            await page.click('.brief .gp-primary');
            await page.waitForSelector('.gp-play.duo');
            assert.equal(await page.locator('.gp-stick').count(), 2);
            await page.evaluate(() => {
                GradeUpSecurity.state.access.allAccess = false;
                dispatchEvent(new Event('gradeup-auth-changed'));
            });
        }
        await page.waitForSelector('#arena', { state: 'hidden' });
        await page.click('#gateLogout');
        await page.waitForSelector('#gateLogin');
        assert.deepEqual(errors, []);
        console.log('Arena regression passed', lightweight ? 'light' : 'WebGL');
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
