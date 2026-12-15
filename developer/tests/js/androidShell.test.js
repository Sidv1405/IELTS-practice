#!/usr/bin/env node
// The Capacitor shell in mobile/ must package the web app as it is: same files,
// licence notice included, no learning code of its own.
import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const mobileDir = path.join(repoRoot, 'mobile');

function readJson(file) { return JSON.parse(fs.readFileSync(path.join(mobileDir, file), 'utf8')); }

test('Capacitor config points at the staged web folder', () => {
    const config = readJson('capacitor.config.json');
    assert.match(config.appId, /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/);
    assert.strictEqual(config.webDir, 'www');
    assert.ok(config.appName && config.appName.length <= 30);
});

// Capacitor itself and the MIT-licensed plugins the web app reaches through
// Capacitor.Plugins. Anything else needs a licence check first.
const ALLOWED_COMMUNITY_PLUGINS = ['@capacitor-community/text-to-speech'];

test('the shell depends only on Capacitor and keeps the GPL licence', () => {
    const pkg = readJson('package.json');
    assert.strictEqual(pkg.license, 'GPL-3.0-only');
    const deps = Object.keys(Object.assign({}, pkg.dependencies, pkg.devDependencies));
    assert.ok(deps.length > 0);
    assert.deepStrictEqual(deps.filter((name) => !name.startsWith('@capacitor/') && !ALLOWED_COMMUNITY_PLUGINS.includes(name)), []);
    const shellFiles = fs.readdirSync(mobileDir).filter((name) => name.endsWith('.js') || name.endsWith('.mjs'));
    assert.deepStrictEqual(shellFiles, ['stage-web.mjs'], 'no app logic lives in mobile/');
});

test('staging copies everything index.html loads, plus the licence, and nothing from developer/', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ielts-stage-'));
    try {
        execFileSync(process.execPath, [path.join(mobileDir, 'stage-web.mjs'), '--out', out], { stdio: 'pipe' });
        assert.ok(fs.existsSync(path.join(out, 'LICENSE')));
        assert.ok(fs.existsSync(path.join(out, 'index.html')));
        for (const dir of ['developer', 'docs', 'scripts', 'mobile', '.git']) {
            assert.ok(!fs.existsSync(path.join(out, dir)), `${dir} must not be packaged`);
        }
        const html = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
        const refs = new Set();
        for (const match of html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g)) {
            const ref = match[1].split(/[?#]/)[0];
            if (!/^(https?:|data:|mailto:|#|\/\/)/.test(ref) && ref) refs.add(ref);
        }
        assert.ok(refs.size > 3);
        const missing = [...refs].filter((ref) => !fs.existsSync(path.join(out, ref)));
        assert.deepStrictEqual(missing, [], 'every file index.html loads is inside the app');
    } finally {
        fs.rmSync(out, { recursive: true, force: true });
    }
});

test('staging refuses to write outside mobile/www or the temp folder', () => {
    assert.throws(() => execFileSync(process.execPath, [path.join(mobileDir, 'stage-web.mjs'), '--out', repoRoot], { stdio: 'pipe' }));
});
