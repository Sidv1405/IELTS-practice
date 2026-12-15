/* IELTS Atlas offline cache (Phase 4, Vietnamese fork).
 *
 * Only registered when the app is served over https or from localhost (see
 * js/core/offlineSupport.js). Opening index.html from disk (file://) is already
 * fully offline and never uses this worker.
 *
 * Strategy: network first for every same-origin GET, so an online user always
 * gets the current files and never a mix of versions. Each successful response
 * is copied into the cache, and when the network fails the cached copy is used.
 * Audio, video and range requests go straight to the network.
 * No learner data passes through here: it lives in IndexedDB.
 */
'use strict';

const CACHE_NAME = 'ielts-atlas-offline-v1';
const CACHE_PREFIX = 'ielts-atlas-offline-';
const CORE_FILES = [
    './',
    './index.html',
    './css/main.css',
    './js/bundles/runtime-entry.bundle.js',
    './js/bundles/core-foundation.bundle.js',
    './js/bundles/ui-shell.bundle.js',
    './js/bundles/legacy-app.bundle.js'
];

function cacheable(request) {
    if (request.method !== 'GET') return false;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return false;
    if (request.headers.has('range')) return false;
    if (request.destination === 'audio' || request.destination === 'video') return false;
    return true;
}

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_NAME)
        .then((cache) => Promise.allSettled(CORE_FILES.map((file) => cache.add(new Request(file, { cache: 'reload' })))))
        .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys()
        .then((names) => Promise.all(names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name))))
        .then(() => self.clients.claim()));
});

async function networkFirst(request) {
    const cache = await caches.open(CACHE_NAME);
    try {
        // Ask the server every time: local servers such as python http.server
        // send no cache headers, so the browser could otherwise reuse an old
        // bundle after an update. An unchanged file costs a short 304.
        // A navigation request cannot be copied with new options, so fetch
        // its URL instead.
        const response = request.mode === 'navigate'
            ? await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' })
            : await fetch(request, { cache: 'no-cache' });
        if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone()).catch(() => {});
        }
        return response;
    } catch (error) {
        const cached = await cache.match(request)
            || (request.mode === 'navigate' ? await cache.match(request, { ignoreSearch: true }) : undefined);
        if (cached) return cached;
        throw error;
    }
}

self.addEventListener('fetch', (event) => {
    if (!cacheable(event.request)) return;
    event.respondWith(networkFirst(event.request));
});
