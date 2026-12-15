import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../js/components/dailyPlanCard.js', import.meta.url), 'utf8');
const lessons = fs.readFileSync(new URL('../../../assets/lessons/grammar_vi.lessons.js', import.meta.url), 'utf8');

function makeContext(extra = {}) {
    const context = { console: { warn() {} }, Promise, Date, ...extra };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(source, context);
    return context;
}

const NOW = new Date(2026, 11, 15, 9, 0, 0);
const YESTERDAY = new Date(2026, 11, 14, 9, 0, 0).toISOString();
const TODAY = new Date(2026, 11, 15, 7, 30, 0).toISOString();
const plain = (value) => JSON.parse(JSON.stringify(value));

test('the plan lists what is due and marks what is already done today', () => {
    const { DailyPlanCard } = makeContext();
    const plan = plain(DailyPlanCard._internals.buildPlan({
        vocab: { available: true, due: 12, fresh: 20, reviewedToday: 0 },
        review: { available: true, dueNow: 2, completedToday: 0 },
        practice: { available: true, today: 1 },
        grammar: {
            available: true,
            lessons: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
            progress: { a: { bestScore: 3, total: 3, completedAt: YESTERDAY } }
        }
    }, NOW));
    assert.deepEqual(plan.items.map((item) => [item.kind, item.key, item.done]), [
        ['vocab', 'plan.vocab.review', false],
        ['review', 'plan.review.due', false],
        ['practice', 'plan.practice.done', true],
        ['grammar', 'plan.grammar.next', false]
    ]);
    assert.equal(plan.items[3].lessonId, 'b');
    assert.equal(plan.done, 1);
    assert.equal(plan.total, 4);
});

test('with nothing due, vocabulary suggests new words and grammar revisits the weakest lesson', () => {
    const { DailyPlanCard } = makeContext();
    const plan = plain(DailyPlanCard._internals.buildPlan({
        vocab: { available: true, due: 0, fresh: 15, reviewedToday: 0 },
        review: { available: true, dueNow: 0, completedToday: 0 },
        practice: { available: false },
        grammar: {
            available: true,
            lessons: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
            progress: { a: { bestScore: 3, total: 3, completedAt: YESTERDAY }, b: { bestScore: 1, total: 3, completedAt: YESTERDAY } }
        }
    }, NOW));
    assert.deepEqual(plan.items.map((item) => item.key), ['plan.vocab.learn', 'plan.grammar.revisit']);
    assert.equal(plan.items[0].params.count, 15);
    assert.equal(plan.items[1].lessonId, 'b');
});

test('stored words are summarised without loading the vocabulary module', async () => {
    const words = [
        { word: 'a', lastReviewed: YESTERDAY, nextReview: YESTERDAY },
        { word: 'b', lastReviewed: TODAY, nextReview: new Date(2026, 11, 20).toISOString() },
        { word: 'c' }
    ];
    const context = makeContext({
        AppData: {
            vocab: { listWords: async () => ({ data: words }) },
            practice: {
                listReviewQueue: async () => ({ stats: { dueNow: 0, completedToday: 1 } }),
                list: async () => [{ completedAt: TODAY }, { completedAt: YESTERDAY }]
            }
        },
        localStorage: { getItem: () => null }
    });
    vm.runInContext(lessons, context);
    const facts = plain(await context.DailyPlanCard._internals.collectFacts(NOW));
    assert.deepEqual(facts.vocab, { available: true, due: 1, fresh: 1, reviewedToday: 1 });
    assert.deepEqual(facts.review, { available: true, dueNow: 0, completedToday: 1 });
    assert.deepEqual(facts.practice, { available: true, today: 1 });
    assert.equal(facts.grammar.available, true);
    const plan = context.DailyPlanCard._internals.buildPlan(facts, NOW);
    const html = context.DailyPlanCard._internals.renderPlan(plan);
    assert.match(html, /data-plan-action="open-grammar" data-lesson-id="present-simple-continuous"/);
    assert.match(html, /is-done/);
});

test('a source that fails is left out instead of breaking the card', async () => {
    const context = makeContext({
        AppData: { practice: { listReviewQueue: async () => { throw new Error('boom'); } } },
        localStorage: { getItem: () => null }
    });
    const facts = plain(await context.DailyPlanCard._internals.collectFacts(NOW));
    assert.equal(facts.review.available, false);
    assert.equal(facts.vocab.available, false);
    const plan = context.DailyPlanCard._internals.buildPlan(facts, NOW);
    assert.equal(plan.total, 0);
    assert.match(context.DailyPlanCard._internals.renderPlan(plan), /plan\.empty|Nothing to plan/);
});
