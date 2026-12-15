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
        { word: 'a', lastReviewed: YESTERDAY, nextReview: YESTERDAY, correctCount: 1 },
        { word: 'b', lastReviewed: TODAY, nextReview: new Date(2026, 11, 20).toISOString(), correctCount: 4 },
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
    assert.deepEqual(facts.vocab, {
        available: true, due: 1, fresh: 1, reviewedToday: 1,
        total: 3, learned: 2, mastered: 1, days: ['2026-12-14', '2026-12-15']
    });
    assert.deepEqual(facts.review, { available: true, dueNow: 0, completedToday: 1 });
    assert.deepEqual(facts.practice, { available: true, today: 1, thisWeek: 2, lastWeek: 0, days: ['2026-12-14', '2026-12-15'] });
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

test('the progress summary counts mastered words, grammar tried and tests per week', () => {
    const { DailyPlanCard } = makeContext();
    const EIGHT_DAYS_AGO = new Date(2026, 11, 7, 9, 0, 0).toISOString();
    const progress = plain(DailyPlanCard._internals.buildProgress({
        vocab: { available: true, total: 50, learned: 20, mastered: 5, days: ['2026-12-13'] },
        practice: { available: true, thisWeek: 3, lastWeek: 1, days: ['2026-12-15'] },
        grammar: {
            available: true,
            lessons: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }],
            progress: {
                a: { bestScore: 3, total: 3, completedAt: YESTERDAY },
                b: { bestScore: 1, total: 2, completedAt: EIGHT_DAYS_AGO }
            }
        }
    }, NOW));
    assert.deepEqual(progress.tiles.map((tile) => [tile.kind, tile.value]), [
        ['vocab', '5/50'], ['grammar', '2/3'], ['practice', '3']
    ]);
    assert.equal(progress.tiles[0].params.count, 15);
    assert.equal(progress.tiles[1].params.percent, 75);
    assert.equal(progress.tiles[2].params.count, 1);
    assert.equal(progress.week.length, 7);
    assert.equal(progress.week[6].key, '2026-12-15');
    assert.equal(progress.week[6].today, true);
    assert.deepEqual(progress.week.filter((day) => day.active).map((day) => day.key), ['2026-12-13', '2026-12-14', '2026-12-15']);
    assert.equal(progress.activeCount, 3);

    const html = DailyPlanCard._internals.renderProgress(progress);
    assert.match(html, /data-plan-action="open-records"/);
    assert.equal((html.match(/daily-dash-day is-active/g) || []).length, 3);
});

test('the progress summary is left out when nothing has been learned yet', () => {
    const { DailyPlanCard } = makeContext();
    const progress = DailyPlanCard._internals.buildProgress({
        vocab: { available: true, total: 0, learned: 0, mastered: 0, days: [] },
        practice: { available: false },
        grammar: { available: false }
    }, NOW);
    assert.equal(progress.tiles.length, 0);
    assert.equal(DailyPlanCard._internals.renderProgress(progress), '');
    const grammarOnly = plain(DailyPlanCard._internals.buildProgress({
        grammar: { available: true, lessons: [{ id: 'a', title: 'A' }], progress: {} }
    }, NOW));
    assert.deepEqual(grammarOnly.tiles.map((tile) => [tile.value, tile.meta]), [['0/1', 'dash.grammar.metaEmpty']]);
});

test('week windows cross month boundaries in local time', () => {
    const { DailyPlanCard } = makeContext();
    assert.deepEqual(plain(DailyPlanCard._internals.recentDayKeys(new Date(2027, 0, 2, 8), 4)),
        ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});
