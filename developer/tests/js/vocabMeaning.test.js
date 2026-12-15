import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (path) => fs.readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const serviceSource = read('js/core/dictionaryService.js');
const helperSource = read('js/utils/vocabMeaning.js');

// Small hand-written fixture. It is not copied from either real dictionary.
const fixture = () => ({
    hnd_anhviet: {
        source: { name: 'Fixture A', license: 'GPL' },
        entries: [
            { w: 'harvest', v: 'vụ thu hoạch', pos: 'danh từ' },
            { w: 'harvest', v: 'gặt hái', pos: 'ngoại động từ' },
            { w: 'harvest', v: 'mùa gặt', pos: 'Chuyên ngành kinh tế' },
            { w: 'tidy', v: "tai'di/", pos: '' },
            { w: 'tidy', v: 'gọn gàng, ngăn nắp', pos: 'tính từ' }
        ]
    },
    wiktionary_vi: {
        source: { name: 'Fixture B', license: 'CC BY-SA' },
        entries: [
            { w: 'harvest', v: 'Vụ thu hoạch', pos: 'noun' },
            { w: 'harvest', v: 'Vụ thu hoạch, mùa màng', pos: 'noun' },
            { w: 'vice versa', v: 'ngược lại', pos: 'adv' }
        ]
    }
});

function makeContext({ locale = 'vi-VN', dictionaries = fixture(), withService = true, loader } = {}) {
    const context = { console };
    context.window = context;
    context.globalThis = context;
    context.AppI18n = { t: (key, params, fallback) => `${key}`, getLocale: () => locale };
    context.__LOCAL_DICTIONARIES__ = dictionaries;
    if (loader) context.AppLazyLoader = loader;
    vm.createContext(context);
    if (withService) vm.runInContext(serviceSource, context);
    vm.runInContext(helperSource, context);
    return context;
}

test('Chinese glosses show the Vietnamese meaning that matches the part of speech', () => {
    const { VocabMeaning } = makeContext();
    assert.equal(VocabMeaning.display({ word: 'harvest', meaning: 'n. 收获' }), 'n. vụ thu hoạch');
    assert.equal(VocabMeaning.display({ word: 'harvest', meaning: 'vt. 收割' }), 'vt. gặt hái');
});

test('stray pronunciations are skipped and hyphenated phrases are looked up with spaces', () => {
    const { VocabMeaning } = makeContext();
    assert.equal(VocabMeaning.display({ word: 'tidy', meaning: 'a. 整洁的' }), 'a. gọn gàng, ngăn nắp');
    assert.equal(VocabMeaning.display({ word: 'vice-versa', meaning: 'ad. 反之亦然' }), 'ad. ngược lại');
});

test('the zh-CN interface and meanings without Chinese stay as stored', () => {
    assert.equal(makeContext({ locale: 'zh-CN' }).VocabMeaning.display({ word: 'harvest', meaning: 'n. 收获' }), 'n. 收获');
    const { VocabMeaning } = makeContext();
    assert.equal(VocabMeaning.display({ word: 'harvest', meaning: 'mùa vụ của tôi' }), 'mùa vụ của tôi');
    assert.equal(VocabMeaning.needsLocalMeaning('n. 收获'), true);
    assert.equal(VocabMeaning.needsLocalMeaning('harvest'), false);
});

test('a word missing from the dictionaries says so instead of showing Chinese', () => {
    const { VocabMeaning } = makeContext();
    assert.equal(VocabMeaning.display({ word: 'zzzword', meaning: 'n. 未知' }), 'vocab.meaning.noVi');
});

test('before the dictionaries load the card shows a loading text, then loads them once', async () => {
    const requested = [];
    let context;
    const loader = {
        ensureGroup(name) {
            requested.push(name);
            vm.runInContext(serviceSource, context);
            return Promise.resolve();
        }
    };
    context = makeContext({ withService: false, loader });
    assert.equal(context.VocabMeaning.display({ word: 'harvest', meaning: 'n. 收获' }), 'vocab.meaning.loading');
    assert.equal(await Promise.all([context.VocabMeaning.ensure(), context.VocabMeaning.ensure()]).then((all) => all.every(Boolean)), true);
    assert.deepEqual(requested, ['vi-dictionary']);
    assert.equal(context.VocabMeaning.display({ word: 'harvest', meaning: 'n. 收获' }), 'n. vụ thu hoạch');
});

test('a failed load never rejects and stops showing the loading text', async () => {
    const loader = { ensureGroup: () => Promise.reject(new Error('offline')) };
    const context = makeContext({ withService: false, loader });
    context.console = { warn() {} };
    assert.equal(await context.VocabMeaning.ensure(), false);
    assert.equal(context.VocabMeaning.display({ word: 'harvest', meaning: 'n. 收获' }), 'vocab.meaning.noVi');
});

test('the lazy loader knows the Vietnamese dictionary group and the views use the helper', () => {
    const lazy = read('js/runtime/lazyLoader.js');
    assert.match(lazy, /manifest\['vi-dictionary'\] = \[/);
    const view = read('js/components/vocabSessionView.js');
    assert.doesNotMatch(view, /escapeHtml\(word\.meaning/);
    assert.doesNotMatch(view, /textContent = word\.meaning/);
    assert.match(view, /ensureMeanings\(\)\]/);
    const games = read('js/presentation/miniGames.js');
    assert.doesNotMatch(games, /textContent = vocabSparkState\.current\.meaning/);
});
