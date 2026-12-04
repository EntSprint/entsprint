'use strict';

const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const SIZE = 2048;
const PRIVATE_ROOT = path.resolve(__dirname, '../.private');
const sha256 = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');

function isWithin(parent, target) {
    const relative = path.relative(parent, target);
    return relative !== '' && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative);
}

function safeInput(file) {
    const resolved = path.resolve(file);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile() || fs.lstatSync(resolved).isSymbolicLink()) {
        throw Error('Input must be an existing regular file');
    }
    return resolved;
}

function safePrivatePath(file, privateRoot = PRIVATE_ROOT) {
    const root = path.resolve(privateRoot);
    const resolved = path.resolve(file);
    if (!isWithin(root, resolved)) throw Error('Generated files must stay inside the private output directory');
    let current = root;
    if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw Error('Private output directory cannot be a symbolic link');
    for (const part of path.relative(root, resolved).split(path.sep).filter(Boolean)) {
        current = path.join(current, part);
        if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw Error('Output path cannot contain symbolic links');
    }
    return resolved;
}

function safeOutput(file, privateRoot = PRIVATE_ROOT) {
    const resolved = safePrivatePath(file, privateRoot);
    if (fs.existsSync(resolved)) throw Error('Refusing to overwrite an existing file');
    return resolved;
}

async function inspect(file) {
    const input = safeInput(file);
    const image = sharp(input);
    const metadata = await image.metadata();
    if (metadata.format !== 'png') throw Error('Input must be a PNG image');
    const stats = await image.stats();
    const alpha = stats.channels[3];
    return {
        file: input,
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        hasAlpha: metadata.hasAlpha === true,
        alphaMin: alpha?.min ?? null,
        alphaMax: alpha?.max ?? null,
        bytes: fs.statSync(input).size
    };
}

async function readLayers(manifestFile) {
    const manifestPath = safeInput(manifestFile);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.schema !== 1 || manifest.canvas?.width !== SIZE || manifest.canvas?.height !== SIZE ||
        manifest.floor !== 1920 || !Array.isArray(manifest.layers) || manifest.layers.length === 0) {
        throw Error('Manifest must define a registered 2048px master and floor at y=1920');
    }
    const dir = path.dirname(manifestPath);
    const layers = [];
    for (const layer of manifest.layers) {
        if (typeof layer.file !== 'string' || !Number.isInteger(layer.z) ||
            !Array.isArray(layer.pivot) || layer.pivot.length !== 2 ||
            layer.pivot.some(value => !Number.isFinite(value) || value < 0 || value > SIZE)) {
            throw Error('Every layer needs a file, integer z-order and in-canvas pivot');
        }
        const file = path.resolve(dir, layer.file);
        if (!isWithin(dir, file)) throw Error('Layer paths must stay inside the manifest directory');
        const detail = await inspect(file);
        if (detail.width !== SIZE || detail.height !== SIZE || !detail.hasAlpha ||
            detail.alphaMin !== 0 || detail.alphaMax !== 255) {
            throw Error('Every layer must be a 2048x2048 PNG with a full alpha range');
        }
        layers.push({ file, z: layer.z });
    }
    return layers.sort((left, right) => left.z - right.z);
}

async function composeReview(manifestFile, outputDir, privateRoot = PRIVATE_ROOT) {
    const layers = await readLayers(manifestFile);
    const dir = safePrivatePath(outputDir, privateRoot);
    fs.mkdirSync(dir, { recursive: true });
    const outputs = [];
    for (const [name, color] of [['light', '#F8FAFC'], ['navy', '#0B0F19']]) {
        const output = safeOutput(path.join(dir, `composite-${name}.png`), privateRoot);
        const background = await sharp({
            create: { width: SIZE, height: SIZE, channels: 4, background: color }
        }).png().toBuffer();
        await sharp(background)
            .composite(layers.map(layer => ({ input: layer.file, left: 0, top: 0 })))
            .png().toFile(output);
        outputs.push(output);
    }
    const transparent = safeOutput(path.join(dir, 'composite-transparent.png'), privateRoot);
    const background = await sharp({
        create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
    }).png().toBuffer();
    await sharp(background)
        .composite(layers.map(layer => ({ input: layer.file, left: 0, top: 0 })))
        .png().toFile(transparent);
    outputs.push(transparent);
    return { width: SIZE, height: SIZE, layers: layers.length, outputs };
}

