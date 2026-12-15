/*
 * Embedded window host for the Capacitor (Android) shell.
 *
 * Android WebView inside Capacitor cannot open real pop-up windows, so every
 * window.open() call would replace the whole app page. Inside the native shell
 * this module replaces window.open() for same-origin pages: each "window" becomes
 * a full-screen iframe layer over index.html, and the iframe's contentWindow is
 * returned, so the existing host code (postMessage, .closed, .location, .focus,
 * opener/parent lookups) keeps working unchanged.
 *
 * In a normal browser (no native Capacitor shell) this module does nothing.
 */
(function (global) {
    'use strict';

    const LAYER_CLASS = 'embedded-window-layer';
    const BASE_Z_INDEX = 2147483000;
    const PATCH_INTERVAL_MS = 50;

    const layers = [];
    let nativeOpen = null;
    let installed = false;

    function ewT(key, fallback) {
        const i18n = global.AppI18n;
        if (i18n && typeof i18n.t === 'function') {
            return i18n.t(key, null, fallback);
        }
        return fallback;
    }

    function isNativeShell() {
        const capacitor = global.Capacitor;
        if (!capacitor || typeof capacitor.isNativePlatform !== 'function') {
            return false;
        }
        try {
            return capacitor.isNativePlatform() === true;
        } catch (_) {
            return false;
        }
    }

    function resolveTarget(rawUrl, baseHref) {
        const text = rawUrl == null ? '' : String(rawUrl).trim();
        if (!text || text === 'about:blank') {
            return { embed: true, url: '' };
        }
        let parsed = null;
        try {
            parsed = new URL(text, baseHref || global.location.href);
        } catch (_) {
            return { embed: false, url: text };
        }
        return { embed: parsed.origin === global.location.origin, url: parsed.href };
    }

    function normalizeName(rawName) {
        return typeof rawName === 'string' ? rawName.trim() : '';
    }

    function isReservedName(name) {
        return name.charAt(0) === '_' && name.toLowerCase() !== '_blank';
    }

    function findLayerByName(name) {
        if (!name || name.toLowerCase() === '_blank') {
            return null;
        }
        for (let index = layers.length - 1; index >= 0; index -= 1) {
            if (layers[index].name === name) {
                return layers[index];
            }
        }
        return null;
    }

    function restack() {
        layers.forEach((layer, index) => {
            layer.element.style.zIndex = String(BASE_Z_INDEX + index);
        });
    }

    function bringToFront(layer) {
        const index = layers.indexOf(layer);
        if (index === -1) {
            return;
        }
        layers.splice(index, 1);
        layers.push(layer);
        restack();
    }

    // Give every new document in the layer a close() that removes the layer and an
    // opener that points at the host, as a real pop-up window would have.
    function patchChildDocument(layer) {
        const childWindow = layer.frame.contentWindow;
        if (!childWindow) {
            return;
        }
        let childDocument = null;
        try {
            childDocument = childWindow.document;
        } catch (_) {
            return;
        }
        if (!childDocument || childDocument === layer.patchedDocument) {
            return;
        }
        layer.patchedDocument = childDocument;
        try {
            childWindow.close = function closeEmbeddedWindow() {
                closeLayer(layer);
            };
        } catch (_) { }
        try {
            childWindow.opener = global;
        } catch (_) { }
        try {
            childWindow.open = function openFromEmbeddedWindow(rawUrl, rawName, features) {
                const name = normalizeName(rawName);
                if (isReservedName(name)) {
                    // _self, _parent and _top all mean this layer, which acts as its own window.
                    const target = resolveTarget(rawUrl, childWindow.location.href);
                    if (target.embed) {
                        navigateLayer(layer, target.url);
                        return childWindow;
                    }
                    return nativeOpen ? nativeOpen.call(global, rawUrl, '_blank', features) : null;
                }
                const target = resolveTarget(rawUrl, childWindow.location.href);
                return open(target.url || rawUrl, rawName, features);
            };
        } catch (_) { }
    }

    function closeLayer(layer) {
        const index = layers.indexOf(layer);
        if (index === -1) {
            return false;
        }
        layers.splice(index, 1);
        if (layer.timer) {
            global.clearInterval(layer.timer);
            layer.timer = null;
        }
        const parent = layer.element.parentNode;
        if (parent) {
            parent.removeChild(layer.element);
        }
        restack();
        return true;
    }

    function requestClose(layer, options = {}) {
        if (options.confirm && typeof global.confirm === 'function') {
            const message = ewT('embeddedWindow.confirmClose', 'Close this page? Answers you have not submitted may be lost.');
            if (!global.confirm(message)) {
                return false;
            }
        }
        return closeLayer(layer);
    }

    function navigateLayer(layer, url) {
        if (!url) {
            return;
        }
        try {
            layer.frame.contentWindow.location.href = url;
        } catch (_) {
            layer.frame.src = url;
        }
    }

    function createLayer(url, name) {
        const doc = global.document;
        const element = doc.createElement('div');
        element.className = LAYER_CLASS;
        element.setAttribute('role', 'dialog');
        element.setAttribute('aria-modal', 'true');
        element.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;background:#ffffff;';

        const bar = doc.createElement('div');
        bar.className = LAYER_CLASS + '__bar';
        bar.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;padding:4px 8px;padding-top:calc(4px + env(safe-area-inset-top, 0px));border-bottom:1px solid rgba(0,0,0,0.12);background:#ffffff;';

        const closeButton = doc.createElement('button');
        closeButton.type = 'button';
        closeButton.className = LAYER_CLASS + '__close';
        closeButton.textContent = ewT('embeddedWindow.close', 'Close');
        closeButton.setAttribute('aria-label', ewT('embeddedWindow.close', 'Close'));
        closeButton.style.cssText = 'min-height:40px;padding:6px 16px;border:1px solid rgba(0,0,0,0.2);border-radius:8px;background:#f5f5f5;color:#222222;font-size:16px;';

        const frame = doc.createElement('iframe');
        frame.className = LAYER_CLASS + '__frame';
        if (name && name.toLowerCase() !== '_blank') {
            frame.name = name;
        }
        frame.setAttribute('title', ewT('embeddedWindow.title', 'Practice page'));
        frame.setAttribute('allow', 'autoplay; fullscreen');
        frame.style.cssText = 'flex:1 1 auto;width:100%;border:0;background:#ffffff;';
        if (url) {
            frame.src = url;
        }

        const layer = {
            name: name && name.toLowerCase() !== '_blank' ? name : '',
            element,
            frame,
            patchedDocument: null,
            timer: null
        };

        closeButton.addEventListener('click', () => {
            requestClose(layer);
        });
        frame.addEventListener('load', () => {
            patchChildDocument(layer);
        });

        bar.appendChild(closeButton);
        element.appendChild(bar);
        element.appendChild(frame);
        doc.body.appendChild(element);

        layers.push(layer);
        restack();
        patchChildDocument(layer);
        layer.timer = global.setInterval(() => {
            patchChildDocument(layer);
        }, PATCH_INTERVAL_MS);
        return layer;
    }

    function open(rawUrl, rawName, features) {
        const name = normalizeName(rawName);
        const target = resolveTarget(rawUrl);
        if (!target.embed || isReservedName(name) || !global.document || !global.document.body) {
            return nativeOpen ? nativeOpen.call(global, rawUrl, rawName, features) : null;
        }
        const existing = findLayerByName(name);
        if (existing) {
            navigateLayer(existing, target.url);
            bringToFront(existing);
            return existing.frame.contentWindow;
        }
        return createLayer(target.url, name).frame.contentWindow;
    }

    function handleBackButton(info) {
        const top = layers[layers.length - 1];
        if (top) {
            requestClose(top, { confirm: true });
            return;
        }
        // Registering a backButton listener turns off Capacitor's default, so keep it here.
        if (info && info.canGoBack && global.history && typeof global.history.back === 'function') {
            global.history.back();
            return;
        }
        const app = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.App;
        if (app && typeof app.exitApp === 'function') {
            app.exitApp();
        }
    }

    function installBackButton() {
        const app = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.App;
        if (!app || typeof app.addListener !== 'function') {
            return false;
        }
        try {
            app.addListener('backButton', handleBackButton);
            return true;
        } catch (_) {
            return false;
        }
    }

    function install() {
        if (installed) {
            return true;
        }
        if (!isNativeShell() || typeof global.open !== 'function') {
            return false;
        }
        nativeOpen = global.open;
        global.open = open;
        installBackButton();
        installed = true;
        return true;
    }

    global.EmbeddedWindowHost = Object.freeze({
        install,
        isActive: () => installed,
        count: () => layers.length,
        closeTop: () => {
            const top = layers[layers.length - 1];
            return top ? closeLayer(top) : false;
        },
        handleBackButton
    });

    install();
})(typeof window !== 'undefined' ? window : globalThis);
