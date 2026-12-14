(function installDictionaryLoader(global) {
    'use strict';

    function dictLoadT(key, params, fallback) {
        const i18n = global && global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        const template = String(fallback == null ? key : fallback);
        if (!params || typeof params !== 'object') return template;
        return template.replace(/\{(\w+)\}/g, (match, name) => (params[name] !== undefined && params[name] !== null ? String(params[name]) : match));
    }

    // Capture the bundle URL while it is executing: reader HTML may live under
    // a nested directory or file://, and document.currentScript is null later.
    const source = document.currentScript && document.currentScript.src;
    const root = source ? new URL('../../', source) : new URL('./', document.baseURI);
    const version = source ? new URL(source).searchParams.get('v') : null;
    let pending = null;
    function load(path, available, optional) {
        if (available()) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            const url = new URL(path, root);
            if (version) url.searchParams.set('v', version);
            script.src = url.href;
            script.onload = () => resolve();
            script.onerror = () => {
                script.remove();
                // Optional sources (the Vietnamese dictionaries) must never
                // block the base dictionary from opening.
                if (optional) resolve();
                else reject(new Error(dictLoadT('dict.err.loadFailed', null, '词典加载失败，请重试')));
            };
            document.head.appendChild(script);
        });
    }
    global.ensureReadingDictionary = function () {
        if (global.DictionaryService) return Promise.resolve(global.DictionaryService);
        if (!pending) pending = (async () => {
            await load('assets/wordlists/ielts_core.bundle.js', () => !!global.__EMBEDDED_WORDLISTS__?.ielts_core);
            await load('assets/wordlists/ecdict_reading.bundle.js', () => !!global.__LOCAL_DICTIONARIES__?.ecdict);
            await load('assets/wordlists/hnd_anhviet_reading.bundle.js', () => !!global.__LOCAL_DICTIONARIES__?.hnd_anhviet, true);
            await load('assets/wordlists/wiktionary_vi_reading.bundle.js', () => !!global.__LOCAL_DICTIONARIES__?.wiktionary_vi, true);
            await load('js/bundles/dictionary.bundle.js', () => !!global.DictionaryService);
            if (!global.DictionaryService) throw new Error(dictLoadT('dict.err.notReady', null, '词典未就绪，请重试'));
            return global.DictionaryService;
        })().catch(error => { pending = null; throw error; });
        return pending;
    };
})(typeof window !== 'undefined' ? window : globalThis);
