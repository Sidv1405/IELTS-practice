#!/usr/bin/env node

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const source = fs.readFileSync(path.join(repoRoot, 'js/utils/wordPronunciation.js'), 'utf8');

function nativeCapacitor(calls, { fail = false } = {}) {
    return {
        isNativePlatform: () => true,
        Plugins: {
            TextToSpeech: {
                async speak(options) { calls.push(options); if (fail) throw new Error('no voice'); }
            }
        }
    };
}

function load(extra = {}) {
    const warnings = [];
    const context = Object.assign({ console: { warn: (...args) => warnings.push(args) }, Promise }, extra);
    context.window = context;
    if (!context.parent) context.parent = context;
    vm.createContext(context);
    vm.runInContext(source, context, { filename: 'wordPronunciation.js' });
    return { api: context.WordPronunciation, warnings };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('uses the Web Speech API in a browser', () => {
    const spoken = [];
    class Utterance { constructor(text) { this.text = text; } }
    const { api } = load({
        SpeechSynthesisUtterance: Utterance,
        speechSynthesis: { cancel() { }, speak(utterance) { spoken.push(utterance); } }
    });
    assert.strictEqual(api.isAvailable(), true);
    api.speak('harbour');
    assert.strictEqual(spoken[0].text, 'harbour');
    assert.strictEqual(spoken[0].lang, 'en-US');
});

test('is unavailable with neither the Web Speech API nor the native shell', () => {
    const { api } = load();
    assert.strictEqual(api.isAvailable(), false);
    api.speak('word');
});

test('uses the device text-to-speech engine in the Android shell', async () => {
    const calls = [];
    const { api } = load({ Capacitor: nativeCapacitor(calls) });
    assert.strictEqual(api.isAvailable(), true);
    api.speak('glacier');
    await settle();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].text, 'glacier');
    assert.strictEqual(calls[0].lang, 'en-US');
    assert.strictEqual(calls[0].queueStrategy, 0);
});

test('a practice page in a layer uses the host window plugin', async () => {
    const calls = [];
    const host = { Capacitor: nativeCapacitor(calls) };
    const { api } = load({ parent: host });
    api.speak('estuary');
    await settle();
    assert.strictEqual(calls[0].text, 'estuary');
});

test('a failed native call only logs a warning', async () => {
    const calls = [];
    const { api, warnings } = load({ Capacitor: nativeCapacitor(calls, { fail: true }) });
    api.speak('tundra');
    await settle();
    await settle();
    assert.strictEqual(warnings.length, 1);
});
