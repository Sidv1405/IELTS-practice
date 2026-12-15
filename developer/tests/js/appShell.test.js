import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (file) => fs.readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
const shellSource = read('js/presentation/appShell.js');
const dashboardSource = read('js/components/atlasDashboard.js');
const indexHtml = read('index.html');

function classList(initial = []) {
    const set = new Set(initial);
    return {
        contains: (name) => set.has(name),
        toggle(name, force) {
            const on = force === undefined ? !set.has(name) : !!force;
            if (on) set.add(name); else set.delete(name);
            return on;
        },
        add: (name) => set.add(name),
        remove: (name) => set.delete(name),
        values: () => [...set]
    };
}

function loadShell({ stored = null, calls = [] } = {}) {
    const storage = new Map(stored ? [['atlas.shell.layout', stored]] : []);
    const layoutButtons = ['sidebar', 'classic'].map((layout) => {
        const attrs = new Map([['data-shell-layout', layout]]);
        return { getAttribute: (name) => attrs.get(name) ?? null, setAttribute: (name, value) => attrs.set(name, value), attrs };
    });
    const body = { classList: classList(['hero-body', 'app-shell']) };
    const document = {
        readyState: 'complete',
        body,
        listeners: {},
        addEventListener(type, fn) { this.listeners[type] = fn; },
        querySelectorAll: (selector) => (selector === '[data-shell-layout]' ? layoutButtons : []),
        querySelector: () => null,
        getElementById: () => null
    };
    const context = {
        console: { warn() {} },
        Promise,
        document,
        localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
        app: { currentView: 'overview', navigateToView: (view) => calls.push(['navigate', view]) },
        togglePracticeReviewMode: (on) => calls.push(['review', on]),
        isPracticeReviewModeEnabled: () => false
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(shellSource, context);
    return { context, body, storage, layoutButtons, calls };
}

test('the sidebar layout is the default and the classic choice is remembered', () => {
    const fresh = loadShell();
    assert.equal(fresh.context.AppShell.getLayout(), 'sidebar');
    assert.ok(fresh.body.classList.contains('app-shell'));
    assert.equal(fresh.layoutButtons[0].attrs.get('aria-pressed'), 'true');

    fresh.context.AppShell.setLayout('classic');
    assert.equal(fresh.storage.get('atlas.shell.layout'), 'classic');
    assert.ok(!fresh.body.classList.contains('app-shell'));
    assert.equal(fresh.layoutButtons[1].attrs.get('aria-pressed'), 'true');

    const returning = loadShell({ stored: 'classic' });
    assert.ok(!returning.body.classList.contains('app-shell'), 'a saved classic choice applies on load');
});

test('sidebar items reuse the existing entry points', async () => {
    const { context, calls } = loadShell();
    await context.AppShell.runAction('review');
    await context.AppShell.runAction('roadmap');
    await context.AppShell.runAction('history');
    assert.deepEqual(calls, [
        ['navigate', 'practice'], ['review', true],
        ['navigate', 'overview'],
        ['navigate', 'practice']
    ]);
});

test('the highlighted item follows the click while it matches the visible view', () => {
    const { context } = loadShell();
    const { currentEntry, state } = context.AppShell._internals;
    assert.equal(currentEntry('vocab'), 'action:vocab');
    assert.equal(currentEntry('practice'), 'view:practice');
    state.lastEntry = 'action:review';
    assert.equal(currentEntry('practice'), 'action:review');
    assert.equal(currentEntry('overview'), 'view:overview', 'a stale click does not stick to another view');
});

test('index.html keeps the original navigation and the upstream attribution inside the sidebar', () => {
    const aside = indexHtml.slice(indexHtml.indexOf('<aside class="app-sidebar"'), indexHtml.indexOf('</aside>'));
    assert.ok(aside.length > 0, 'sidebar exists');
    const nav = aside.slice(aside.indexOf('<nav class="main-nav'), aside.indexOf('</nav>'));
    for (const view of ['overview', 'browse', 'practice', 'more', 'settings']) {
        assert.match(nav, new RegExp(`class="nav-btn[^"]*"\\s+type="button"\\s+data-view="${view}"`), `${view} nav button kept`);
    }
    assert.ok(aside.includes('href="https://github.com/sallowayma-git/IELTS-practice"'), 'upstream link stays visible');
    assert.ok(aside.includes('data-i18n="header.distributionNotice"'), 'distribution notice stays visible');

    const { context } = loadShell();
    const actions = [...indexHtml.matchAll(/data-shell-action="([\w-]+)"/g)].map((match) => match[1]);
    const known = new Set([...Object.keys(context.AppShell._internals.ACTIONS), 'toggle-sidebar', 'close-sidebar']);
    assert.deepEqual(actions.filter((name) => !known.has(name)), []);
    assert.ok(indexHtml.includes('href="css/app-shell.css"'));
});

function loadDashboard() {
    const context = { console, Intl, Date, Math, Number, String };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(dashboardSource, context);
    return context.AtlasDashboard;
}

test('the dashboard draws six cards and shows placeholders for missing data', () => {
    const dashboard = loadDashboard();
    const container = { innerHTML: '' };
    dashboard.render(container, {}, new Date(2026, 11, 15, 9));
    const cards = [...container.innerHTML.matchAll(/data-atlas-card="(\w+)"/g)].map((match) => match[1]);
    assert.deepEqual(cards, ['target', 'streak', 'calendar', 'vocab', 'exam', 'skills']);
    assert.equal((container.innerHTML.match(/atlas-week__day/g) || []).length, 7);
    // December 2026 starts on a Tuesday: one blank cell, then 31 days.
    assert.equal((container.innerHTML.match(/atlas-calendar__day is-blank/g) || []).length, 1);
    assert.equal((container.innerHTML.match(/<li class="atlas-calendar__day[^"]*">\d+<\/li>/g) || []).length, 31);
    assert.ok(container.innerHTML.includes('is-unsupported" data-skill="writing"'));
    assert.ok(container.innerHTML.includes('is-unsupported" data-skill="speaking"'));
});

test('the dashboard marks practice days and counts down to the test', () => {
    const dashboard = loadDashboard();
    const container = { innerHTML: '' };
    const now = new Date(2026, 11, 15, 9);
    dashboard.render(container, {
        targetBand: 7,
        activeDays: ['2026-12-03', '2026-12-15'],
        streak: { days: 2, week: [{ key: '2026-12-14', active: true }, { key: '2026-12-15', active: true }] },
        examDate: '2027-01-10'
    }, now);
    assert.equal((container.innerHTML.match(/atlas-calendar__day is-active/g) || []).length, 2);
    assert.equal((container.innerHTML.match(/atlas-week__day is-active/g) || []).length, 2);
    assert.ok(container.innerHTML.includes('>7.0<'));
    assert.equal(dashboard._internals.daysUntil('2027-01-10', now), 26);
    assert.equal(dashboard._internals.daysUntil('not a date', now), null);
});

test('practice records give the streak, this month\'s days and an estimated band per skill', () => {
    const { summarizePractice } = loadDashboard()._internals;
    const now = new Date(2026, 11, 15, 9);
    const at = (day, hour = 10) => new Date(2026, 11, day, hour).toISOString();
    const summary = JSON.parse(JSON.stringify(summarizePractice([
        { type: 'reading', completedAt: at(15), totalQuestions: 40, correctAnswers: 30 },
        { type: 'reading', completedAt: at(14), totalQuestions: 13, correctAnswers: 13 },
        { type: 'listening-suite', completedAt: at(13), totalQuestions: 40, correctAnswers: 26 },
        { type: 'reading', completedAt: new Date(2026, 10, 30, 10).toISOString(), totalQuestions: 40, correctAnswers: 10 },
        { type: 'reading', completedAt: at(11), dataSource: 'demo', totalQuestions: 40, correctAnswers: 40 }
    ], now)));
    assert.equal(summary.streak.days, 3, '13, 14 and 15 December');
    assert.deepEqual(summary.activeDays, ['2026-12-11', '2026-12-13', '2026-12-14', '2026-12-15'],
        'without PracticeRecordSource loaded every record counts');
    assert.equal(summary.skills.listening.band, 6.5, '26 of 40');
    assert.equal(summary.skills.reading.count, 4);
});

test('the streak keeps counting until today has its first test', () => {
    const { streakDays } = loadDashboard()._internals;
    const now = new Date(2026, 11, 15, 9);
    assert.equal(streakDays({ '2026-12-14': true, '2026-12-13': true }, now), 2);
    assert.equal(streakDays({ '2026-12-13': true }, now), 0);
    assert.equal(streakDays({}, now), 0);
});

test('band estimates follow the 40-question conversion tables', () => {
    const { estimateBand } = loadDashboard()._internals;
    assert.equal(estimateBand('reading', 30 / 40), 7);
    assert.equal(estimateBand('listening', 30 / 40), 7);
    assert.equal(estimateBand('reading', 33 / 40), 7.5);
    assert.equal(estimateBand('listening', 33 / 40), 7.5);
    assert.equal(estimateBand('reading', 1), 9);
    assert.equal(estimateBand('writing', 1), null);
});

test('vocabulary words fall into the four memory buckets', () => {
    const { summarizeVocab } = loadDashboard()._internals;
    const now = new Date(2026, 11, 15, 9);
    const counts = JSON.parse(JSON.stringify(summarizeVocab([
        { word: 'a' },
        { word: 'b', lastReviewed: '2026-12-10', correctCount: 4 },
        { word: 'c', lastReviewed: '2026-12-14', correctCount: 1, nextReview: '2026-12-20' },
        { word: 'd', lastReviewed: '2026-12-01', correctCount: 1, nextReview: '2026-12-05' }
    ], now, 4)));
    assert.deepEqual(counts, { solid: 1, fuzzy: 1, shaky: 1, fresh: 1 });
});

test('the target band and test date are kept as one AppData goal', async () => {
    const saved = [];
    const context = {
        console, Intl, Date, Math, Number, String, Promise,
        AppData: { goals: {
            list: async () => saved.slice(),
            save: async (goal) => { saved.splice(0, saved.length, goal); return goal; }
        } }
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(dashboardSource, context);
    const { saveGoal } = context.AtlasDashboard._internals;
    await saveGoal({ targetBand: 7 });
    await saveGoal({ examDate: '2027-01-10' });
    await saveGoal({ targetBand: 12 });
    assert.equal(saved.length, 1);
    assert.equal(saved[0].id, 'ielts-plan');
    assert.equal(saved[0].targetBand, null, 'a band outside 4 to 9 is not kept');
    assert.equal(saved[0].examDate, '2027-01-10');
    const data = await context.AtlasDashboard.collect(new Date(2026, 11, 15, 9));
    assert.equal(data.examDate, '2027-01-10');
});