async function prepareReviewManifest(manifestFile, compositeFile, outputFile, privateRoot = PRIVATE_ROOT) {
    const manifestPath = safeInput(manifestFile);
    const output = safeOutput(outputFile, privateRoot);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    await readLayers(manifestPath);
    const composite = await inspect(compositeFile);
    if (composite.width !== SIZE || composite.height !== SIZE || !composite.hasAlpha ||
        composite.alphaMin !== 0 || composite.alphaMax !== 255) {
        throw Error('Review candidate must be a transparent 2048x2048 RGBA PNG');
    }
    const dir = path.dirname(manifestPath);
    const hashes = [];
    for (const layer of manifest.layers) {
        const file = path.resolve(dir, layer.file);
        hashes.push({ id: layer.id, sha256: sha256(fs.readFileSync(file)) });
    }
    const compositeSha256 = sha256(fs.readFileSync(composite.file));
    const { qa, ...description } = manifest;
    const reviewedDigest = sha256(JSON.stringify({ description, hashes, compositeSha256 }));
    manifest.qa = {
        approved: false,
        light200: false,
        dark200: false,
        joinReview: false,
        originalityReview: false,
        reviewedCompositeSha256: compositeSha256,
        reviewedDigest
    };
    fs.writeFileSync(output, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    return { compositeSha256, reviewedDigest, approved: false, output };
}

async function removeConnectedBackground(sourceFile, outputFile, tolerance = 24, privateRoot = PRIVATE_ROOT) {
    if (!Number.isInteger(tolerance) || tolerance < 1 || tolerance > 80) throw Error('Tolerance must be an integer from 1 to 80');
    const source = safeInput(sourceFile);
    const output = safeOutput(outputFile, privateRoot);
    if (path.extname(output).toLowerCase() !== '.png') throw Error('Background cleanup output must be PNG');
    const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    const cornerIndexes = [0, width - 1, (height - 1) * width, height * width - 1];
    const corners = cornerIndexes.map(index => {
        const offset = index * channels;
        if (data[offset + 3] < 250) throw Error('Transparent corner found; background cleanup is not needed');
        return [data[offset], data[offset + 1], data[offset + 2]];
    });
    const background = [0, 1, 2].map(channel =>
        [...corners.map(color => color[channel])].sort((a, b) => a - b)[1]
    );
    const distance = index => {
        const offset = index * channels;
        return Math.max(
            Math.abs(data[offset] - background[0]),
            Math.abs(data[offset + 1] - background[1]),
            Math.abs(data[offset + 2] - background[2])
        );
    };
    if (corners.some((_, index) => {
        const color = corners[index];
        return Math.max(...color.map((value, channel) => Math.abs(value - background[channel]))) > tolerance;
    })) throw Error('Background corners do not share a consistent color; use manual cleanup');

    const pixels = width * height;
    const visited = new Uint8Array(pixels);
    const queue = new Uint32Array(pixels);
    let head = 0, tail = 0, changed = 0;
    const enqueue = index => {
        if (visited[index]) return;
        visited[index] = 1;
        const delta = distance(index);
        if (delta > tolerance * 2) return;
        queue[tail++] = index;
        const offset = index * channels + 3;
        const factor = Math.max(0, Math.min(1, (delta - tolerance) / tolerance));
        data[offset] = Math.round(data[offset] * factor);
        changed++;
    };
    for (let x = 0; x < width; x++) {
        enqueue(x);
        enqueue((height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
        enqueue(y * width);
        enqueue(y * width + width - 1);
    }
    while (head < tail) {
        const index = queue[head++];
        const x = index % width, y = Math.floor(index / width);
        if (x > 0) enqueue(index - 1);
        if (x + 1 < width) enqueue(index + 1);
        if (y > 0) enqueue(index - width);
        if (y + 1 < height) enqueue(index + width);
    }
    await sharp(data, { raw: info }).png().toFile(output);
    return { width, height, tolerance, changedPixels: changed, output };
}

async function exportReviewedWebp(manifestFile, sourceFile, outputFile, width = 640, privateRoot = PRIVATE_ROOT) {
    const [result] = await exportReviewedWebps(manifestFile, sourceFile, [{ file: outputFile, width }], privateRoot);
    return result;
}

async function exportReviewedWebps(manifestFile, sourceFile, outputs, privateRoot = PRIVATE_ROOT) {
    if (!outputs.length || outputs.some(({ width }) => ![640, 960].includes(width))) throw Error('Runtime exports are limited to 640px or 960px');
    const { validate } = require('./check-character-layers.cjs');
    await validate(manifestFile);
    const manifest = JSON.parse(fs.readFileSync(safeInput(manifestFile), 'utf8'));
    const source = fs.readFileSync(safeInput(sourceFile));
    const image = sharp(source);
    const metadata = await image.metadata();
    const alpha = (await image.stats()).channels[3];
    if (metadata.format !== 'png' || metadata.width !== SIZE || metadata.height !== SIZE || !metadata.hasAlpha ||
        alpha?.min !== 0 || alpha?.max !== 255) {
        throw Error('Export source must be an approved 2048x2048 RGBA PNG');
    }
    if (manifest.qa.reviewedCompositeSha256 !== sha256(source)) {
        throw Error('Export source differs from the visually reviewed composite');
    }
    const results = [];
    for (const { file, width } of outputs) {
        const output = safeOutput(file, privateRoot);
        if (path.extname(output).toLowerCase() !== '.webp') throw Error('Runtime export must use the WebP format');
        const bytes = await sharp(source).resize(width, width, { fit: 'fill' })
            .webp({ quality: 86, alphaQuality: 100, effort: 6 }).toBuffer();
        fs.writeFileSync(output, bytes, { flag: 'wx' });
        results.push({ width, height: width, format: 'webp', bytes: bytes.length, output });
    }
    return results;
}

async function main(args) {
    const [command, ...values] = args;
    if (command === 'inspect' && values.length === 1) return inspect(values[0]);
    if (command === 'compose' && values.length === 2) return composeReview(values[0], values[1]);
    if (command === 'review-manifest' && values.length === 3) return prepareReviewManifest(values[0], values[1], values[2]);
    if (command === 'remove-background' && values.length >= 2 && values.length <= 3) {
        return removeConnectedBackground(values[0], values[1], values[2] === undefined ? 24 : Number(values[2]));
    }
    if (command === 'export-webp' && values.length >= 3 && values.length <= 4) {
        return exportReviewedWebp(values[0], values[1], values[2], values[3] === undefined ? 640 : Number(values[3]));
    }
    throw Error('Usage: avatar-layer-tools.cjs inspect <png> | compose <manifest> <private-output-dir> | review-manifest <manifest> <transparent-composite.png> <private-reviewed-manifest.json> | remove-background <png> <private-output.png> [tolerance] | export-webp <reviewed-manifest> <approved-composite.png> <private-output.webp> [640|960]');
}

if (require.main === module) {
    main(process.argv.slice(2))
        .then(result => console.log(JSON.stringify(result, null, 2)))
        .catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { inspect, composeReview, prepareReviewManifest, removeConnectedBackground, exportReviewedWebp, exportReviewedWebps, safePrivatePath };
