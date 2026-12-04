'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright');
const sharp = require('sharp');
const { createServer } = require('../scripts/serve-avatar-studio.cjs');
const { readRuntimePack, adaptRuntimeHtml } = require('../scripts/avatar-studio-review.cjs');

test('synthetic Abu: all four reviews gate manifest, WebP and local GradeUp renderer', { timeout: 180000 }, async t => {
    const model = await import('../avatar-studio/model.mjs');
    const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch(await fs.access(chrome).then(() => ({ executablePath: chrome }), () => ({})));
    t.after(() => browser.close());
    const server = createServer();
    t.after(() => server.close());
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const png = async fill => sharp({ create: { width: 2048, height: 2048, channels: 4, background: '#0000' } })
        .composite([{ input: Buffer.from(`<svg width="2048" height="2048"><rect x="960" y="960" width="128" height="128" fill="${fill}"/></svg>`) }]).png().toBuffer();
    const fixture = { format: 'gradeup-avatar-studio', version: 1, character: 'monkey', pose: 'idle',
        wardrobe: { outfit: 'hoodie_blue', pants: 'jeans_blue', shoes: 'sneakers_white', accessory: 'none' }, layers: [], assets: {} };
    const common = randomUUID();
    fixture.assets[common] = { name: 'synthetic-body.png', png: 'data:image/png;base64,' + (await png('#526a92')).toString('base64') };
    for (const group of ['base', 'outfit', 'pants', 'shoes', 'face']) {
        for (const slot of model.slots(fixture.character, group)) {
            const poses = group === 'face' ? Object.keys(model.POSES) : ['all'];
            for (const pose of poses) {
                const asset = group === 'face' ? randomUUID() : common;
                if (group === 'face') {
                    const color = { idle: '#bb77ee', correct: '#33ee45', wrong: '#e03070', finish: '#009eff' }[pose];
                    fixture.assets[asset] = { name: 'synthetic-face-' + pose + '.png', png: 'data:image/png;base64,' + (await png(color)).toString('base64') };
                }
                fixture.layers.push({ ...slot, character: fixture.character, group, item: fixture.wardrobe[group] || '', pose,
                    anchor: slot.pivot, visible: true, x: 0, y: 0, scale: 1, rotation: 0, asset });
            }
        }
    }
    await page.goto(origin);
    await page.locator('#review-panel summary').click();
    assert.equal(await page.locator('#prepare-review').isDisabled(), true);
    await page.locator('#project-file').setInputFiles({ name: 'synthetic.studio.json', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(fixture)) });
    await page.getByText('Проект открыт.').waitFor();
    await page.locator('#prompt-panel summary').click();
    await page.waitForFunction(() => document.getElementById('prompt-text').value.length > 0);
    assert.match(await page.locator('#prompt-text').inputValue(), /original monkey/);
    await page.locator('#prompt-kind').selectOption('face');
    assert.match(await page.locator('#prompt-path').inputValue(), /monkey\/idle\/face\/face\.png$/);
    const prepared = page.waitForResponse(response => response.url() === origin + '/review', { timeout: 90000 });
    await page.locator('#prepare-review').click();
    const prepareResponse = await prepared;
    const data = await prepareResponse.json();
    assert.equal(prepareResponse.status(), 200, data.error);
    const id = data.id;
    const root = path.resolve(__dirname, '../.private/avatar-studio/reviews');
    const pack = path.resolve(root, id);
    assert.equal(path.dirname(pack), root);
    t.after(() => fs.rm(pack, { recursive: true, force: true, maxRetries: 5 }));
    const manifestUrl = origin + '/review/' + id + '/manifest';
    assert.equal((await fetch(manifestUrl)).status, 404);
    assert.equal((await fetch(origin + '/review/' + id + '/wrong/navy')).status, 200);
    const rejected = await page.request.post(origin + '/export', { headers: { Origin: origin, 'Content-Type': 'application/json' },
        data: { id, checks: { light200: true } } });
    assert.equal(rejected.status(), 400);
    await page.locator('#review-checks').waitFor();
    assert.equal(await page.locator('#export-pack').isDisabled(), true);
    for (const checkbox of await page.locator('#review-checks input').all()) await checkbox.check();
    const exported = page.waitForResponse(response => response.url() === origin + '/export', { timeout: 120000 });
    await page.locator('#export-pack').click();
    const exportResponse = await exported;
    assert.equal(exportResponse.status(), 200, (await exportResponse.json()).error);
    await page.getByRole('link', { name: 'Скачать manifest' }).waitFor();
    const manifest = await fetch(manifestUrl).then(response => response.json());
    assert.equal(manifest.key, 'monkey:hoodie_blue:jeans_blue:sneakers_white:none');
    assert.equal(Object.keys(manifest.states).length, 4);
    for (const state of Object.values(manifest.states)) {
        for (const size of [640, 960]) {
            assert.equal((await sharp(await fs.readFile(path.join(pack, state.images[size].file))).metadata()).width, size);
        }
    }
    assert.equal(readRuntimePack(id).key, manifest.key);
    const studio = readRuntimePack(id);
    const demoPage = await browser.newPage();
    const html = await fs.readFile(path.resolve(__dirname, '../index.html'), 'utf8');
    await demoPage.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname === '/renderer-case') return route.fulfill({ contentType: 'text/html', body: adaptRuntimeHtml(html, [studio]) });
        if (url.pathname === '/config.js') return route.fulfill({ contentType: 'text/javascript', body: 'window.ENTSPRINT_CONFIG={cloudEnabled:false,demoMode:true};' });
        const picture = /\/studio-avatar\/[a-f0-9-]+\/(idle|correct|wrong|finish)\.webp/.exec(url.pathname);
        if (picture) return route.fulfill({ contentType: 'image/webp', body: studio.files[picture[1]] });
        return route.abort();
    });
    await demoPage.goto(origin + '/renderer-case');
    const poses = await demoPage.evaluate(async () => {
        const stage = document.createElement('div');
        stage.innerHTML = '<div class="mascot-figure"></div>';
        document.body.append(stage);
        renderMascotScene(stage, DEFAULT_AVATAR);
        await Promise.all([...stage.querySelectorAll('.mascot-abu-poses img')].map(image => image.decode()));
        updateAbuArtwork(stage, 'sad');
        const wrong = stage.querySelector('.mascot-abu-poses img:not([hidden])').src;
        updateAbuArtwork(stage, 'sad', 'result-encourage');
        const finish = stage.querySelector('.mascot-abu-poses img:not([hidden])').src;
        renderMascotScene(stage, { ...DEFAULT_AVATAR, animal: 'owl' });
        return { wrong, finish, fallback: Boolean(stage.querySelector('.mascot-rig')) && !stage.querySelector('[data-studio]') };
    });
    assert.deepEqual(poses, { wrong: origin + '/studio-avatar/' + id + '/wrong.webp',
        finish: origin + '/studio-avatar/' + id + '/finish.webp', fallback: true });
    await page.locator('#layers li input').first().uncheck();
    assert.equal(await page.locator('#export-pack').isDisabled(), true);
});
