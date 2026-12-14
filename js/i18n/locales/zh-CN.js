/* Locale dictionary: zh-CN. Keys are grouped by namespace (app.*, settings.*, ...). */
(function registerLocale(global) {
    'use strict';
    if (!global.AppI18n || typeof global.AppI18n.register !== 'function') return;
    global.AppI18n.register('zh-CN', {
        'app.documentTitle': 'IELTS Atlas',
        'settings.language.title': '界面语言',
        'settings.language.hint': '选择界面显示语言。英文题目与文章不会被翻译。'
    });
})(typeof window !== 'undefined' ? window : globalThis);
