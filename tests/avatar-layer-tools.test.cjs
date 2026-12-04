'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const sharp = require('sharp');
const { inspect, composeReview, prepareReviewManifest, removeConnectedBackground, exportReviewedWebp } = require('../scripts/avatar-layer-tools.cjs');

async function removeTempDirectory(dir) {
    for (let attempt = 0; attempt < 10; attempt++) {
        try {
            fs.rmSync(dir, { recursive: true, force: true });
            return;
        } catch (error) {
            if (error.code !== 'EPERM' || attempt === 9) throw error;
            await new Promise(resolve => setTimeout(resolve, 250));
        }
    }
}

test('Avatar tools inspect alpha, remove only connected matte and compose registered layers on two backgrounds', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gradeup-avatar-tools-'));
    try {
        const matte = path.join(dir, 'matte.png');
        const cleaned = path.join(dir, 'cleaned.png');
        const layer = path.join(dir, 'layer.png');
        const manifest = path.join(dir, 'manifest.json');
        const output = path.join(dir, 'review');
        const pixels = Buffer.alloc(12 * 12 * 4);
        for (let i = 0; i < 144; i++) pixels.set([240, 240, 240, 255], i * 4);
        for (let y = 4; y < 8; y++) for (let x = 4; x < 8; x++) pixels.set([30, 70, 180, 255], (y * 12 + x) * 4);
        await sharp(pixels, { raw: { width: 12, height: 12, channels: 4 } }).png().toFile(matte);
        const report = await removeConnectedBackground(matte, cleaned, 12, dir);
        assert.ok(report.changedPixels > 0);
        const { data } = await sharp(cleaned).raw().toBuffer({ resolveWithObject: true });
        assert.equal(data[3], 0);
        assert.equal(data[(5 * 12 + 5) * 4 + 3], 255);
        assert.equal((await inspect(cleaned)).hasAlpha, true);

        const registered = Buffer.alloc(2048 * 2048 * 4);
        for (let i = 0; i < 2048 * 2048; i++) registered.set([40, 100, 220, 0], i * 4);
        for (let y = 800; y < 1000; y++) for (let x = 900; x < 1100; x++) registered.set([40, 100, 220, 255], (y * 2048 + x) * 4);
        await sharp(registered, { raw: { width: 2048, height: 2048, channels: 4 } }).png().toFile(layer);
        fs.writeFileSync(manifest, JSON.stringify({
            schema: 1, character: 'monkey', canvas: { width: 2048, height: 2048 }, floor: 1920,
            layers: [{ file: 'layer.png', id: 'torso', z: 1, pivot: [1000, 900] }]
        }));
        const composite = await composeReview(manifest, output, dir);
        assert.equal(composite.layers, 1);
        assert.deepEqual(composite.outputs.map(file => path.basename(file)).sort(), ['composite-light.png', 'composite-navy.png', 'composite-transparent.png']);
        assert.equal((await inspect(path.join(output, 'composite-transparent.png'))).alphaMin, 0);
        await assert.rejects(composeReview(manifest, output, dir), /overwrite/);
    } finally {
        await removeTempDirectory(dir);
    }
});

test('Avatar export is bound to the exact manually approved transparent composite', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gradeup-avatar-review-'));
    try {
        const layer = path.join(dir, 'layer.png');
        const manifest = path.join(dir, 'manifest.json');
        const reviewed = path.join(dir, 'reviewed.json');
        const changed = path.join(dir, 'changed.png');
        const output = path.join(dir, 'approved.webp');
        const pixels = Buffer.alloc(2048 * 2048 * 4);
        for (let i = 0; i < 2048 * 2048; i++) pixels.set([40, 100, 220, 0], i * 4);
        for (let y = 800; y < 1000; y++) for (let x = 900; x < 1100; x++) pixels.set([40, 100, 220, 255], (y * 2048 + x) * 4);
        await sharp(pixels, { raw: { width: 2048, height: 2048, channels: 4 } }).png().toFile(layer);
        const layerIds = ['tail', 'torso', 'head', 'leg-left', 'leg-right', 'foot-left', 'foot-right',
            'top', 'pants', 'shoe-left', 'shoe-right', 'arm-left', 'arm-right', 'hand-left', 'hand-right',
            'sleeve-left', 'sleeve-right'];
        fs.writeFileSync(manifest, JSON.stringify({
            schema: 1, character: 'monkey', canvas: { width: 2048, height: 2048 }, floor: 1920,
            layers: layerIds.map((id, z) => ({ id, file: 'layer.png', z, pivot: [1000, 900] })),
            poses: { idle: [0], correct: [0], wrong: [0], finish: [0] }
        }));
        await sharp(layer).modulate({ brightness: 0.9 }).png().toFile(changed);
        const review = await prepareReviewManifest(manifest, layer, reviewed, dir);
        const reviewedManifest = JSON.parse(fs.readFileSync(reviewed, 'utf8'));
        assert.equal(review.approved, false);
        assert.equal(reviewedManifest.qa.approved, false);
        assert.equal(reviewedManifest.qa.reviewedCompositeSha256, review.compositeSha256);
        Object.assign(reviewedManifest.qa, { approved: true, light200: true, dark200: true, joinReview: true, originalityReview: true });
        fs.writeFileSync(reviewed, JSON.stringify(reviewedManifest));
        await assert.rejects(exportReviewedWebp(reviewed, changed, output, 640, dir), /differs from the visually reviewed composite/);
        assert.equal(fs.existsSync(output), false);
        const result = await exportReviewedWebp(reviewed, layer, output, 640, dir);
        assert.equal(result.format, 'webp');
        assert.equal((await sharp(fs.readFileSync(output)).metadata()).width, 640);
    } finally {
        await removeTempDirectory(dir);
    }
});

test('Avatar background cleanup rejects uneven corners and protects its input', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gradeup-avatar-matte-'));
    try {
        const source = path.join(dir, 'uneven.png');
        const output = path.join(dir, 'output.png');
        const pixels = Buffer.alloc(4 * 4 * 4);
        for (let i = 0; i < 16; i++) pixels.set([i === 0 ? 20 : 240, 240, 240, 255], i * 4);
        await sharp(pixels, { raw: { width: 4, height: 4, channels: 4 } }).png().toFile(source);
        await assert.rejects(removeConnectedBackground(source, output, 8, dir), /consistent color/);
        assert.equal(fs.existsSync(output), false);
        assert.equal((await inspect(source)).alphaMin, 255);
    } finally {
        await removeTempDirectory(dir);
    }
});
