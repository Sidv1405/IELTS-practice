#!/usr/bin/env node

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const source = fs.readFileSync(path.join(repoRoot, 'js/core/storagePersistence.js'), 'utf8');

function load({ storage, prefs, ready } = {}) {
    const context = { console, Date, Number, Promise };
    context.window = context;
    context.globalThis = context;
    if (storage !== undefined) context.navigator = { storage };
    if (prefs || ready) context.AppData = { ready: ready || Promise.resolve(), preferences: prefs };
    vm.createContext(context);
    vm.runInContext(source, context, { filename: 'storagePersistence.js' });
    return context;
}

function fakeStorage({ persisted = false, grant = true } = {}) {
    const calls = { persist: 0 };
    let state = persisted;
    return {
        calls,
        async persisted() { return state; },
        async persist() { calls.persist += 1; state = grant; return grant; },
        async estimate() { return { usage: 2048, quota: 1024 * 1024 }; }
    };
}

function fakePrefs(initial = {}) {
    const box = { value: initial, writes: 0 };
    return {
        box,
        async getStoragePersistence() { return box.value; },
        async setStoragePersistence(value) { box.writes += 1; box.value = value; }
    };
}

test('does nothing when the browser has no storage API', async () => {
    const context = load();
    assert.strictEqual(context.StoragePersistence.supported(), false);
    const result = await context.StoragePersistence.ensure();
    assert.strictEqual(result.supported, false);
    assert.strictEqual(context.StoragePersistence.start(), null);
});

test('asks once and records the answer in preferences', async () => {
    const storage = fakeStorage({ grant: false });
    const prefs = fakePrefs();
    const context = load({ storage, prefs, ready: new Promise(() => {}) });
    const first = await context.StoragePersistence.ensure();
    assert.strictEqual(first.asked, true);
    assert.strictEqual(first.persisted, false);
    assert.ok(prefs.box.value.askedAt);
    assert.strictEqual(prefs.box.value.persisted, false);
    const second = await context.StoragePersistence.ensure();
    assert.strictEqual(second.asked, false);
    assert.strictEqual(storage.calls.persist, 1);
});

test('skips the request when storage is already persistent', async () => {
    const storage = fakeStorage({ persisted: true });
    const prefs = fakePrefs();
    const context = load({ storage, prefs, ready: new Promise(() => {}) });
    const result = await context.StoragePersistence.ensure();
    assert.strictEqual(result.persisted, true);
    assert.strictEqual(storage.calls.persist, 0);
    assert.strictEqual(prefs.box.writes, 0);
});

test('starts after AppData is ready and reports usage', async () => {
    const storage = fakeStorage({ grant: true });
    const prefs = fakePrefs();
    const context = load({ storage, prefs });
    await context.StoragePersistence.start();
    assert.strictEqual(storage.calls.persist, 1);
    const status = await context.StoragePersistence.status();
    assert.strictEqual(status.persisted, true);
    assert.strictEqual(status.usage, 2048);
});

test('a failing persist call never throws', async () => {
    const storage = fakeStorage();
    storage.persist = async () => { throw new Error('denied'); };
    const context = load({ storage, prefs: fakePrefs(), ready: new Promise(() => {}) });
    const result = await context.StoragePersistence.ensure();
    assert.strictEqual(result.persisted, false);
});
