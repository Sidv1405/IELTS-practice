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

function fakeElement(text, attrs = {}) {
    const attributes = { ...attrs };
    return {
        nodeType: 1,
        textContent: text,
        getAttribute: (name) => (name in attributes ? attributes[name] : null),
        setAttribute: (name, value) => { attributes[name] = String(value); },
        hasAttribute: (name) => name in attributes,
        attributes
    };
}

test('apply() translates text and attributes, and leaves text that other scripts changed', () => {
    const { AppI18n } = loadI18n();
    const label = fakeElement('设置', { 'data-i18n': 'nav.settings' });
    const input = fakeElement('', { 'data-i18n-attr': 'aria-label:settings.language.title', 'aria-label': '界面语言' });
    const root = { nodeType: 9, querySelectorAll: () => [label, input] };
    AppI18n.apply(root);
    assert.equal(label.textContent, 'Cài đặt');
    assert.equal(input.attributes['aria-label'], 'Ngôn ngữ giao diện');

    label.textContent = '3 mục';
    input.setAttribute('aria-label', 'runtime label');
    AppI18n.apply(root);
    assert.equal(label.textContent, '3 mục');
    assert.equal(input.attributes['aria-label'], 'runtime label');
});

test('index.html: every data-i18n key exists in every locale and no Chinese text is left untagged', () => {
    const { AppI18n } = loadI18n();
    const html = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
    const keys = new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map((match) => match[1]));
    for (const match of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
        match[1].split(';').forEach((part) => keys.add(part.split(':')[1].trim()));
    }
    assert.ok(keys.size > 100, `expected many keys, found ${keys.size}`);
    for (const code of LOCALES) {
        const known = new Set(AppI18n.keys(code));
        const missing = [...keys].filter((key) => !known.has(key));
        assert.deepEqual(missing, [], `${code} is missing ${missing.join(', ')}`);
    }
    const blank = (match) => ' '.repeat(match.length);
    const markup = html
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, blank)
        .replace(/<!--[\s\S]*?-->/g, blank);
    const untagged = [];
    for (const match of markup.matchAll(/<([a-zA-Z][\w-]*)([^<>]*)>([^<>]*)/g)) {
        if (/[一-鿿]/.test(match[3]) && !/data-i18n=/.test(match[2])) untagged.push(match[3].trim().slice(0, 40));
    }
    assert.deepEqual(untagged, [], 'untagged Chinese text in index.html');
});

// Translation helpers used inside source files. Each one wraps AppI18n.t and
// keeps the original Chinese text as its fallback argument.
const SOURCE_HELPERS = ['mainT', 'viewT', 'browseT', 'sessionT', 'bootT', 'vocabT', 'suiteT', 'lrsT', 'backupT', 'rvT', 'actionsT', 'appShellT', 'tourT', 'diagT', 'shelfT', 'achT', 'syncT', 'urpT', 'incT', 'mdExportT', 'miniT', 'aaT', 'ppeT', 'nbT', 'vocabListT', 'rhdT', 'resetT', 'smT', 'iphT', 'psetT', 'shortcutT', 'prmT', 'prfT', 'bcT', 'sysDiagT', 'sfaT', 'pheT', 'lmT', 'entryT', 'iiT', 'vioT', 'ovT', 'vdcT', 'lmpT', 'moreT', 'rtT', 'dkT', 'bpuT', 'fssT', 'lrbT', 'bootDiagT', 'vlsT', 'seasonT', 'rtcT', 'bsmT', 'adT', 'dictLoadT', 'bootScreenT', 'luwT', 'dsT', 'glT', 'dpT', 'AppI18n\\.t'];

function listSourceFiles(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === 'bundles' ? [] : listSourceFiles(full);
        return entry.name.endsWith('.js') ? [full] : [];
    });
}

