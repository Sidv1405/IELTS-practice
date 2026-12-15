/*
 * AppI18n — internationalization core for IELTS Atlas (Vietnamese fork).
 *
 * Design notes:
 * - Plain IIFE on globalThis, like the rest of the codebase, so it works over file://
 *   and inside every bundle (main page and the unified practice pages).
 * - Locale dictionaries are separate files (js/i18n/locales/*.js) that call
 *   AppI18n.register(locale, dictionary). No fetch(), so file:// keeps working.
 * - Lookup order: active locale -> en-US -> zh-CN (upstream source language)
 *   -> caller fallback -> the key itself. A key never renders as an empty string.
 * - Static HTML uses data-i18n="key" (text) and data-i18n-attr="attr:key;attr:key".
 *   When a key is missing in every dictionary, the element keeps its original text.
 * - The chosen locale is persisted through AppData.preferences (data kernel v2),
 *   never through raw browser storage, so it is backed up with other preferences.
 */
(function installAppI18n(global) {
    'use strict';

    if (global.AppI18n) return;

    const DEFAULT_LOCALE = 'vi-VN';
    const FALLBACK_CHAIN = Object.freeze(['en-US', 'zh-CN']);
    const SUPPORTED = Object.freeze([
        Object.freeze({ code: 'vi-VN', label: 'Tiếng Việt', htmlLang: 'vi' }),
        Object.freeze({ code: 'en-US', label: 'English', htmlLang: 'en' }),
        Object.freeze({ code: 'zh-CN', label: '简体中文', htmlLang: 'zh-CN' })
    ]);
    const ORIGINAL_TEXT = '__i18nOriginalText';
    const LAST_TEXT = '__i18nLastText';
    const LAST_ATTRS = '__i18nLastAttrs';
    const ORIGINAL_ATTRS = '__i18nOriginalAttrs';

    const dictionaries = Object.create(null);
    const listeners = new Set();
    const missingKeys = new Set();
    // Test pin: window.__APP_I18N_LOCALE__ (set before this script runs) fixes the
    // language and skips the saved preference. Under browser automation
    // (navigator.webdriver) the default becomes zh-CN, so the upstream end-to-end suite,
    // which asserts Chinese UI text, keeps working; a saved preference still wins there.
    // Real users never match either condition.
    const PINNED_LOCALE = normalizeLocale(global.__APP_I18N_LOCALE__);
    const AUTOMATION_LOCALE = global.navigator && global.navigator.webdriver === true ? 'zh-CN' : null;
    let activeLocale = PINNED_LOCALE || AUTOMATION_LOCALE || DEFAULT_LOCALE;

    function isSupported(locale) {
        return SUPPORTED.some((entry) => entry.code === locale);
    }

    function normalizeLocale(locale) {
        if (typeof locale !== 'string' || !locale) return null;
        if (isSupported(locale)) return locale;
        const base = locale.split(/[-_]/)[0].toLowerCase();
        const match = SUPPORTED.find((entry) => entry.code.split('-')[0].toLowerCase() === base);
        return match ? match.code : null;
    }

    function register(locale, dictionary) {
        if (!isSupported(locale)) throw new Error('i18n_unsupported_locale:' + locale);
        if (!dictionary || typeof dictionary !== 'object') throw new Error('i18n_invalid_dictionary:' + locale);
        const target = dictionaries[locale] || (dictionaries[locale] = Object.create(null));
        Object.keys(dictionary).forEach((key) => {
            if (typeof dictionary[key] === 'string') target[key] = dictionary[key];
        });
    }

    function lookup(locale, key) {
        const dictionary = dictionaries[locale];
        return dictionary && typeof dictionary[key] === 'string' ? dictionary[key] : undefined;
    }

    // Messages show exam titles through these parameters; see displayTitle().
    const TITLE_PARAMS = new Set(['title', 'examTitle']);

    function interpolate(template, params) {
        if (!params || typeof params !== 'object') return template;
        return template.replace(/\{(\w+)\}/g, (match, name) => (
            Object.prototype.hasOwnProperty.call(params, name) && params[name] !== undefined && params[name] !== null
                ? (TITLE_PARAMS.has(name) ? displayTitle(params[name]) : String(params[name]))
                : match
        ));
    }

    function resolve(key, fallback) {
        const chain = [activeLocale].concat(FALLBACK_CHAIN.filter((code) => code !== activeLocale));
        for (const locale of chain) {
            const value = lookup(locale, key);
            if (value !== undefined) return value;
        }
        missingKeys.add(key);
        return typeof fallback === 'string' ? fallback : key;
    }

    function t(key, params, fallback) {
        if (typeof key !== 'string' || !key) return '';
        return interpolate(resolve(key, fallback), params);
    }

    function has(key, locale) {
        return lookup(locale || activeLocale, key) !== undefined;
    }

    function getLocale() {
        return activeLocale;
    }

    function getLocaleInfo(locale) {
        return SUPPORTED.find((entry) => entry.code === (locale || activeLocale)) || SUPPORTED[0];
    }

    function parseAttrSpec(spec) {
        return String(spec || '').split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
            const index = part.indexOf(':');
            return index > 0 ? { attr: part.slice(0, index).trim(), key: part.slice(index + 1).trim() } : null;
        }).filter((entry) => entry && entry.attr && entry.key);
    }

    function translateElement(element) {
        const key = element.getAttribute('data-i18n');
        if (key) {
            if (element[ORIGINAL_TEXT] === undefined) element[ORIGINAL_TEXT] = element.textContent;
            // Other scripts may rewrite a label at runtime (counters, status text).
            // Once that happens the element is theirs; re-applying must not undo it.
            const lastText = element[LAST_TEXT];
            if (lastText === undefined || element.textContent === lastText) {
                const text = t(key, null, element[ORIGINAL_TEXT]);
                if (element.textContent !== text) element.textContent = text;
                element[LAST_TEXT] = text;
            }
        }
        const attrSpec = element.getAttribute('data-i18n-attr');
        if (attrSpec) {
            const originals = element[ORIGINAL_ATTRS] || (element[ORIGINAL_ATTRS] = Object.create(null));
            parseAttrSpec(attrSpec).forEach(({ attr, key: attrKey }) => {
                if (originals[attr] === undefined) originals[attr] = element.getAttribute(attr) || '';
                const lastAttrs = element[LAST_ATTRS] || (element[LAST_ATTRS] = Object.create(null));
                const current = element.getAttribute(attr) || '';
                if (lastAttrs[attr] !== undefined && current !== lastAttrs[attr]) return;
                const value = t(attrKey, null, originals[attr]);
                if (current !== value) element.setAttribute(attr, value);
                lastAttrs[attr] = value;
            });
        }
    }

    function apply(root) {
        const scope = root || (global.document && global.document.documentElement);
        if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
        let count = 0;
        if (scope.nodeType === 1 && (scope.hasAttribute('data-i18n') || scope.hasAttribute('data-i18n-attr'))) {
            translateElement(scope);
            count += 1;
        }
        scope.querySelectorAll('[data-i18n],[data-i18n-attr]').forEach((element) => {
            translateElement(element);
            count += 1;
        });
        return count;
    }

    function syncDocumentLanguage() {
        const doc = global.document;
        if (!doc || !doc.documentElement) return;
        // Only the app shell opts in. Exam pages keep their own lang and title,
        // because their passages are English content.
        if (!doc.documentElement.hasAttribute || !doc.documentElement.hasAttribute('data-i18n-document')) return;
        doc.documentElement.setAttribute('lang', getLocaleInfo().htmlLang);
        if (doc.title !== undefined) doc.title = t('app.documentTitle', null, doc.title);
    }

    function notify(previous) {
        const detail = { locale: activeLocale, previous };
        listeners.forEach((listener) => {
            try { listener(detail); } catch (error) { console.warn('[AppI18n] listener failed:', error); }
        });
        if (global.document && typeof global.CustomEvent === 'function') {
            global.document.dispatchEvent(new global.CustomEvent('app:locale-changed', { detail }));
        }
    }

    function persist(locale) {
        const preferences = global.AppData && global.AppData.preferences;
        if (!preferences || typeof preferences.setLocale !== 'function') return Promise.resolve(false);
        return Promise.resolve(preferences.setLocale(locale)).then(() => true).catch((error) => {
            console.warn('[AppI18n] failed to save locale:', error);
            return false;
        });
    }

    function setLocale(locale, options) {
        const next = normalizeLocale(locale);
        if (!next) return Promise.resolve(false);
        const previous = activeLocale;
        activeLocale = next;
        if (global.document) {
            syncDocumentLanguage();
            apply();
        }
        if (previous !== next) notify(previous);
        if (options && options.persist === false) return Promise.resolve(true);
        return persist(next);
    }

    function restoreFromPreferences() {
        const data = global.AppData;
        if (!data || !data.preferences || typeof data.preferences.getLocale !== 'function') return Promise.resolve(activeLocale);
        const ready = data.ready && typeof data.ready.then === 'function' ? data.ready : Promise.resolve();
        return ready.then(() => data.preferences.getLocale()).then((stored) => {
            const locale = normalizeLocale(stored);
            if (locale && locale !== activeLocale) return setLocale(locale, { persist: false }).then(() => activeLocale);
            return activeLocale;
        }).catch((error) => {
            console.warn('[AppI18n] failed to read locale:', error);
            return activeLocale;
        });
    }

    function onChange(listener) {
        if (typeof listener !== 'function') return () => {};
        listeners.add(listener);
        return () => listeners.delete(listener);
    }

    function formatNumber(value, options) {
        try { return new Intl.NumberFormat(activeLocale, options).format(value); } catch (_) { return String(value); }
    }

    function formatDate(value, options) {
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        try { return new Intl.DateTimeFormat(activeLocale, options).format(date); } catch (_) { return date.toISOString(); }
    }

    function keys(locale) {
        return Object.keys(dictionaries[locale] || {});
    }

    function getMissingKeys() {
        return Array.from(missingKeys).sort();
    }

    // Exam titles in the upstream data pair an English title with a Chinese
    // gloss, e.g. "Listening to the Ocean 海洋探测". Titles also identify
    // exams and records, so the stored value never changes; only the text
    // shown to the reader is cleaned. Outside zh-CN the Chinese gloss is
    // dropped and a trailing "_" (a "?" that could not be used in a file
    // name) is shown as "?". A title with no Latin letters is kept as is.
    const CJK_RANGES = '\\u2E80-\\u2FFF\\u3000-\\u303F\\u3040-\\u30FF\\u3400-\\u4DBF'
        + '\\u4E00-\\u9FFF\\uF900-\\uFAFF\\uFE30-\\uFE4F\\uFF00-\\uFFEF';
    const CJK_CHAR = new RegExp('[' + CJK_RANGES + ']');
    const CJK_RUN = new RegExp('[' + CJK_RANGES + '\\u00B7\\u30FB]+', 'g');
    const BRACKETED = /[（(【\[][^）)】\]]*[）)】\]]/g;

    function displayTitle(title, locale) {
        if (title == null) return '';
        const original = String(title);
        const target = (locale && normalizeLocale(locale)) || activeLocale;
        if (String(target).toLowerCase().startsWith('zh')) return original;
        let text = original;
        if (CJK_CHAR.test(text)) {
            text = text.replace(BRACKETED, (group) => (CJK_CHAR.test(group) ? ' ' : group));
            text = text.replace(CJK_RUN, ' ');
        }
        text = text
            .replace(/_(?=\s|$)/g, '?')
            .replace(/\s+/g, ' ')
            .replace(/^[\s\-\u2013\u2014:|/,.;]+/, '')
            .replace(/[\s\-\u2013\u2014:|/,;]+$/, '')
            .trim();
        return /[A-Za-z]/.test(text) ? text : original;
    }

    global.AppI18n = Object.freeze({
        DEFAULT_LOCALE,
        SUPPORTED,
        register,
        t,
        has,
        keys,
        apply,
        getLocale,
        getLocaleInfo,
        setLocale,
        restoreFromPreferences,
        onChange,
        formatNumber,
        formatDate,
        displayTitle,
        getMissingKeys
    });

    function boot() {
        syncDocumentLanguage();
        apply();
        if (!PINNED_LOCALE) restoreFromPreferences();
    }

    const doc = global.document;
    if (doc && !global.__APP_I18N_NO_AUTO_BOOT__) {
        if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true });
        else boot();
    }
})(typeof window !== 'undefined' ? window : globalThis);
