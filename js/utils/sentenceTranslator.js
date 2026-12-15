(function initSentenceTranslator(global) {
    'use strict';

    // Translates a phrase or sentence the learner highlighted, on request only.
    // It never translates a passage or a question by itself.
    //
    // 1. When the browser has a built-in on-device translator (Chrome's
    //    Translator API), the text is translated on the device and nothing is
    //    sent anywhere.
    // 2. Otherwise the popup offers a link to Google Translate. The text leaves
    //    the device only if the learner opens that link.

    const SOURCE_LANGUAGE = 'en';
    const MAX_LENGTH = 1000;
    const MIN_WORDS = 3;
    const translators = new Map();

    function cleanText(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function wordCount(text) {
        const clean = cleanText(text);
        return clean ? clean.split(' ').filter((part) => /[A-Za-z]/.test(part)).length : 0;
    }

    // Single words and two-word terms stay with the dictionary.
    function isPhrase(text) {
        return wordCount(text) >= MIN_WORDS;
    }

    function targetLanguage(locale) {
        return String(locale || '').toLowerCase().startsWith('zh') ? 'zh' : 'vi';
    }

    function activeTarget() {
        const i18n = global.AppI18n;
        return targetLanguage(i18n && typeof i18n.getLocale === 'function' ? i18n.getLocale() : 'vi-VN');
    }

    function limit(text) {
        const clean = cleanText(text);
        return clean.length > MAX_LENGTH ? clean.slice(0, MAX_LENGTH) : clean;
    }

    function googleTranslateUrl(text, target) {
        return 'https://translate.google.com/?sl=' + SOURCE_LANGUAGE
            + '&tl=' + encodeURIComponent(target || activeTarget())
            + '&text=' + encodeURIComponent(limit(text))
            + '&op=translate';
    }

    function hasOnDevice() {
        return !!(global.Translator && typeof global.Translator.create === 'function');
    }

    async function getTranslator(target) {
        if (translators.has(target)) return translators.get(target);
        const api = global.Translator;
        const options = { sourceLanguage: SOURCE_LANGUAGE, targetLanguage: target };
        if (typeof api.availability === 'function') {
            const availability = await api.availability(options);
            if (availability === 'unavailable') {
                const error = new Error('on-device translation unavailable for ' + target);
                error.code = 'unavailable';
                throw error;
            }
        }
        const pending = api.create(options);
        translators.set(target, pending);
        try {
            return await pending;
        } catch (error) {
            translators.delete(target);
            throw error;
        }
    }

    async function translate(text, target) {
        const source = limit(text);
        if (!source) return { text: '', engine: 'none' };
        if (!hasOnDevice()) {
            const error = new Error('no on-device translator');
            error.code = 'unavailable';
            throw error;
        }
        const language = target || activeTarget();
        const translator = await getTranslator(language);
        const result = await translator.translate(source);
        return { text: cleanText(result), engine: 'on-device', target: language };
    }

    global.SentenceTranslator = {
        isPhrase,
        hasOnDevice,
        translate,
        googleTranslateUrl,
        _internals: { wordCount, targetLanguage, limit, MAX_LENGTH, reset: () => translators.clear() }
    };
})(typeof window !== 'undefined' ? window : globalThis);
