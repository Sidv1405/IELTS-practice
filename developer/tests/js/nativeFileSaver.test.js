#!/usr/bin/env node

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const saverSource = fs.readFileSync(path.join(repoRoot, 'js/runtime/nativeFileSaver.js'), 'utf8');

function loadSaver({ native = true, plugins = 'both', shareError = null } = {}) {
    const writes = [];
    const shares = [];
    const messages = [];
    const timers = [];
    const nativeClicks = [];
    let objectUrlCount = 0;
    const urlStore = new Map();

    class FakeAnchor {
        constructor() { this.attributes = {}; this.href = ''; }
        setAttribute(name, value) { this.attributes[name] = String(value); if (name === 'href') this.href = String(value); }
        getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; }
        hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
        set download(value) { this.attributes.download = String(value); }
        get download() { return this.attributes.download || ''; }
    }
    FakeAnchor.prototype.click = function nativeClick() { nativeClicks.push(this.href); };

    const fakeUrl = {
        createObjectURL(blob) { const url = 'blob:https://localhost/' + (++objectUrlCount); urlStore.set(url, blob); return url; },
        revokeObjectURL(url) { urlStore.delete(url); }
    };

    const context = {
        console: { warn() { }, error() { }, log() { } },
        Blob,
        Uint8Array,
        String,
        btoa,
        URL: fakeUrl,
        HTMLAnchorElement: FakeAnchor,
        document: { addEventListener() { } },
        setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
        showMessage(message, type) { messages.push({ message, type }); },
        async fetch(href) {
            if (href.startsWith('data:')) {
                const payload = href.slice(href.indexOf(',') + 1);
                return { async blob() { return new Blob([decodeURIComponent(payload)]); } };
            }
            if (!urlStore.has(href)) throw new Error('revoked');
            return { async blob() { return urlStore.get(href); } };
        }
    };
    if (native) {
        const pluginSet = {};
        if (plugins === 'both') {
            pluginSet.Filesystem = {
                async writeFile(options) { writes.push(options); return { uri: 'file:///data/cache/' + options.path }; }
            };
            pluginSet.Share = {
                async share(options) { shares.push(options); if (shareError) throw shareError; return {}; }
            };
        }
        context.Capacitor = { isNativePlatform: () => true, Plugins: pluginSet };
    }
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(saverSource, context, { filename: 'nativeFileSaver.js' });

    function makeLink(blob, name) {
        const anchor = new FakeAnchor();
        anchor.href = context.URL.createObjectURL(blob);
        anchor.download = name;
        return anchor;
    }
    const settle = () => new Promise((resolve) => setImmediate(resolve));
    return { context, writes, shares, messages, timers, nativeClicks, makeLink, FakeAnchor, settle };
}

test('does nothing in a normal browser', () => {
    const { context, makeLink, nativeClicks } = loadSaver({ native: false });
    assert.strictEqual(context.NativeFileSaver.isActive(), false);
    makeLink(new Blob(['x']), 'a.json').click();
    assert.strictEqual(nativeClicks.length, 1);
});

test('saves a blob download to the cache folder and opens the share sheet', async () => {
    const { context, makeLink, writes, shares, nativeClicks, settle } = loadSaver();
    const link = makeLink(new Blob(['{"ok":true}'], { type: 'application/json' }), 'backup 2026.json');
    link.click();
    // Callers revoke straight after click(); the saver must still have the file.
    context.URL.revokeObjectURL(link.href);
    await settle();
    await settle();
    assert.strictEqual(nativeClicks.length, 0);
    assert.strictEqual(writes.length, 1);
    assert.strictEqual(writes[0].path, 'exports/backup 2026.json');
    assert.strictEqual(writes[0].directory, 'CACHE');
    assert.strictEqual(writes[0].recursive, true);
    assert.strictEqual(Buffer.from(writes[0].data, 'base64').toString('utf8'), '{"ok":true}');
    assert.deepStrictEqual(Array.from(shares[0].files), ['file:///data/cache/exports/backup 2026.json']);
    assert.strictEqual(shares[0].title, 'backup 2026.json');
});

test('reads data: links too', async () => {
    const { writes, FakeAnchor, settle } = loadSaver();
    const anchor = new FakeAnchor();
    anchor.href = 'data:text/plain,hello%20world';
    anchor.download = 'note.txt';
    anchor.click();
    await settle();
    await settle();
    assert.strictEqual(Buffer.from(writes[0].data, 'base64').toString('utf8'), 'hello world');
});

test('keeps file names inside the export folder', async () => {
    const { context, writes } = loadSaver();
    await context.NativeFileSaver.save(new Blob(['x']), '../../secret/a:b.txt');
    assert.strictEqual(writes[0].path, 'exports/.._.._secret_a_b.txt');
    await context.NativeFileSaver.save(new Blob(['x']), '..');
    assert.strictEqual(writes[1].path, 'exports/download');
});

test('ordinary links and links without download keep the normal click', () => {
    const { FakeAnchor, nativeClicks } = loadSaver();
    const page = new FakeAnchor();
    page.href = 'https://localhost/index.html';
    page.download = 'x';
    page.click();
    const blobWithoutDownload = new FakeAnchor();
    blobWithoutDownload.href = 'blob:https://localhost/9';
    blobWithoutDownload.click();
    assert.strictEqual(nativeClicks.length, 2);
});

test('a cancelled share is not an error', async () => {
    const { context, messages } = loadSaver({ shareError: new Error('Share canceled') });
    const saved = await context.NativeFileSaver.save(new Blob(['x']), 'a.txt');
    assert.strictEqual(saved, true);
    assert.strictEqual(messages.length, 0);
});

test('missing plugins or a failed write tell the learner', async () => {
    const missing = loadSaver({ plugins: 'none' });
    assert.strictEqual(await missing.context.NativeFileSaver.save(new Blob(['x']), 'a.txt'), false);
    assert.strictEqual(missing.messages[0].type, 'error');

    const failing = loadSaver({ shareError: new Error('No app can handle this') });
    assert.strictEqual(await failing.context.NativeFileSaver.save(new Blob(['x']), 'a.txt'), false);
    assert.match(failing.messages[0].message, /a\.txt/);
});

test('revoked blobs are released after a short delay', () => {
    const { context, makeLink, timers } = loadSaver();
    const link = makeLink(new Blob(['x']), 'a.txt');
    context.URL.revokeObjectURL(link.href);
    assert.strictEqual(timers.length, 1);
    assert.strictEqual(timers[0].ms, 60000);
});
