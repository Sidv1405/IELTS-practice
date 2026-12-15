import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const data = fs.readFileSync(new URL('../../../assets/lessons/question_tips_vi.lessons.js', import.meta.url), 'utf8');
const source = fs.readFileSync(new URL('../../../js/runtime/questionTypeTips.js', import.meta.url), 'utf8');

function load({ withData = true } = {}) {
    const context = { console, Map };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    if (withData) vm.runInContext(data, context);
    vm.runInContext(source, context);
    return context;
}

const plain = (value) => JSON.parse(JSON.stringify(value));
const types = { q1: 'true-false-not-given', q2: 'true-false-not-given', q5: 'heading-matching', q9: 'unknown-type' };
const typeOf = (id) => types[id];

test('wrong answers are grouped by question type in a fixed order', () => {
    const { QuestionTypeTips } = load();
    const groups = plain(QuestionTypeTips.buildTips([
        { questionId: 'q5', isCorrect: false },
        { questionId: 'q2', isCorrect: false },
        { questionId: 'q1', isCorrect: false },
        { questionId: 'q3', isCorrect: true },
        { questionId: 'q9', isCorrect: false },
        { questionId: 'q7', isCorrect: null }
    ], typeOf, 'vi-VN'));
    assert.deepEqual(groups.map((group) => [group.type, group.numbers]), [
        ['true-false-not-given', [1, 2]],
        ['heading-matching', [5]],
        ['other', [9]]
    ]);
    assert.ok(groups.every((group) => group.tips.length >= 3));
});

test('no tips when everything is right, in the Chinese interface, or without the content file', () => {
    const wrong = [{ questionId: 'q1', isCorrect: false }];
    assert.equal(load().QuestionTypeTips.buildTips([{ questionId: 'q1', isCorrect: true }], typeOf, 'vi-VN').length, 0);
    assert.equal(load().QuestionTypeTips.buildTips(wrong, typeOf, 'zh-CN').length, 0);
    assert.equal(load({ withData: false }).QuestionTypeTips.buildTips(wrong, typeOf, 'vi-VN').length, 0);
    assert.equal(load().QuestionTypeTips.buildTips(wrong, typeOf, 'en-US').length, 1);
});

test('every reading question type has self-written tips with a stated licence', () => {
    const context = load();
    const set = context.__QUESTION_TYPE_TIPS__['vi-VN'];
    assert.equal(set.source.license, 'GPL-3.0');
    for (const type of context.QuestionTypeTips._internals.TYPE_ORDER) {
        assert.ok(Array.isArray(set.types[type]) && set.types[type].length >= 3, type);
        set.types[type].forEach((tip) => assert.ok(tip.length > 20 && !/<[a-z]/i.test(tip), type));
    }
});
