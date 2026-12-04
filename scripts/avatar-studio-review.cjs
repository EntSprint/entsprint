'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { composeReview, prepareReviewManifest, exportReviewedWebps, safePrivatePath } = require('./avatar-layer-tools.cjs');
const { readCatalog } = require('./avatar-studio-catalog.cjs');

const privateRoot = path.resolve(__dirname, '../.private');
const studioRoot = path.join(privateRoot, 'avatar-studio');
const states = ['idle', 'correct', 'wrong', 'finish'];
const checks = ['light200', 'dark200', 'joinReview', 'originalityReview'];
const groups = ['outfit', 'pants', 'shoes', 'accessory'];
const isId = id => typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id);
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
const reviewDir = (id, root = studioRoot, boundary = privateRoot) => {
    if (!isId(id)) throw Error('Неверный ID комплекта.');
    return safePrivatePath(path.join(root, 'reviews', id), boundary);
};

function createReviewService({ root = studioRoot, boundary = privateRoot } = {}) {
    const catalog = readCatalog();
    const processing = new Set();
    let preparing = false;
    const safeFile = (dir, file) => safePrivatePath(path.join(dir, file), boundary);

    async function prepare(input) {
        if (preparing) throw Error('Подождите завершения текущей сборки.');
        preparing = true;
        try {
            const { character, wardrobe, frames, images } = input;
            const model = await import('../avatar-studio/model.mjs');
            if (!Object.hasOwn(model.CHARACTERS, character) || !wardrobe || !frames || !images ||
                !groups.every(group => Object.hasOwn(catalog[group], wardrobe[group]))) {
                throw Error('Укажите персонажа, каталог и четыре состояния.');
            }
            const items = Object.fromEntries(groups.map(group => [group, wardrobe[group]]));
            const expected = model.requiredLayerIds(character, items);
            const used = new Set();
            const poses = {};
            for (const pose of states) {
                const layers = frames[pose];
                if (!Array.isArray(layers) || layers.length !== expected.length ||
                    new Set(layers.map(layer => layer.id)).size !== expected.length ||
                    expected.some(id => !layers.some(layer => layer.id === id))) throw Error('Неполный комплект: ' + pose);
                for (const layer of layers) {
                    model.assertLayer(layer, catalog);
                    if (layer.character !== character || !layer.visible || (layer.pose !== pose && layer.pose !== 'all') ||
                        (groups.includes(layer.group) && items[layer.group] !== layer.item) ||
                        (layer.parent && !layers.some(parent => parent.id === layer.parent)) ||
                        typeof layer.file !== 'string' || !/^\d{1,3}$/.test(layer.file)) {
                        throw Error('Некорректный слой комплекта: ' + pose);
                    }
                    used.add(layer.file);
                }
                model.layerMatrices(layers);
                poses[pose] = layers.map(layer => layer.id);
            }
            const bytes = new Map();
            for (const key of used) {
                if (typeof images[key] !== 'string' || images[key].length > 25 * 1024 * 1024 || !/^[a-z0-9+/]+={0,2}$/i.test(images[key])) {
                    throw Error('Отсутствует или превышает лимит PNG слоя.');
                }
                const image = Buffer.from(images[key], 'base64');
                if (image.length < 33 || !image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
                    image.readUInt32BE(16) !== model.SIZE || image.readUInt32BE(20) !== model.SIZE ||
                    image[24] !== 8 || image[25] !== 6) throw Error('Слой требует 2048 × 2048 PNG RGBA.');
                bytes.set(key, image);
            }
            const id = randomUUID();
            const dir = reviewDir(id, root, boundary);
            fs.mkdirSync(safeFile(dir, 'layers'), { recursive: true });
            for (const [key, image] of bytes) fs.writeFileSync(safeFile(dir, `layers/${key}.png`), image, { flag: 'wx' });
            for (const state of states) {
                const manifest = safeFile(dir, `draft-${state}.json`);
                const layers = frames[state].map(({ id, group, item, parent, pivot, anchor, x, y, rotation, scale, z, pose, file }) =>
                    ({ id, group, item, parent, pivot, anchor, x, y, rotation, scale, z, pose, file: `layers/${file}.png` }));
                write(manifest, { schema: 1, studio: 1, character, canvas: { width: model.SIZE, height: model.SIZE }, floor: model.FLOOR,
                    wardrobe: items, state, poses, layers });
                const previews = safeFile(dir, state);
                await composeReview(manifest, previews, boundary);
                await prepareReviewManifest(manifest, path.join(previews, 'composite-transparent.png'), safeFile(dir, `review-${state}.json`), boundary);
            }
            write(safeFile(dir, 'review-ready.json'), { character, wardrobe: items });
            return { id };
        } finally { preparing = false; }
    }

    async function exportPack({ id, checks: approval }) {
        const dir = reviewDir(id, root, boundary);
        if (!checks.every(check => approval?.[check] === true) || !fs.existsSync(safeFile(dir, 'review-ready.json'))) {
            throw Error('Соберите комплект и подтвердите все пункты проверки.');
        }
        if (processing.has(id)) throw Error('Экспорт уже выполняется.');
        const index = safeFile(dir, 'manifest.json');
        const result = { path: path.relative(path.dirname(privateRoot), dir).replaceAll('\\', '/'), id };
        if (fs.existsSync(index)) return result;
        processing.add(id);
        try {
            const { character, wardrobe } = read(safeFile(dir, 'review-ready.json'));
            const runtime = {};
            // Each retry gets a new output folder. The pack becomes visible only after the final atomic index is written.
            const output = 'runtime-' + randomUUID();
            fs.mkdirSync(safeFile(dir, output));
            for (const state of states) {
                const manifest = read(safeFile(dir, `review-${state}.json`));
                manifest.qa = { ...manifest.qa, approved: true, ...Object.fromEntries(checks.map(check => [check, true])) };
                const signed = safeFile(dir, `approved-${output}-${state}.json`);
                write(signed, manifest);
                const composite = safeFile(dir, `${state}/composite-transparent.png`);
                const files = [640, 960].map(width => ({ file: safeFile(dir, `${output}/${state}-${width}.webp`), width }));
                await exportReviewedWebps(signed, composite, files, boundary);
                const images = Object.fromEntries(files.map(({ file, width }) => [width, {
                    file: output + '/' + path.basename(file), sha256: hash(file)
                }]));
                runtime[state] = { review: path.basename(signed), images };
            }
            const key = [character, ...groups.map(group => wardrobe[group])].join(':');
            const temporary = safeFile(dir, output + '.json');
            write(temporary, { format: 'gradeup-avatar-pack', version: 1, id, key, character, wardrobe, states: runtime });
            try { fs.linkSync(temporary, index); }
            catch (error) { if (error.code !== 'EEXIST') throw error; }
            finally { fs.unlinkSync(temporary); }
            return result;
        } finally { processing.delete(id); }
    }

    function preview(id, state, background) {
        const dir = reviewDir(id, root, boundary);
        if (state === 'manifest') return safeFile(dir, 'manifest.json');
        if (!states.includes(state) || !['light', 'navy'].includes(background) || !fs.existsSync(safeFile(dir, 'review-ready.json'))) return null;
        return safeFile(dir, `${state}/composite-${background}.png`);
    }
    return { prepare, exportPack, preview };
}

