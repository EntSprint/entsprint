'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { readCatalog } = require('./avatar-studio-catalog.cjs');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript', '.webp': 'image/webp' };
const catalog = readCatalog();
const studioFiles = new Set(['index.html', 'studio.css', 'studio.mjs', 'model.mjs']);

function createServer() {
    return http.createServer((req, res) => {
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        const address = req.socket.localPort;
        if (req.headers.host !== '127.0.0.1:' + address || req.method !== 'GET') {
            res.writeHead(403).end();
            return;
        }
        if (req.url === '/catalog.json') {
            res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(catalog));
            return;
        }
        const file = req.url === '/' ? 'index.html' : req.url.slice(1);
        const asset = /^reference\/(idle|correct|encourage|finish|monkey|fox|wolf|leopard|owl)\.webp$/.exec(file);
        let source;
        if (studioFiles.has(file)) source = path.join(root, 'avatar-studio', file);
        if (asset) {
            const dir = Object.hasOwn(catalog.animal, asset[1]) ? 'mascots-hd' : 'mascots-abu';
            source = path.join(root, 'assets', dir, asset[1] + '.webp');
        }
        if (!source) { res.writeHead(404).end(); return; }
        fs.readFile(source, (error, bytes) => {
            if (error) { res.writeHead(404).end(); return; }
            res.writeHead(200, { 'Content-Type': types[path.extname(source)] }).end(bytes);
        });
    });
}

if (require.main === module) {
    const port = Number(process.env.AVATAR_STUDIO_PORT || 4182);
    createServer().listen(port, '127.0.0.1', function () {
        console.log('GradeUp Avatar Studio: http://127.0.0.1:' + this.address().port);
    });
}

module.exports = { createServer };
