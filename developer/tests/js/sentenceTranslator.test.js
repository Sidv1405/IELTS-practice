import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../js/utils/sentenceTranslator.js', import.meta.url), 'utf8');

function load(extra = {}) {
    const context = { console, Promise, Map, ...extra };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(source, context);
    return context.SentenceTranslator;
}

test('only phrases of three or more words are offered for translation', () => {
    const translator = load();
    assert.equal(translator.isPhrase('harvest'), false);
    assert.equal(translator.isPhrase('carbon footprint'), false);
    assert.equal(translator.isPhrase('the crop failed'), true);
    assert.equal(translator.isPhrase('  1990 - 2000  '), false);
});

test('the target language follows the interface, Vietnamese by default', () => {
    const { _internals } = load();
    assert.equal(_internals.targetLanguage('vi-VN'), 'vi');
    assert.equal(_internals.targetLanguage('en-US'), 'vi');
    assert.equal(_internals.targetLanguage('zh-CN'), 'zh');
});

test('the Google Translate link encodes the text and caps its length', () => {
    const translator = load({ AppI18n: { getLocale: () => 'vi-VN' } });
    assert.equal(translator.googleTranslateUrl('a & b?'), 'https://translate.google.com/?sl=en&tl=vi&text=a%20%26%20b%3F&op=translate');
    const long = 'word '.repeat(400);
    const text = new URL(translator.googleTranslateUrl(long)).searchParams.get('text');
    assert.equal(text.length, translator._internals.MAX_LENGTH);
});

test('translation runs on the device and reuses one translator per language', async () => {
    let created = 0;
    const Translator = {
        availability: async () => 'available',
        create: async (options) => {
            created += 1;
            assert.deepEqual({ ...options }, { sourceLanguage: 'en', targetLanguage: 'vi' });
            return { translate: async (text) => `VI(${text})` };
        }
    };
    const translator = load({ Translator, AppI18n: { getLocale: () => 'vi-VN' } });
    assert.equal(translator.hasOnDevice(), true);
    const first = await translator.translate('The  crop failed.');
    assert.equal(first.text, 'VI(The crop failed.)');
    assert.equal(first.engine, 'on-device');
    await translator.translate('It rained all week.');
    assert.equal(created, 1);
});

test('translation reports unavailable instead of sending text anywhere', async () => {
    await assert.rejects(load().translate('the crop failed'), (error) => error.code === 'unavailable');
    const Translator = { availability: async () => 'unavailable', create: async () => assert.fail('must not create') };
    await assert.rejects(load({ Translator }).translate('the crop failed'), (error) => error.code === 'unavailable');
});
