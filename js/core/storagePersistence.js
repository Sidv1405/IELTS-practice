(function initStoragePersistence(global) {
    'use strict';

    // Asks the browser to keep this app's IndexedDB data instead of clearing it
    // when the device runs low on space. Chromium decides on its own without a
    // prompt; Firefox may show a prompt, so the request is made only once and
    // the outcome is kept in AppData preferences. Learner data never depends on
    // the answer: it only lowers the chance of the browser evicting it.

    function storageApi() {
        var nav = global.navigator;
        return nav && nav.storage ? nav.storage : null;
    }

    function supported() {
        var storage = storageApi();
        return !!(storage && typeof storage.persist === 'function' && typeof storage.persisted === 'function');
    }

    function preferences() {
        var appData = global.AppData;
        return appData && appData.preferences
            && typeof appData.preferences.getStoragePersistence === 'function'
            && typeof appData.preferences.setStoragePersistence === 'function'
            ? appData.preferences : null;
    }

    async function persisted() {
        if (!supported()) return false;
        try { return (await storageApi().persisted()) === true; } catch (_) { return false; }
    }

    // { supported, persisted, usage, quota } for settings or diagnostics.
    async function status() {
        var result = { supported: supported(), persisted: await persisted(), usage: null, quota: null };
        var storage = storageApi();
        if (storage && typeof storage.estimate === 'function') {
            try {
                var estimate = await storage.estimate();
                result.usage = Number.isFinite(estimate && estimate.usage) ? estimate.usage : null;
                result.quota = Number.isFinite(estimate && estimate.quota) ? estimate.quota : null;
            } catch (_) { /* estimate is informational only */ }
        }
        return result;
    }

    var pending = null;

    // Requests persistence at most once per profile. Returns the current state.
    // Calls made while a request is running share that request.
    function ensure(options) {
        if (pending) return pending;
        pending = request(options).finally(function () { pending = null; });
        return pending;
    }

    async function request(options) {
        var force = !!(options && options.force);
        if (!supported()) return { supported: false, persisted: false, asked: false };
        if (await persisted()) return { supported: true, persisted: true, asked: false };
        var prefs = preferences();
        var previous = {};
        if (prefs) {
            try { previous = (await prefs.getStoragePersistence()) || {}; } catch (_) { previous = {}; }
        }
        if (previous.askedAt && !force) return { supported: true, persisted: false, asked: false };
        var granted = false;
        try { granted = (await storageApi().persist()) === true; } catch (_) { granted = false; }
        if (prefs) {
            try {
                await prefs.setStoragePersistence({ askedAt: new Date().toISOString(), persisted: granted });
            } catch (_) { /* a failed note only means the request may be made again */ }
        }
        return { supported: true, persisted: granted, asked: true };
    }

    function start() {
        var appData = global.AppData;
        if (!supported() || !appData || !appData.ready || typeof appData.ready.then !== 'function') return null;
        return appData.ready.then(function () { return ensure(); }).catch(function () { return null; });
    }

    global.StoragePersistence = Object.freeze({ supported: supported, persisted: persisted, status: status, ensure: ensure, start: start });
    start();
})(typeof window !== 'undefined' ? window : globalThis);
