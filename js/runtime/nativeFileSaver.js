/*
 * File saving for the Capacitor (Android) shell.
 *
 * The app saves exports and backups by clicking an <a download> link that points
 * at a blob: or data: URL. Android WebView in Capacitor ignores such downloads, so
 * inside the native shell this module catches those clicks, writes the file to the
 * app's cache folder with the Filesystem plugin and opens the Android share sheet
 * (Share plugin), where the learner can save it to Files or Drive or send it on.
 *
 * In a normal browser this module does nothing and downloads work as before.
 */
(function (global) {
    'use strict';

    const EXPORT_FOLDER = 'exports';
    const BLOB_KEEP_MS = 60000;

    const blobsByUrl = new Map();
    let installed = false;

    function fsT(key, params, fallback) {
        const i18n = global.AppI18n;
        if (i18n && typeof i18n.t === 'function') {
            return i18n.t(key, params, fallback);
        }
        return String(fallback).replace(/\{(\w+)\}/g, (match, name) => (
            params && params[name] != null ? String(params[name]) : match
        ));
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

    function getPlugins() {
        const plugins = global.Capacitor && global.Capacitor.Plugins;
        const filesystem = plugins && plugins.Filesystem;
        const share = plugins && plugins.Share;
        if (!filesystem || typeof filesystem.writeFile !== 'function'
            || !share || typeof share.share !== 'function') {
            return null;
        }
        return { filesystem, share };
    }

    function notify(message, type) {
        if (typeof global.showMessage === 'function') {
            try {
                global.showMessage(message, type);
                return;
            } catch (_) { }
        }
        if (global.console && typeof global.console.warn === 'function') {
            global.console.warn('[NativeFileSaver]', message);
        }
    }

    function safeFileName(rawName) {
        const base = String(rawName == null ? '' : rawName)
            .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
        return base && base !== '.' && base !== '..' ? base.slice(0, 180) : 'download';
    }

    async function blobToBase64(blob) {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const chunkSize = 0x8000;
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += chunkSize) {
            binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunkSize));
        }
        return global.btoa(binary);
    }

    function isShareCancel(error) {
        const message = error && (error.message || error.errorMessage || String(error));
        return typeof message === 'string' && /cancel/i.test(message);
    }

    async function save(blob, rawName) {
        const plugins = getPlugins();
        if (!plugins) {
            notify(fsT('fileSave.unavailable', null, 'This app cannot save files on this device yet.'), 'error');
            return false;
        }
        const filename = safeFileName(rawName);
        try {
            const data = await blobToBase64(blob);
            const written = await plugins.filesystem.writeFile({
                path: EXPORT_FOLDER + '/' + filename,
                data,
                directory: 'CACHE',
                recursive: true
            });
            const uri = written && written.uri;
            if (!uri) {
                throw new Error('no_file_uri');
            }
            try {
                await plugins.share.share({
                    title: filename,
                    files: [uri],
                    dialogTitle: fsT('fileSave.shareTitle', { filename }, 'Save or share {filename}')
                });
            } catch (error) {
                if (!isShareCancel(error)) {
                    throw error;
                }
            }
            return true;
        } catch (error) {
            notify(fsT('fileSave.failed', { filename }, 'Could not save {filename}.'), 'error');
            if (global.console && typeof global.console.error === 'function') {
                global.console.error('[NativeFileSaver]', error);
            }
            return false;
        }
    }

    function isDownloadLink(anchor) {
        if (!anchor || typeof anchor.getAttribute !== 'function') {
            return false;
        }
        if (typeof anchor.hasAttribute === 'function' && !anchor.hasAttribute('download')) {
            return false;
        }
        return /^(blob|data):/i.test(String(anchor.href || ''));
    }

    async function readLinkBlob(href) {
        const known = blobsByUrl.get(href);
        if (known) {
            return known;
        }
        const response = await global.fetch(href);
        return response.blob();
    }

    function saveFromLink(anchor) {
        const href = String(anchor.href);
        const name = anchor.getAttribute('download') || anchor.download || 'download';
        return readLinkBlob(href)
            .then((blob) => save(blob, name))
            .catch((error) => {
                notify(fsT('fileSave.failed', { filename: safeFileName(name) }, 'Could not save {filename}.'), 'error');
                if (global.console && typeof global.console.error === 'function') {
                    global.console.error('[NativeFileSaver]', error);
                }
                return false;
            });
    }

    // Callers often revoke the blob URL right after click(), before an async save
    // could read it, so keep the Blob itself for a short while.
    function trackObjectUrls() {
        const urlApi = global.URL;
        if (!urlApi || typeof urlApi.createObjectURL !== 'function') {
            return;
        }
        const originalCreate = urlApi.createObjectURL;
        const originalRevoke = urlApi.revokeObjectURL;
        urlApi.createObjectURL = function createTrackedObjectURL(object) {
            const url = originalCreate.call(urlApi, object);
            if (global.Blob && object instanceof global.Blob) {
                blobsByUrl.set(url, object);
            }
            return url;
        };
        urlApi.revokeObjectURL = function revokeTrackedObjectURL(url) {
            if (typeof originalRevoke === 'function') {
                originalRevoke.call(urlApi, url);
            }
            const blob = blobsByUrl.get(url);
            if (blob) {
                global.setTimeout(() => {
                    if (blobsByUrl.get(url) === blob) {
                        blobsByUrl.delete(url);
                    }
                }, BLOB_KEEP_MS);
            }
        };
    }

    function interceptLinkClicks() {
        const anchorProto = global.HTMLAnchorElement && global.HTMLAnchorElement.prototype;
        if (anchorProto) {
            const originalClick = anchorProto.click;
            anchorProto.click = function clickDownloadAware() {
                if (isDownloadLink(this)) {
                    saveFromLink(this);
                    return;
                }
                return originalClick.call(this);
            };
        }
        if (global.document && typeof global.document.addEventListener === 'function') {
            global.document.addEventListener('click', (event) => {
                const target = event && event.target;
                const anchor = target && typeof target.closest === 'function' ? target.closest('a[download]') : null;
                if (anchor && isDownloadLink(anchor)) {
                    event.preventDefault();
                    saveFromLink(anchor);
                }
            }, true);
        }
    }

    function install() {
        if (installed) {
            return true;
        }
        if (!isNativeShell()) {
            return false;
        }
        trackObjectUrls();
        interceptLinkClicks();
        installed = true;
        return true;
    }

    global.NativeFileSaver = Object.freeze({
        install,
        isActive: () => installed,
        save
    });

    install();
})(typeof window !== 'undefined' ? window : globalThis);
