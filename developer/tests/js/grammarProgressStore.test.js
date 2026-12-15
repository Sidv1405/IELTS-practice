import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../../../js/core/grammarProgressStore.js', import.meta.url), 'utf8');
const LEGACY = 'ielts-vi.grammar.progress';
const plain = (value) => JSON.parse(JSON.stringify(value));

function load({ legacy = null, stored = {}, failPatch = false, appData = true } = {}) {
    const local = new Map(legacy ? [[LEGACY, JSON.stringify(legacy)]] : []);
    const saved = plain(stored);
    const context = {
        console: { warn() {} },
        Promise,
        localStorage: {
            getItem: (key) => (local.has(key) ? local.get(key) : null),
            setItem: (key, value) => local.set(key, String(value)),
            removeItem: (key) => local.delete(key)
        }
    };
    if (appData) {
        context.AppData = {
            preferences: {
                getGrammarProgress: async () => plain(saved),
                patchGrammarProgress: async (patch) => {
                    if (failPatch) throw new Error('disk full');
                    Object.assign(saved, plain(patch));
                }
            }
        };
    }
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(source, context);
    return { store: context.GrammarProgressStore, local, saved };
}

test('Phase 3 results in localStorage move into AppData once and the old key is removed', async () => {
    const { store, local, saved } = load({
        legacy: { a: { bestScore: 3, total: 3, lastScore: 1, completedAt: '2026-12-15T01:00:00Z' } },
        stored: { a: { bestScore: 2, total: 3, lastScore: 2, completedAt: '2026-12-14T01:00:00Z' }, b: { bestScore: 1, total: 3, lastScore: 1, completedAt: '2026-12-13T01:00:00Z' } }
    });
    const progress = plain(await store.load());
    assert.deepEqual(progress.a, { bestScore: 3, total: 3, lastScore: 1, completedAt: '2026-12-15T01:00:00Z' });
    assert.equal(progress.b.bestScore, 1);
    assert.deepEqual(plain(saved), progress);
    assert.equal(local.has(LEGACY), false);
});

test('recording keeps the best score and the latest attempt', async () => {
    const { store, saved } = load();
    await store.load();
    await store.record('a', { correct: 3, total: 3, completedAt: '2026-12-15T01:00:00Z' });
    const entry = plain(await store.record('a', { correct: 1, total: 3, completedAt: '2026-12-15T02:00:00Z' }));
    assert.deepEqual(entry, { bestScore: 3, total: 3, lastScore: 1, completedAt: '2026-12-15T02:00:00Z' });
    assert.deepEqual(plain(saved.a), entry);
    assert.deepEqual(plain(store.get().a), entry);
});

test('a failed save keeps the attempt on the device for the next load', async () => {
    const { store, local } = load({ failPatch: true });
    await store.load();
    await store.record('a', { correct: 2, total: 3, completedAt: '2026-12-15T01:00:00Z' });
    assert.equal(JSON.parse(local.get(LEGACY)).a.bestScore, 2);
});

test('without AppData the store falls back to localStorage', async () => {
    const { store, local } = load({ appData: false });
    await store.load();
    await store.record('a', { correct: 2, total: 3 });
    assert.equal(JSON.parse(local.get(LEGACY)).a.lastScore, 2);
});
