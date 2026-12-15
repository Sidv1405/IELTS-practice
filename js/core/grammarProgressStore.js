(function initGrammarProgressStore(global) {
    'use strict';

    // Grammar lesson results, stored with the rest of the learner's data
    // (AppData preferences in IndexedDB), so they are part of backups and
    // survive upgrades. Phase 3 kept them in localStorage under LEGACY_KEY;
    // load() moves those entries over once and then removes the old key.
    // Without AppData (tests, a broken store) it falls back to localStorage.

    var LEGACY_KEY = 'ielts-vi.grammar.progress';

    var cache = {};
    var loading = null;

    function asObject(value) {
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    }

    function time(value) {
        var stamp = Date.parse(value || '');
        return Number.isNaN(stamp) ? 0 : stamp;
    }

    // Keeps the best score ever reached and the latest attempt's details.
    function mergeEntry(a, b) {
        if (!a) return b ? Object.assign({}, b) : null;
        if (!b) return Object.assign({}, a);
        var latest = time(b.completedAt) >= time(a.completedAt) ? b : a;
        return {
            bestScore: Math.max(Number(a.bestScore) || 0, Number(b.bestScore) || 0),
            total: Number(latest.total) || Number(a.total) || Number(b.total) || 0,
            lastScore: Number(latest.lastScore) || 0,
            completedAt: latest.completedAt || a.completedAt || b.completedAt || null
        };
    }

    function mergeAll(base, extra) {
        var result = {};
        var ids = Object.keys(asObject(base)).concat(Object.keys(asObject(extra)));
        ids.forEach(function (id) {
            if (result[id]) return;
            var merged = mergeEntry(asObject(base)[id], asObject(extra)[id]);
            if (merged) result[id] = merged;
        });
        return result;
    }

    function readLegacy() {
        try {
            var raw = global.localStorage && global.localStorage.getItem(LEGACY_KEY);
            return raw ? asObject(JSON.parse(raw)) : {};
        } catch (_) {
            return {};
        }
    }

    function writeLegacy(progress) {
        try {
            if (global.localStorage) global.localStorage.setItem(LEGACY_KEY, JSON.stringify(progress));
            return true;
        } catch (_) {
            return false;
        }
    }

    function removeLegacy() {
        try {
            if (global.localStorage) global.localStorage.removeItem(LEGACY_KEY);
        } catch (_) { /* ignore */ }
    }

    function preferencesApi() {
        var prefs = global.AppData && global.AppData.preferences;
        return prefs && typeof prefs.getGrammarProgress === 'function' && typeof prefs.patchGrammarProgress === 'function'
            ? prefs
            : null;
    }

    function load(options) {
        options = options || {};
        if (loading && !options.force) return loading;
        var prefs = preferencesApi();
        if (!prefs) {
            // Not cached: AppData may become available later.
            cache = mergeAll(cache, readLegacy());
            return Promise.resolve(cache);
        }
        loading = Promise.resolve(prefs.getGrammarProgress()).then(function (stored) {
            var legacy = readLegacy();
            var merged = mergeAll(stored, legacy);
            cache = merged;
            if (!Object.keys(legacy).length) return cache;
            return Promise.resolve(prefs.patchGrammarProgress(merged)).then(function () {
                removeLegacy();
                return cache;
            });
        }).catch(function (error) {
            if (global.console && typeof global.console.warn === 'function') {
                global.console.warn('[GrammarProgress] 读取失败，使用本地副本:', error);
            }
            cache = mergeAll(cache, readLegacy());
            loading = null;
            return cache;
        });
        return loading;
    }

    function get() {
        return JSON.parse(JSON.stringify(cache));
    }

    // Records one quiz attempt and returns the merged entry.
    function record(lessonId, attempt) {
        var id = String(lessonId || '');
        if (!id) return Promise.resolve(null);
        var entry = mergeEntry(cache[id], {
            bestScore: Number(attempt && attempt.correct) || 0,
            total: Number(attempt && attempt.total) || 0,
            lastScore: Number(attempt && attempt.correct) || 0,
            completedAt: (attempt && attempt.completedAt) || new Date().toISOString()
        });
        cache[id] = entry;
        var prefs = preferencesApi();
        var patch = {};
        patch[id] = entry;
        if (!prefs) {
            writeLegacy(cache);
            return Promise.resolve(entry);
        }
        return Promise.resolve(prefs.patchGrammarProgress(patch)).then(function () {
            return entry;
        }).catch(function (error) {
            // Keep the attempt on this device so it is not lost; load() moves it later.
            writeLegacy(mergeAll(readLegacy(), patch));
            if (global.console && typeof global.console.warn === 'function') {
                global.console.warn('[GrammarProgress] 保存失败，已暂存本地:', error);
            }
            return entry;
        });
    }

    global.GrammarProgressStore = {
        load: load,
        get: get,
        record: record,
        LEGACY_KEY: LEGACY_KEY,
        _internals: { mergeEntry: mergeEntry, mergeAll: mergeAll, reset: function () { cache = {}; loading = null; } }
    };
})(typeof window !== 'undefined' ? window : globalThis);