test('every key passed to a source translation helper exists in every locale', () => {
    const { AppI18n } = loadI18n();
    const pattern = new RegExp(`\\b(?:${SOURCE_HELPERS.join('|')})\\('([^']+)'`, 'g');
    const used = new Map();
    for (const file of listSourceFiles(path.join(repoRoot, 'js'))) {
        for (const match of fs.readFileSync(file, 'utf8').matchAll(pattern)) {
            // A key ending in '.' is a prefix for keys built at runtime, e.g. 'questionType.' + type.
            if (!match[1].endsWith('.')) used.set(match[1], path.relative(repoRoot, file));
        }
    }
    assert.ok(used.size > 50, `expected helper calls, found ${used.size}`);
    for (const code of LOCALES) {
        const known = new Set(AppI18n.keys(code));
        const missing = [...used.keys()].filter((key) => !known.has(key)).map((key) => `${key} (${used.get(key)})`);
        assert.deepEqual(missing, [], `${code} is missing ${missing.join(', ')}`);
    }
});

test('only a document that opts in gets its lang and title changed', () => {
    for (const optIn of [true, false]) {
        const attrs = optIn ? { 'data-i18n-document': '' } : {};
        const documentElement = {
            attrs: { ...attrs, lang: 'en' },
            hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); },
            setAttribute(name, value) { this.attrs[name] = String(value); }
        };
        const document = {
            readyState: 'complete',
            title: 'Cambridge 18 Test 1 Reading',
            documentElement,
            querySelectorAll() { return []; },
            addEventListener() {}
        };
        loadI18n({ document });
        assert.equal(documentElement.attrs.lang, optIn ? 'vi' : 'en');
        if (!optIn) assert.equal(document.title, 'Cambridge 18 Test 1 Reading');
    }
});

test('displayTitle() drops the Chinese gloss from exam titles outside zh-CN', () => {
    const { AppI18n } = loadI18n();
    const cases = [
        ['Listening to the Ocean 海洋探测', 'Listening to the Ocean'],
        ['What makes a musical expert_ 音乐天赋', 'What makes a musical expert?'],
        ['How Well Do We Concentrate_  多任务处理', 'How Well Do We Concentrate?'],
        ['（无题目）  Music Language We All Speak 音乐语言', 'Music Language We All Speak'],
        ['The Robbers Cave Study (山洞)群体行为实验', 'The Robbers Cave Study'],
        ['Mind Music 脑海中的音乐(心灵音乐)', 'Mind Music'],
        ['Science and Filmmaking 电影科学(CGI)', 'Science and Filmmaking (CGI)'],
        ['P3 (ds做出来的) - Music Language We All Speak 音乐语言', 'P3 - Music Language We All Speak'],
        ['Tunnelling under the Thames', 'Tunnelling under the Thames'],
        ['海洋探测', '海洋探测'],
        ['', ''],
        [null, '']
    ];
    for (const [input, expected] of cases) {
        assert.equal(AppI18n.displayTitle(input), expected, String(input));
        assert.equal(AppI18n.displayTitle(input, 'en-US'), expected, `${input} (en-US)`);
    }
});

test('displayTitle() keeps the original title in zh-CN', async () => {
    const { AppI18n } = loadI18n();
    assert.equal(AppI18n.displayTitle('Listening to the Ocean 海洋探测', 'zh-CN'), 'Listening to the Ocean 海洋探测');
    await AppI18n.setLocale('zh-CN', { persist: false });
    assert.equal(AppI18n.displayTitle('Life on Mars_ 火星地球化改造'), 'Life on Mars_ 火星地球化改造');
    assert.equal(AppI18n.displayTitle('Life on Mars_ 火星地球化改造', 'vi-VN'), 'Life on Mars?');
});

test('t() shows exam titles passed as {title} without the Chinese gloss', () => {
    const { AppI18n } = loadI18n();
    AppI18n.register('vi-VN', { 'test.opening': 'Đang mở: {title} ({count})' });
    assert.equal(AppI18n.t('test.opening', { title: 'Listening to the Ocean 海洋探测', count: 2 }), 'Đang mở: Listening to the Ocean (2)');
});
