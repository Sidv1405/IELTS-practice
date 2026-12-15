#!/usr/bin/env node
// Vietnamese UI text belongs in js/i18n/locales/vi-VN.js, never in business
// logic. Lessons and tips live in assets/ and are content, not logic.
import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { test } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
// Letters that occur in Vietnamese but not in Chinese, English or pinyin.
const VIETNAMESE = /[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđĐơưƠƯ]/;
// Each allowed line, with why it may name Vietnamese text directly.
const ALLOWED = [
    // The language picker shows each language in its own name.
    { file: 'js/i18n/i18n.js', text: "label: 'Tiếng Việt'" },
    // Recognises the translated submit buttons on legacy exam pages.
    { file: 'js/practice-page-enhancer.js', text: "includes('Nộp')" },
    { file: 'js/practice-page-enhancer.js', text: "includes('Hoàn thành')" },
    // Reads the part-of-speech labels written inside the English–Vietnamese
    // dictionary data; these are never shown to the learner.
    { file: 'js/utils/vocabMeaning.js', text: '/danh từ|^noun/' },
    { file: 'js/utils/vocabMeaning.js', text: '/tính từ|^adj/' },
    { file: 'js/utils/vocabMeaning.js', text: '/động từ|^verb/' },
    { file: 'js/utils/vocabMeaning.js', text: '/phó từ|trạng từ|^adv/' },
    { file: 'js/utils/vocabMeaning.js', text: '/giới từ|^prep/' },
    { file: 'js/utils/vocabMeaning.js', text: '/liên từ|^conj/' }
];

function sourceFiles(dir) {
    const out = [];
    for (const entry of fs.readdirSync(path.join(repoRoot, dir), { withFileTypes: true })) {
        const rel = path.posix.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (rel === 'js/bundles' || rel === 'js/i18n/locales') continue;
            out.push(...sourceFiles(rel));
        } else if (entry.name.endsWith('.js')) {
            out.push(rel);
        }
    }
    return out;
}

test('no Vietnamese text is hard-coded in app logic', () => {
    const found = [];
    for (const file of sourceFiles('js')) {
        fs.readFileSync(path.join(repoRoot, file), 'utf8').split('\n').forEach((line, index) => {
            if (!VIETNAMESE.test(line)) return;
            if (ALLOWED.some((rule) => rule.file === file && line.includes(rule.text))) return;
            found.push(`${file}:${index + 1}: ${line.trim().slice(0, 80)}`);
        });
    }
    assert.deepStrictEqual(found, []);
});

test('the allow-list has no stale entries', () => {
    for (const rule of ALLOWED) {
        const source = fs.readFileSync(path.join(repoRoot, rule.file), 'utf8');
        assert.ok(source.includes(rule.text), `${rule.file} no longer contains ${rule.text}`);
    }
});