function readRuntimePack(id) {
    const directory = reviewDir(id);
    const manifest = read(safePrivatePath(path.join(directory, 'manifest.json')));
    const catalog = readCatalog();
    if (manifest.format !== 'gradeup-avatar-pack' || manifest.id !== id || !Object.hasOwn(catalog.animal, manifest.character) ||
        !groups.every(group => Object.hasOwn(catalog[group], manifest.wardrobe?.[group])) ||
        manifest.key !== [manifest.character, ...groups.map(group => manifest.wardrobe[group])].join(':')) {
        throw Error('Invalid Studio runtime manifest');
    }
    const files = {};
    for (const state of states) {
        const image = manifest.states[state].images[640];
        const match = /^runtime-([a-f0-9-]{36})\/(idle|correct|wrong|finish)-640\.webp$/.exec(image.file);
        if (!match || !isId(match[1]) || match[2] !== state) throw Error('Invalid Studio runtime image');
        const file = safePrivatePath(path.join(directory, image.file));
        const bytes = fs.readFileSync(file);
        if (createHash('sha256').update(bytes).digest('hex') !== image.sha256) throw Error('Studio runtime image hash differs');
        files[state] = bytes;
    }
    return { key: manifest.key, id, files };
}

function adaptRuntimeHtml(html, packs) {
    if (!packs.length) return html;
    const registry = Object.fromEntries(packs.map(pack => [pack.key, pack.id]));
    const guard = 'if (key !== "monkey:hoodie_blue:jeans_blue:sneakers_white:none" || stage.classList.contains("mascot-thumbnail-stage")) return;';
    const src = 'image.src = `./assets/mascots-abu/${pose}.webp`;';
    const result = 'const pose = action === "result-win" || action === "result-nod"';
    const original = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]).find(script => script.includes(guard));
    if (!original || ![src, result].every(text => original.includes(text))) throw Error('The local demo renderer hook is out of date');
    const updated = original.replace(guard, `const studio = ${JSON.stringify(registry)}[key];
            if ((!studio && key !== "monkey:hoodie_blue:jeans_blue:sneakers_white:none") || stage.classList.contains("mascot-thumbnail-stage")) return;`)
        .replace('poses.className = "mascot-abu-poses";', 'poses.className = "mascot-abu-poses";\n            if (studio) poses.dataset.studio = studio;')
        .replace(src, 'image.src = studio ? `/studio-avatar/${studio}/${pose === "encourage" ? "wrong" : pose}.webp` : `./assets/mascots-abu/${pose}.webp`;')
        .replace(result, result + ' || (poses.dataset.studio && action === "result-encourage")');
    const integrity = script => 'sha256-' + createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64');
    if (!html.includes(integrity(original))) throw Error('The local demo renderer CSP is out of date');
    return html.replace(original, () => updated).replace(integrity(original), integrity(updated));
}

module.exports = { createReviewService, readRuntimePack, adaptRuntimeHtml };
