/* Locale dictionary: en-US. Keys are grouped by namespace (app.*, settings.*, ...). */
(function registerLocale(global) {
    'use strict';
    if (!global.AppI18n || typeof global.AppI18n.register !== 'function') return;
    global.AppI18n.register('en-US', {
        'app.documentTitle': 'IELTS Atlas — English practice',
        'settings.language.title': 'Interface language',
        'settings.language.hint': 'Choose the display language. English exam passages and questions are never translated.'
    });
})(typeof window !== 'undefined' ? window : globalThis);
