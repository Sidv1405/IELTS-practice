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
