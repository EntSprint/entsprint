'use strict';

const fs = require('node:fs');
const path = require('node:path');

function readCatalog() {
    const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
    const source = html.match(/const AVATAR_CATALOG = \{([\s\S]*?)\n        \};/)?.[1] || '';
    const catalog = {};
    for (const group of ['animal', 'outfit', 'pants', 'shoes', 'accessory']) {
        const block = source.match(new RegExp(`\\n {12}${group}: \\{([\\s\\S]*?)\\n {12}\\}`))?.[1] || '';
        catalog[group] = Object.fromEntries([...block.matchAll(/^ {16}(\w+): \{ name: "([^"]+)", price: (\d+)/gm)]
            .map(([, id, name, price]) => [id, { name, price: Number(price) }]));
        if (!Object.keys(catalog[group]).length) throw Error('Studio could not read the GradeUp catalog: ' + group);
    }
    return catalog;
}

module.exports = { readCatalog };
