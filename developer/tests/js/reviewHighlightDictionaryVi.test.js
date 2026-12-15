import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../js/runtime/reviewHighlightDictionary.js', import.meta.url), 'utf8');
const instrumented = source.replace('    const api = {', `    global.__hooks = { renderLookup, buildVocabPayload, isAutoSaveEnabled, setAutoSaveEnabled };
    const api = {`);
assert.notEqual(instrumented, source);

function load(locale, { speech = false, translator = null } = {}) {
    const store = new Map();
    const context = {
        console,
        HTMLElement: class {},
        HTMLButtonElement: class {},
        HTMLInputElement: class {},
        Node: { ELEMENT_NODE: 1 },
        localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
        AppI18n: { getLocale: () => locale, t: (key, params, fallback) => fallback },
        WordPronunciation: { isAvailable: () => speech, speak() {} },
        SentenceTranslator: translator
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(instrumented, context);
    return context.__hooks;
}

const lookup = {
    found: true, term: 'harvest', requested: 'harvest', source: 'ecdict', sourceLabel: 'ECDICT', license: 'MIT',
    zh: 'n. 收获', en: 'the gathering of a crop', vi: 'vụ thu hoạch', phonetic: 'ˈhɑːvɪst',
    viSources: [{ id: 'hnd_anhviet', name: 'Free Vietnamese Dictionary Project', license: 'GNU GPL' }]
};

test('Vietnamese interface shows the Vietnamese meaning, hides Chinese, and lists every source', () => {
    const html = load('vi-VN').renderLookup(lookup);
    assert.match(html, /vụ thu hoạch/);
    assert.doesNotMatch(html, /收获/);
    assert.match(html, /ECDICT · MIT; Free Vietnamese Dictionary Project · GNU GPL/);
});

test('Chinese interface keeps the Chinese meaning first', () => {
    const html = load('zh-CN').renderLookup(lookup);
    assert.ok(html.indexOf('收获') > -1 && html.indexOf('收获') < html.indexOf('vụ thu hoạch'));
});

test('Chinese meaning is still shown when no Vietnamese meaning exists', () => {
    const html = load('vi-VN').renderLookup({ ...lookup, vi: '', viSources: [] });
    assert.match(html, /收获/);
});

test('saved meaning follows the interface language', () => {
    const popup = { lookup, highlight: { textContent: 'harvest' } };
    assert.equal(load('vi-VN').buildVocabPayload(popup).meaning, 'vụ thu hoạch');
    assert.equal(load('zh-CN').buildVocabPayload(popup).meaning, 'n. 收获');
});

test('speak button appears only when speech synthesis is available', () => {
    assert.match(load('vi-VN', { speech: true }).renderLookup(lookup), /data-vocab-speak="harvest"/);
    assert.doesNotMatch(load('vi-VN').renderLookup(lookup), /data-vocab-speak/);
});

test('auto-save is on by default and can be switched off', () => {
    const hooks = load('vi-VN');
    assert.equal(hooks.isAutoSaveEnabled(), true);
    assert.match(hooks.renderLookup(lookup), /data-vocab-autosave checked/);
    hooks.setAutoSaveEnabled(false);
    assert.equal(hooks.isAutoSaveEnabled(), false);
    assert.doesNotMatch(hooks.renderLookup(lookup), /data-vocab-autosave checked/);
});

const phraseLookup = { found: false, term: 'the crop failed again', requested: 'the crop failed again' };
const fakeTranslator = (onDevice) => ({
    isPhrase: (text) => String(text).split(' ').length >= 3,
    hasOnDevice: () => onDevice,
    googleTranslateUrl: (text) => `https://translate.google.com/?sl=en&tl=vi&text=${encodeURIComponent(text)}&op=translate`
});

test('a highlighted phrase offers on-device translation behind a button', () => {
    const html = load('vi-VN', { translator: fakeTranslator(true) }).renderLookup(phraseLookup);
    assert.match(html, /data-vocab-translate>/);
    assert.doesNotMatch(html, /translate\.google\.com/);
});

test('without an on-device translator a phrase gets a Google Translate link the learner opens', () => {
    const html = load('vi-VN', { translator: fakeTranslator(false) }).renderLookup(phraseLookup);
    assert.doesNotMatch(html, /data-vocab-translate>/);
    assert.match(html, /href="https:\/\/translate\.google\.com\/\?sl=en&amp;tl=vi&amp;text=the%20crop%20failed%20again&amp;op=translate"/);
    assert.match(html, /rel="noopener noreferrer"/);
});

test('single words get no translate section', () => {
    assert.doesNotMatch(load('vi-VN', { translator: fakeTranslator(true) }).renderLookup(lookup), /data-vocab-translation/);
    assert.doesNotMatch(load('vi-VN').renderLookup(phraseLookup), /data-vocab-translation/);
});
