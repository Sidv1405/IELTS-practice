#!/usr/bin/env node
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const LOCALES = ['vi-VN', 'en-US', 'zh-CN'];

function loadI18n(extraGlobals = {}) {
    const context = vm.createContext({ console, Intl, Promise, Object, Array, Set, String, Number, Date, Error, ...extraGlobals });
    context.globalThis = context;
    const files = ['js/i18n/i18n.js', ...LOCALES.map((code) => `js/i18n/locales/${code}.js`)];
    for (const file of files) {
        vm.runInContext(fs.readFileSync(path.join(repoRoot, file), 'utf8'), context, { filename: file });
    }
    return context;
}

test('default locale is vi-VN and all supported locales are registered', () => {
    const { AppI18n } = loadI18n();
    assert.equal(AppI18n.getLocale(), 'vi-VN');
    assert.deepEqual([...AppI18n.SUPPORTED.map((entry) => entry.code)], LOCALES);
    for (const code of LOCALES) assert.ok(AppI18n.keys(code).length > 0, code);
});

test('t() falls back from the active locale to en-US, zh-CN, the caller fallback and the key', async () => {
    const { AppI18n } = loadI18n();
    AppI18n.register('en-US', { 'test.onlyEnglish': 'English only' });
    AppI18n.register('zh-CN', { 'test.onlyChinese': '仅中文' });
    assert.equal(AppI18n.t('test.onlyEnglish'), 'English only');
    assert.equal(AppI18n.t('test.onlyChinese'), '仅中文');
    assert.equal(AppI18n.t('test.missing', null, 'fallback text'), 'fallback text');
    assert.equal(AppI18n.t('test.missing2'), 'test.missing2');
    assert.ok(AppI18n.getMissingKeys().includes('test.missing2'));
});

test('t() interpolates named parameters and leaves unknown placeholders', () => {
    const { AppI18n } = loadI18n();
    AppI18n.register('vi-VN', { 'test.count': 'Đã làm {count} bài, còn {left}' });
    assert.equal(AppI18n.t('test.count', { count: 3 }), 'Đã làm 3 bài, còn {left}');
});

test('setLocale() normalizes codes, rejects unknown ones and notifies listeners', async () => {
    const { AppI18n } = loadI18n();
    const seen = [];
    AppI18n.onChange((detail) => seen.push(detail));
    assert.equal(await AppI18n.setLocale('en', { persist: false }), true);
    assert.equal(AppI18n.getLocale(), 'en-US');
    assert.equal(await AppI18n.setLocale('fr-FR', { persist: false }), false);
    assert.equal(AppI18n.getLocale(), 'en-US');
    assert.deepEqual(JSON.parse(JSON.stringify(seen)), [{ locale: 'en-US', previous: 'vi-VN' }]);
});

test('setLocale() persists through AppData.preferences and restore reads it back', async () => {
    let stored = null;
    const AppData = {
        ready: Promise.resolve(),
        preferences: {
            async getLocale() { return stored; },
            async setLocale(value) { stored = value; }
        }
    };
    const first = loadI18n({ AppData });
    await first.AppI18n.setLocale('zh-CN');
    assert.equal(stored, 'zh-CN');

    const second = loadI18n({ AppData });
    assert.equal(second.AppI18n.getLocale(), 'vi-VN');
    assert.equal(await second.AppI18n.restoreFromPreferences(), 'zh-CN');
});

test('locale files define the same keys (completeness)', () => {
    const { AppI18n } = loadI18n();
    const reference = new Set(AppI18n.keys('vi-VN'));
    for (const code of ['en-US', 'zh-CN']) {
        const keys = new Set(AppI18n.keys(code));
        const missing = [...reference].filter((key) => !keys.has(key));
        const extra = [...keys].filter((key) => !reference.has(key));
        assert.deepEqual(missing, [], `${code} is missing keys`);
        assert.deepEqual(extra, [], `${code} has keys that vi-VN lacks`);
    }
});

test('vi-VN and en-US values contain no Chinese characters', () => {
    const { AppI18n } = loadI18n();
    for (const code of ['vi-VN', 'en-US']) {
        AppI18n.setLocale(code, { persist: false });
        const offenders = AppI18n.keys(code).filter((key) => /[一-鿿]/.test(AppI18n.t(key)));
        assert.deepEqual(offenders, [], `${code} values still contain Chinese`);
    }
});
