import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const serviceSource = fs.readFileSync(new URL('../../../js/core/dictionaryService.js', import.meta.url), 'utf8');

// Small hand-written fixture. It is not copied from either real dictionary.
function makeContext(dictionaries, locale) {
    const context = { console };
    context.window = context;
    context.globalThis = context;
    context.__LOCAL_DICTIONARIES__ = dictionaries;
    if (locale) {
        context.AppI18n = { t: (key, params, fallback) => `${locale}:${key}`, getLocale: () => locale };
    }
    vm.createContext(context);
    vm.runInContext(serviceSource, context);
    return context;
}

const fixture = () => ({
    ecdict: {
        source: { name: 'ECDICT', license: 'MIT' },
        entries: [{ w: 'harvest', t: 'n. 收获', d: 'n. the gathering of a crop', x: 'p:harvested/s:harvests' }]
    },
    hnd_anhviet: {
        source: { name: 'Free Vietnamese Dictionary Project', license: 'GPL-2.0-or-later', url: 'https://example.test/hnd' },
        entries: [
            { w: 'harvest', v: 'vụ thu hoạch', pos: 'n', p: 'ˈhɑːvɪst' },
            { w: 'harvest', v: 'gặt, thu hoạch', pos: 'v' },
            { w: 'wetland', v: 'vùng đất ngập nước', p: 'ˈwɛtlənd' }
        ]
    },
    wiktionary_vi: {
        source: { name: 'Wiktionary', license: 'CC BY-SA 4.0', url: 'https://example.test/wikt' },
        entries: [
            { w: 'harvest', v: 'vụ thu hoạch' },
            { w: 'harvest', v: 'kết quả thu được' }
        ]
    }
});

test('Vietnamese meanings from both sources are merged, de-duplicated and attributed', () => {
    const { DictionaryService: service } = makeContext(fixture());
    const result = service.lookup('harvest');
    assert.equal(result.found, true);
    assert.equal(result.source, 'ecdict');
    assert.equal(result.zh, 'n. 收获');
    assert.equal(result.vi, 'vụ thu hoạch; gặt, thu hoạch; kết quả thu được');
    assert.deepEqual(Array.from(result.viSenses, (sense) => sense.source), ['hnd_anhviet', 'hnd_anhviet', 'wiktionary_vi']);
    assert.deepEqual(Array.from(result.viSources, (meta) => `${meta.name}|${meta.license}`), [
        'Free Vietnamese Dictionary Project|GPL-2.0-or-later',
        'Wiktionary|CC BY-SA 4.0'
    ]);
    assert.equal(result.phonetic, 'ˈhɑːvɪst', 'falls back to the Vietnamese source phonetic');
});

test('inflected forms reach the Vietnamese meaning through the lemma', () => {
    const { DictionaryService: service } = makeContext(fixture());
    assert.match(service.lookup('harvested').vi, /^vụ thu hoạch/);
});

test('a word known only to a Vietnamese source is still found', () => {
    const { DictionaryService: service } = makeContext(fixture());
    const result = service.lookup('wetlands');
    assert.equal(result.found, true);
    assert.equal(result.source, 'hnd_anhviet');
    assert.equal(result.sourceLabel, 'Free Vietnamese Dictionary Project');
    assert.equal(result.license, 'GPL-2.0-or-later');
    assert.equal(result.zh, '');
    assert.equal(result.vi, 'vùng đất ngập nước');
});

test('without Vietnamese bundles the service behaves as before', () => {
    const data = fixture();
    delete data.hnd_anhviet;
    delete data.wiktionary_vi;
    const { DictionaryService: service } = makeContext(data);
    const result = service.lookup('harvest');
    assert.equal(result.vi, '');
    assert.deepEqual(Array.from(result.viSources), []);
    assert.equal(service.lookup('wetland').found, false);
    assert.equal(service.stats().viEntries, 0);
});

test('source labels for the IELTS list and compound lookups go through i18n', () => {
    const context = makeContext({}, 'vi-VN');
    context.__EMBEDDED_WORDLISTS__ = { ielts_core: [{ word: 'coastal', meaning: '沿海的' }] };
    const ielts = context.DictionaryService.lookup('coastal');
    assert.equal(ielts.sourceLabel, 'vi-VN:dict.source.ieltsCore');
});

test('an inflected headword without its own Vietnamese article uses the lemma', () => {
    const data = fixture();
    data.ecdict.entries.push({ w: 'harvests', t: 'n. 收获（复数）', d: '', x: '0:harvest/1:s' });
    const { DictionaryService: service } = makeContext(data);
    const result = service.lookup('harvests');
    assert.equal(result.term, 'harvests');
    assert.match(result.vi, /^vụ thu hoạch/);
});

test('current IPA is preferred and meanings that differ only by a final full stop are merged', () => {
    const dictionaries = fixture();
    dictionaries.ecdict.entries = [];
    dictionaries.hnd_anhviet.entries = [{ w: 'meadow', v: 'đồng cỏ', p: "'medou" }];
    dictionaries.wiktionary_vi.entries = [{ w: 'meadow', v: 'Đồng cỏ.', p: 'ˈmɛdəʊ' }, { w: 'meadow', v: 'bãi cỏ' }];
    const { DictionaryService: service } = makeContext(dictionaries);
    const result = service.lookup('meadow');
    assert.equal(result.found, true);
    assert.equal(result.vi, 'đồng cỏ; bãi cỏ');
    assert.equal(result.phonetic, 'ˈmɛdəʊ');
});
