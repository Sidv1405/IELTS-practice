#!/usr/bin/env node

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const supportSource = fs.readFileSync(path.join(repoRoot, 'js/core/offlineSupport.js'), 'utf8');
const workerSource = fs.readFileSync(path.join(repoRoot, 'sw.js'), 'utf8');

function loadSupport(location, extra = {}) {
    const registered = [];
    const context = Object.assign({ console, Promise, location }, extra);
    context.window = context;
    context.globalThis = context;
    context.document = { readyState: 'complete' };
    context.navigator = {
        serviceWorker: { async register(url, options) { registered.push({ url, options }); return {}; } }
    };
    vm.createContext(context);
    vm.runInContext(supportSource, context, { filename: 'offlineSupport.js' });
    return { context, registered };
}

test('registers the worker on https and on localhost', async () => {
    for (const location of [
        { protocol: 'https:', hostname: 'example.org' },
        { protocol: 'http:', hostname: 'localhost' },
        { protocol: 'http:', hostname: '127.0.0.1' }
    ]) {
        const { registered } = loadSupport(location);
        await Promise.resolve();
        assert.strictEqual(registered.length, 1, location.hostname);
        assert.strictEqual(registered[0].url, 'sw.js');
    }
});

test('never registers from disk, plain http or a Capacitor shell', async () => {
    for (const [location, extra] of [
        [{ protocol: 'file:', hostname: '' }, {}],
        [{ protocol: 'http:', hostname: '192.168.1.5' }, {}],
        [{ protocol: 'https:', hostname: 'localhost' }, { Capacitor: {} }]
    ]) {
        const { context, registered } = loadSupport(location, extra);
        await Promise.resolve();
        assert.strictEqual(registered.length, 0, location.protocol + location.hostname);
        assert.strictEqual(context.OfflineSupport.eligible(), false);
    }
});

// Minimal service worker host: Cache Storage, fetch and the event listeners.
function loadWorker({ online = true, files = {} } = {}) {
    const stores = new Map();
    const listeners = {};
    const network = { online, calls: [] };
    class FakeResponse {
        constructor(body, ok = true) { this.body = body; this.ok = ok; this.type = 'basic'; }
        clone() { return new FakeResponse(this.body, this.ok); }
    }
    class FakeRequest {
        constructor(url, init = {}) {
            this.url = new URL(url, 'https://app.test/').href;
            this.method = init.method || 'GET';
            this.mode = init.mode || 'cors';
            this.destination = init.destination || '';
            this.headers = new Map(Object.entries(init.headers || {}));
        }
    }
    function keyOf(request) { return typeof request === 'string' ? new URL(request, 'https://app.test/').href : request.url; }
    function store(name) {
        if (!stores.has(name)) stores.set(name, new Map());
        const map = stores.get(name);
        return {
            async add(request) { const response = await self.fetch(request); map.set(keyOf(request), response); },
            async put(request, response) { map.set(keyOf(request), response); },
            async match(request, options = {}) {
                const key = keyOf(request);
                if (map.has(key)) return map.get(key);
                if (options.ignoreSearch) {
                    const bare = key.split('?')[0];
                    for (const [stored, value] of map) if (stored.split('?')[0] === bare) return value;
                }
                return undefined;
            }
        };
    }
    const self = {
        location: new URL('https://app.test/sw.js'),
        addEventListener(type, handler) { listeners[type] = handler; },
        skipWaiting() { return Promise.resolve(); },
        clients: { claim() { return Promise.resolve(); } },
        async fetch(request, init) {
            const url = keyOf(request);
            network.calls.push(url);
            network.options = network.options || [];
            network.options.push(init || null);
            if (!network.online) throw new TypeError('offline');
            const pathname = new URL(url).pathname;
            return new FakeResponse(files[pathname] ?? `body of ${pathname}`);
        }
    };
    const caches = {
        async open(name) { return store(name); },
        async keys() { return Array.from(stores.keys()); },
        async delete(name) { return stores.delete(name); }
    };
    const context = { self, caches, fetch: self.fetch, URL, Request: FakeRequest, Promise, console };
    vm.createContext(context);
    vm.runInContext(workerSource, context, { filename: 'sw.js' });
    async function dispatch(type, request) {
        let pending = null;
        const event = {
            request,
            waitUntil(promise) { pending = promise; },
            respondWith(promise) { pending = promise; }
        };
        listeners[type](event);
        return pending;
    }
    return { dispatch, stores, network, Request: FakeRequest, caches };
}

test('install caches the app shell and activate drops old caches', async () => {
    const worker = loadWorker();
    await (await worker.caches.open('ielts-atlas-offline-v0'));
    await worker.dispatch('install');
    const shell = worker.stores.get('ielts-atlas-offline-v1');
    assert.ok(shell.has('https://app.test/index.html'));
    assert.ok(shell.has('https://app.test/js/bundles/ui-shell.bundle.js'));
    await worker.dispatch('activate');
    assert.deepStrictEqual(Array.from(worker.stores.keys()), ['ielts-atlas-offline-v1']);
});

test('online requests go to the network first and refresh the cache', async () => {
    const worker = loadWorker({ files: { '/assets/lessons/a.js': 'new' } });
    const cache = await worker.caches.open('ielts-atlas-offline-v1');
    await cache.put('https://app.test/assets/lessons/a.js', { body: 'old', ok: true, type: 'basic', clone() { return this; } });
    const response = await worker.dispatch('fetch', new worker.Request('assets/lessons/a.js'));
    assert.strictEqual(response.body, 'new');
    assert.strictEqual((await cache.match('https://app.test/assets/lessons/a.js')).body, 'new');
});

test('offline requests fall back to the cached copy', async () => {
    const worker = loadWorker();
    await worker.dispatch('fetch', new worker.Request('assets/lessons/b.js'));
    worker.network.online = false;
    const response = await worker.dispatch('fetch', new worker.Request('assets/lessons/b.js'));
    assert.strictEqual(response.body, 'body of /assets/lessons/b.js');
    const page = await worker.dispatch('fetch', new worker.Request('index.html?view=vocab', { mode: 'navigate' }))
        .catch(() => null);
    assert.strictEqual(page, null, 'nothing cached yet for index.html');
    worker.network.online = true;
    await worker.dispatch('fetch', new worker.Request('index.html', { mode: 'navigate' }));
    worker.network.online = false;
    const cachedPage = await worker.dispatch('fetch', new worker.Request('index.html?view=vocab', { mode: 'navigate' }));
    assert.strictEqual(cachedPage.body, 'body of /index.html');
});

test('leaves posts, other sites, audio and range requests alone', async () => {
    const worker = loadWorker();
    for (const request of [
        new worker.Request('api/x', { method: 'POST' }),
        new worker.Request('https://cdn.example.com/x.js'),
        new worker.Request('audio/a.mp3', { destination: 'audio' }),
        new worker.Request('assets/big.bin', { headers: { range: 'bytes=0-10' } })
    ]) {
        assert.strictEqual(await worker.dispatch('fetch', request), null, request.url);
    }
});

test('every network request asks the server, so an update is never hidden by the browser cache', async () => {
    const worker = loadWorker();
    await worker.dispatch('fetch', new worker.Request('js/bundles/ui-shell.bundle.js'));
    await worker.dispatch('fetch', new worker.Request('index.html', { mode: 'navigate' }));
    assert.deepStrictEqual(worker.network.options.map((init) => init && init.cache), ['no-cache', 'no-cache']);
    assert.strictEqual(worker.network.calls[1], 'https://app.test/index.html');
});
