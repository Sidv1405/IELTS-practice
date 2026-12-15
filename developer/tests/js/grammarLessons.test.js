import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lessonSource = fs.readFileSync(new URL('../../../assets/lessons/grammar_vi.lessons.js', import.meta.url), 'utf8');
const viewSource = fs.readFileSync(new URL('../../../js/components/grammarLessonsView.js', import.meta.url), 'utf8');
const storeSource = fs.readFileSync(new URL('../../../js/core/grammarProgressStore.js', import.meta.url), 'utf8');

function makeContext(locale) {
    const store = new Map();
    const saved = {};
    const context = {
        console,
        Promise,
        localStorage: {
            getItem: (key) => (store.has(key) ? store.get(key) : null),
            setItem: (key, value) => store.set(key, String(value)),
            removeItem: (key) => store.delete(key)
        },
        AppData: {
            preferences: {
                getGrammarProgress: async () => JSON.parse(JSON.stringify(saved)),
                patchGrammarProgress: async (patch) => { Object.assign(saved, JSON.parse(JSON.stringify(patch))); }
            }
        }
    };
    context.window = context;
    context.globalThis = context;
    if (locale) {
        context.AppI18n = { t: (key, params, fallback) => `${locale}:${key}`, getLocale: () => locale };
    }
    vm.createContext(context);
    vm.runInContext(lessonSource, context);
    vm.runInContext(storeSource, context);
    vm.runInContext(viewSource, context);
    return { context, store, saved };
}

test('every lesson is complete and every quiz answer points at an option', () => {
    const { context } = makeContext();
    const set = context.__GRAMMAR_LESSONS__['vi-VN'];
    assert.equal(set.source.license, 'GPL-3.0');
    const ids = new Set();
    for (const lesson of set.lessons) {
        assert.ok(lesson.id && !ids.has(lesson.id), `duplicate or empty id ${lesson.id}`);
        ids.add(lesson.id);
        assert.ok(lesson.title && lesson.summary && lesson.level, lesson.id);
        assert.ok(lesson.sections.length > 0, lesson.id);
        for (const section of lesson.sections) {
            assert.ok(section.heading && section.body, lesson.id);
            for (const example of section.examples) assert.ok(example.en && example.vi, lesson.id);
        }
        assert.ok(lesson.quiz.length >= 3, lesson.id);
        for (const item of lesson.quiz) {
            assert.ok(Number.isInteger(item.answer) && item.answer >= 0 && item.answer < item.options.length, `${lesson.id}: ${item.question}`);
            assert.equal(new Set(item.options).size, item.options.length, `${lesson.id}: duplicate options`);
            assert.ok(item.explain, `${lesson.id}: ${item.question}`);
        }
    }
    assert.ok(set.lessons.length >= 10);
});

test('lessons fall back to Vietnamese content with a note for other interface languages', () => {
    const { context } = makeContext('en-US');
    const resolved = context.GrammarLessonsView._internals.resolveLessonSet();
    assert.equal(resolved.set.locale, 'vi-VN');
    assert.equal(resolved.translatedForLocale, false);
    const vi = makeContext('vi-VN').context.GrammarLessonsView._internals.resolveLessonSet();
    assert.equal(vi.translatedForLocale, true);
});

test('checking a quiz scores it, keeps the best score and shows it in the list', async () => {
    const { context, saved } = makeContext('vi-VN');
    const view = context.GrammarLessonsView;
    view._root = { innerHTML: '' };
    view.state.loading = false;
    view.openLesson('passive-voice');
    assert.match(view._root.innerHTML, /data-grammar-action="check-quiz"/);
    view.state.answers = { 0: 1, 1: 0, 2: 0 };
    await view.checkQuiz();
    assert.equal(saved['passive-voice'].lastScore, 2);
    assert.equal(saved['passive-voice'].bestScore, 2);
    assert.match(view._root.innerHTML, /vi-VN:grammar\.score/);
    assert.match(view._root.innerHTML, /is-wrong/);
    view.state.answers = {};
    await view.checkQuiz();
    assert.equal(saved['passive-voice'].bestScore, 2, 'a lower score keeps the best one');
    assert.equal(saved['passive-voice'].lastScore, 0);
    view.openLesson(null);
    assert.match(view._root.innerHTML, /vi-VN:grammar\.bestScore/);
    assert.match(view._root.innerHTML, /data-lesson-id="conditionals"/);
});

test('lesson text is escaped when rendered', () => {
    const { context } = makeContext('vi-VN');
    context.__GRAMMAR_LESSONS__['vi-VN'].lessons.push({ id: 'x', title: '<img src=x>', summary: '', sections: [], quiz: [] });
    const view = context.GrammarLessonsView;
    view._root = { innerHTML: '' };
    view.state.loading = false;
    view.openLesson('x');
    assert.ok(!view._root.innerHTML.includes('<img'));
});
