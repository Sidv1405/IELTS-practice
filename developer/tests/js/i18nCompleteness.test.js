#!/usr/bin/env node
// Localization completeness checks for the Vietnamese-first build.
// i18nCore.test.js covers the runtime and index.html; this file covers the
// practice pages and the shape of every translation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const LOCALES = ['vi-VN', 'en-US', 'zh-CN'];
const HAN = /[一-鿿]/;

function loadI18n(extraGlobals = {}) {
    const context = vm.createContext({ console, Intl, Promise, Object, Array, Set, String, Number, Date, Error, ...extraGlobals });
    context.globalThis = context;
    for (const file of ['js/i18n/i18n.js', ...LOCALES.map((code) => `js/i18n/locales/${code}.js`)]) {
        vm.runInContext(fs.readFileSync(path.join(repoRoot, file), 'utf8'), context, { filename: file });
    }
    return context.AppI18n;
}

function valuesFor(AppI18n, code) {
    AppI18n.setLocale(code, { persist: false });
    return Object.fromEntries(AppI18n.keys(code).map((key) => [key, AppI18n.t(key)]));
}

const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test('every translation is non-empty and keeps the same {placeholders} as the Chinese source', () => {
    const AppI18n = loadI18n();
    const source = valuesFor(AppI18n, 'zh-CN');
    for (const code of ['vi-VN', 'en-US']) {
        const values = valuesFor(AppI18n, code);
        const empty = Object.keys(values).filter((key) => !String(values[key]).trim());
        assert.deepEqual(empty, [], `${code} has empty values`);
        const mismatched = Object.keys(source).filter((key) =>
            JSON.stringify(placeholders(source[key])) !== JSON.stringify(placeholders(values[key])));
        assert.deepEqual(mismatched, [], `${code} values whose placeholders differ from zh-CN`);
    }
});

function collectKeys(html) {
    const keys = new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map((match) => match[1]));
    for (const match of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
        match[1].split(';').forEach((part) => keys.add(part.split(':')[1].trim()));
    }
    return keys;
}

function untaggedChinese(html, { allowTags = [] } = {}) {
    const blank = (match) => ' '.repeat(match.length);
    const markup = html
        .replace(/<!-- DIAGNOSTIC_BOOTSTRAP_START -->[\s\S]*?<!-- DIAGNOSTIC_BOOTSTRAP_END -->/g, blank)
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, blank)
        .replace(/<!--[\s\S]*?-->/g, blank);
    const found = [];
    for (const match of markup.matchAll(/<([a-zA-Z][\w-]*)([^<>]*)>([^<>]*)/g)) {
        const [, tag, attrs, text] = match;
        if (HAN.test(text) && !/data-i18n=/.test(attrs) && !allowTags.includes(tag.toLowerCase())) {
            found.push(`<${tag}> ${text.trim().slice(0, 40)}`);
        }
        const spec = (attrs.match(/data-i18n-attr="([^"]+)"/) || [])[1] || '';
        for (const attr of ['title', 'aria-label', 'placeholder', 'alt']) {
            const value = (attrs.match(new RegExp(`\\s${attr}="([^"]*)"`)) || [])[1];
            if (value && HAN.test(value) && !spec.split(';').some((part) => part.split(':')[0].trim() === attr)) {
                found.push(`<${tag} ${attr}> ${value.slice(0, 40)}`);
            }
        }
    }
    return found;
}

// Exam pages keep their own <title>, because the reading page replaces it with
// the passage title once an exam loads.
const PAGES = [
    { file: 'index.html', allowTags: [] },
    { file: 'assets/generated/reading-exams/reading-practice-unified.html', allowTags: ['title'] },
    { file: 'assets/generated/listening-exams/listening-practice-unified.html', allowTags: ['title'] },
    { file: 'templates/template_base.html', allowTags: ['title'] }
];

for (const page of PAGES) {
    test(`${page.file}: tagged keys exist in every locale and no Chinese UI text is untagged`, () => {
        const AppI18n = loadI18n();
        const html = fs.readFileSync(path.join(repoRoot, page.file), 'utf8');
        const keys = collectKeys(html);
        for (const code of LOCALES) {
            const known = new Set(AppI18n.keys(code));
            const missing = [...keys].filter((key) => !known.has(key));
            assert.deepEqual(missing, [], `${code} is missing ${missing.join(', ')}`);
        }
        assert.deepEqual(untaggedChinese(html, page), [], `untagged Chinese in ${page.file}`);
    });
}

test('the reading page ships the translation runtime before its own scripts run', () => {
    const bundle = fs.readFileSync(path.join(repoRoot, 'js/bundles/reading-page.bundle.js'), 'utf8');
    for (const file of ['js/i18n/i18n.js', 'js/i18n/locales/vi-VN.js']) {
        assert.ok(bundle.includes(`/* ===== ${file} ===== */`), `reading-page bundle lacks ${file}`);
    }
});

test('browser automation defaults to zh-CN, an explicit pin wins, and real users get vi-VN', () => {
    assert.equal(loadI18n().getLocale(), 'vi-VN');
    assert.equal(loadI18n({ navigator: { webdriver: false } }).getLocale(), 'vi-VN');
    assert.equal(loadI18n({ navigator: { webdriver: true } }).getLocale(), 'zh-CN');
    assert.equal(loadI18n({ navigator: { webdriver: true }, __APP_I18N_LOCALE__: 'vi' }).getLocale(), 'vi-VN');
    assert.equal(loadI18n({ __APP_I18N_LOCALE__: 'en' }).getLocale(), 'en-US');
    assert.equal(loadI18n({ __APP_I18N_LOCALE__: 'fr-FR' }).getLocale(), 'vi-VN');
});
