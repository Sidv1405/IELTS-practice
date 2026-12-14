/* Locale dictionary: vi-VN. Keys are grouped by namespace (app.*, settings.*, ...). */
(function registerLocale(global) {
    'use strict';
    if (!global.AppI18n || typeof global.AppI18n.register !== 'function') return;
    global.AppI18n.register('vi-VN', {
        'app.documentTitle': 'IELTS Atlas — Luyện tiếng Anh',
        'settings.language.title': 'Ngôn ngữ giao diện',
        'settings.language.hint': 'Chọn ngôn ngữ hiển thị. Đề thi và bài đọc tiếng Anh luôn giữ nguyên.'
    });
})(typeof window !== 'undefined' ? window : globalThis);
