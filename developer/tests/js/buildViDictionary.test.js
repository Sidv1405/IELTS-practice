import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { parseHndText, parseWiktionaryLines, toEntries, renderBundle, dropDuplicateSenses, HND_SOURCE } from '../../../scripts/build-vi-dictionary.mjs';

// Hand-written sample in the same layout as the source data.
const SAMPLE = [
    '﻿@meadow /ˈmɛdəʊ/',
    '*  danh từ',
    '- đồng cỏ',
    '=a green meadow+ một đồng cỏ xanh',
    '- bãi cỏ ven sông',
    '@Chuyên ngành kỹ thuật',
    '-bãi chăn thả',
    '@Meadow',
    '- đồng cỏ',
    '@orchard /ˈɔːtʃəd/',
    '*  danh từ',
    '- vườn cây ăn quả'
].join('\n');

test('the text parser reads headwords, IPA, parts of speech and domain sub-headings', () => {
    const articles = parseHndText(SAMPLE);
    assert.deepEqual(articles.map((a) => a.w), ['meadow', 'meadow', 'orchard']);
    assert.equal(articles[0].p, 'ˈmɛdəʊ');
    assert.deepEqual(articles[0].senses, [
        { pos: 'danh từ', v: 'đồng cỏ' },
        { pos: 'danh từ', v: 'bãi cỏ ven sông' },
        { pos: 'Chuyên ngành kỹ thuật', v: 'bãi chăn thả' }
    ]);
});

test('entries keep target words only, drop duplicate meanings and carry IPA once', () => {
    const entries = toEntries(parseHndText(SAMPLE), new Set(['meadow']));
    assert.deepEqual(entries, [
        { w: 'meadow', v: 'đồng cỏ', pos: 'danh từ', p: 'ˈmɛdəʊ' },
        { w: 'meadow', v: 'bãi cỏ ven sông', pos: 'danh từ' },
        { w: 'meadow', v: 'bãi chăn thả', pos: 'Chuyên ngành kỹ thuật' }
    ]);
});

test('Wiktionary lines contribute Vietnamese translations and IPA', () => {
    const lines = [
        JSON.stringify({ word: 'meadow', lang_code: 'en', pos: 'noun', sounds: [{ ipa: '/ˈmɛdəʊ/' }], translations: [{ code: 'vi', word: 'đồng cỏ' }, { code: 'fr', word: 'pré' }] }),
        JSON.stringify({ word: 'pré', lang_code: 'fr', translations: [{ code: 'vi', word: 'đồng cỏ' }] }),
        'not json'
    ].join('\n');
    const articles = parseWiktionaryLines(lines);
    assert.equal(articles.length, 1);
    assert.equal(articles[0].p, 'ˈmɛdəʊ');
    assert.deepEqual(articles[0].senses, [{ pos: 'noun', v: 'đồng cỏ' }]);
});

test('the generated bundle registers itself with its source and licence', () => {
    const context = {};
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(renderBundle('hnd_anhviet', HND_SOURCE, [{ w: 'meadow', v: 'đồng cỏ' }]), context);
    const dictionary = context.__LOCAL_DICTIONARIES__.hnd_anhviet;
    assert.equal(dictionary.source.license, 'GNU GPL');
    assert.equal(dictionary.entries[0].v, 'đồng cỏ');
});

test('Vietnamese Wiktionary glosses are used, form-of senses skipped and respellings ignored', () => {
    const line = JSON.stringify({
        word: 'meadow', lang_code: 'en', pos: 'noun',
        sounds: [{ ipa: "mĕd'ō" }, { ipa: 'ˈmɛdəʊ' }],
        senses: [{ glosses: ['Đồng cỏ.'] }, { glosses: ['Số nhiều của meadow'], tags: ['form-of'] }]
    });
    const [article] = parseWiktionaryLines(line);
    assert.equal(article.p, 'ˈmɛdəʊ');
    assert.deepEqual(article.senses, [{ pos: 'noun', v: 'Đồng cỏ' }]);
    assert.deepEqual(parseWiktionaryLines(line, { glossEdition: 'en' })[0].senses, []);
});

test('senses the earlier source already gives are dropped, while the IPA is kept', () => {
    const existing = [{ w: 'meadow', v: 'đồng cỏ', p: "'medou" }, { w: 'orchard', v: 'vườn cây ăn quả' }];
    const entries = [
        { w: 'meadow', v: 'Đồng cỏ.', p: 'ˈmɛdəʊ' },
        { w: 'meadow', v: 'Bãi cỏ' },
        { w: 'orchard', v: 'Vườn cây ăn quả', p: 'ˈɔːtʃəd' },
        { w: 'pond', v: 'Ao' }
    ];
    assert.deepEqual(dropDuplicateSenses(entries, existing), [
        { w: 'meadow', v: 'Bãi cỏ', p: 'ˈmɛdəʊ' },
        { w: 'orchard', v: 'Vườn cây ăn quả', p: 'ˈɔːtʃəd' },
        { w: 'pond', v: 'Ao' }
    ]);
});
