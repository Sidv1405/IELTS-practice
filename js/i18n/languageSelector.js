/*
 * Language selector in Settings -> System management.
 * Fills #language-select from AppI18n.SUPPORTED and switches the locale on change.
 * The selection is persisted by AppI18n.setLocale() through AppData.preferences.
 */
(function installLanguageSelector(global) {
    'use strict';

    const SELECT_ID = 'language-select';

    function render(select) {
        const i18n = global.AppI18n;
        if (!i18n || !select) return;
        const active = i18n.getLocale();
        const doc = select.ownerDocument;
        select.textContent = '';
        i18n.SUPPORTED.forEach((entry) => {
            const option = doc.createElement('option');
            option.value = entry.code;
            option.textContent = entry.label;
            option.lang = entry.htmlLang;
            option.selected = entry.code === active;
            select.appendChild(option);
        });
    }

    function init() {
        const doc = global.document;
        const select = doc && doc.getElementById(SELECT_ID);
        const i18n = global.AppI18n;
        if (!select || !i18n || select.dataset.languageSelectorReady === '1') return;
        select.dataset.languageSelectorReady = '1';
        render(select);
        select.addEventListener('change', () => {
            i18n.setLocale(select.value);
        });
        i18n.onChange(() => {
            if (select.value !== i18n.getLocale()) select.value = i18n.getLocale();
        });
    }

    global.AppLanguageSelector = Object.freeze({ init, render });

    const doc = global.document;
    if (doc) {
        if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
        else init();
    }
})(typeof window !== 'undefined' ? window : globalThis);
