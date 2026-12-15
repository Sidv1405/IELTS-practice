(function initOfflineSupport(global) {
    'use strict';

    // Registers sw.js so the app keeps working offline when it is hosted
    // (https, or http on localhost). Opened from disk (file://) the app is
    // already offline and has no service worker. Inside a Capacitor shell the
    // files ship with the app, so no worker is registered there either.

    var WORKER_URL = 'sw.js';
    var LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

    function serviceWorkerApi() {
        var nav = global.navigator;
        return nav && nav.serviceWorker && typeof nav.serviceWorker.register === 'function' ? nav.serviceWorker : null;
    }

    function eligible(location) {
        var loc = location || global.location;
        if (!loc || !serviceWorkerApi()) return false;
        if (global.Capacitor) return false;
        if (loc.protocol === 'https:') return true;
        return loc.protocol === 'http:' && LOCAL_HOSTS.indexOf(loc.hostname) !== -1;
    }

    function register() {
        if (!eligible()) return Promise.resolve(null);
        return serviceWorkerApi().register(WORKER_URL, { scope: './' }).catch(function () { return null; });
    }

    // Removes this app's worker and its cache, for troubleshooting.
    async function unregister() {
        var api = serviceWorkerApi();
        if (!api || typeof api.getRegistrations !== 'function') return false;
        var registrations = await api.getRegistrations();
        var removed = false;
        for (var i = 0; i < registrations.length; i += 1) {
            var active = registrations[i].active || registrations[i].waiting || registrations[i].installing;
            if (active && /\/sw\.js(\?|$)/.test(String(active.scriptURL || ''))) {
                removed = (await registrations[i].unregister()) || removed;
            }
        }
        if (global.caches && typeof global.caches.keys === 'function') {
            var names = await global.caches.keys();
            await Promise.all(names.filter(function (name) { return name.indexOf('ielts-atlas-offline-') === 0; })
                .map(function (name) { return global.caches.delete(name); }));
        }
        return removed;
    }

    function start() {
        if (!eligible()) return;
        var doc = global.document;
        if (doc && doc.readyState === 'complete') { register(); return; }
        if (typeof global.addEventListener === 'function') {
            global.addEventListener('load', function onLoad() { register(); }, { once: true });
        }
    }

    global.OfflineSupport = Object.freeze({ eligible: eligible, register: register, unregister: unregister });
    start();
})(typeof window !== 'undefined' ? window : globalThis);
