// Builds the English–Vietnamese dictionary bundles used by the reading
// dictionary popup.
//
// Usage:
//   node scripts/build-vi-dictionary.mjs --hnd <file> [--wiktionary <file.jsonl[.gz]> [--edition vi]]
//
// --hnd        Free Vietnamese Dictionary Project (Ho Ngoc Duc), English–
//              Vietnamese. Either the plain-text export ("@word /ipa/",
//              "* part of speech", "- meaning", "=example+translation") or a
//              StarDict .ifo file (the .idx and .dict/.dict.dz beside it).
// --wiktionary Wiktionary data extracted by wiktextract (kaikki.org), one JSON
//              object per line, plain or gzip-compressed. English entries
//              contribute their IPA and Vietnamese translations ("translations"
//              with code "vi"). With --edition vi (the default) the file is the
//              Vietnamese Wiktionary extract, whose English entries also
//              contribute their Vietnamese glosses ("form-of" senses skipped).
//
// Only words that the reading dictionary already covers (ECDICT reading
// selection and the IELTS core list) are kept, so the bundles stay small.
// Each bundle records its source, URL and licence; the app shows them.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(__filename), '..');
const WORDLIST_DIR = path.join(root, 'assets', 'wordlists');

export const HND_SOURCE = {
    name: 'Free Vietnamese Dictionary Project (Hồ Ngọc Đức)',
    url: 'https://www.informatik.uni-leipzig.de/~duc/Dict/',
    // The database's own notice grants the GNU GPL without naming a version,
    // so any published version may be used (GPL-3.0 included).
    license: 'GNU GPL'
};
export const WIKTIONARY_SOURCE = {
    name: 'Vietnamese Wiktionary (vi.wiktionary.org, via wiktextract / kaikki.org)',
    url: 'https://vi.wiktionary.org/',
    license: 'CC BY-SA 4.0'
};

const MAX_SENSES = 6;
const MAX_SENSE_LENGTH = 160;
const WORD_PATTERN = /^[a-z][a-z0-9 .'-]{1,80}$/;

export function normalizeWord(value) {
    return String(value || '')
        .replace(/[’‘]/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function cleanSense(value) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    return text.length > MAX_SENSE_LENGTH ? `${text.slice(0, MAX_SENSE_LENGTH - 1).trimEnd()}…` : text;
}

// Parses one or more articles in the Ho Ngoc Duc text layout.
// Returns [{ w, p, senses: [{ pos, v }] }].
export function parseHndText(text) {
    const articles = [];
    let current = null;
    let pos = '';
    String(text || '').split(/\r?\n/).forEach((rawLine) => {
        const line = rawLine.replace(/^\uFEFF/, '').trim();
        if (!line) {
            return;
        }
        if (/^@\s*Chuyên ngành/i.test(line)) {
            // Domain sub-heading inside an article ("@Chuyên ngành kinh tế").
            pos = line.replace(/^@\s*/, '').trim();
            return;
        }
        if (line.startsWith('@')) {
            const match = line.slice(1).match(/^(.*?)\s*(?:\/([^/]*)\/)?\s*$/);
            current = { w: normalizeWord(match ? match[1] : line.slice(1)), p: match && match[2] ? match[2].trim() : '', senses: [] };
            pos = '';
            articles.push(current);
            return;
        }
        if (!current) {
            return;
        }
        if (line.startsWith('*')) {
            pos = line.replace(/^\*+\s*/, '').trim();
            return;
        }
        if (line.startsWith('-')) {
            const sense = cleanSense(line.replace(/^-+\s*/, ''));
            if (sense) {
                current.senses.push({ pos, v: sense });
            }
        }
        // Lines starting with "=" (examples) and "!" (idioms) are skipped.
    });
    return articles.filter((article) => article.w);
}

function readStarDict(ifoPath) {
    const base = ifoPath.replace(/\.ifo$/, '');
    const idx = fs.readFileSync(`${base}.idx`);
    const dict = fs.existsSync(`${base}.dict.dz`)
        ? zlib.gunzipSync(fs.readFileSync(`${base}.dict.dz`))
        : fs.readFileSync(`${base}.dict`);
    const ifo = fs.readFileSync(ifoPath, 'utf8');
    if (/idxoffsetbits\s*=\s*64/.test(ifo)) {
        throw new Error('64-bit StarDict offsets are not supported');
    }
    const chunks = [];
    let offset = 0;
    while (offset < idx.length) {
        const end = idx.indexOf(0, offset);
        if (end < 0) {
            break;
        }
        const word = idx.toString('utf8', offset, end);
        const dataOffset = idx.readUInt32BE(end + 1);
        const dataSize = idx.readUInt32BE(end + 5);
        offset = end + 9;
        let body = dict.toString('utf8', dataOffset, dataOffset + dataSize);
        if (!/^\s*@/.test(body)) {
            body = `@${word}\n${body}`;
        }
        chunks.push(body);
    }
    return parseHndText(chunks.join('\n'));
}

export function readHnd(inputPath) {
    if (inputPath.endsWith('.ifo')) {
        return readStarDict(inputPath);
    }
    return parseHndText(fs.readFileSync(inputPath, 'utf8'));
}

// Reads wiktextract JSON lines. Returns [{ w, p, senses: [{ pos, v }] }].
const IPA_RESPELLING = /[ĭĕēāōūăŏŭʹ']/u;

function pickIpa(sounds) {
    const values = (Array.isArray(sounds) ? sounds : [])
        .map((sound) => (sound && typeof sound.ipa === 'string' ? sound.ipa.trim() : ''))
        .filter(Boolean);
    const slashed = values.find((value) => /^[/[]/.test(value));
    const plain = values.find((value) => !IPA_RESPELLING.test(value) && !/\s-\S/.test(value));
    const chosen = slashed || plain || '';
    return chosen.replace(/^[/[]|[/\]]$/g, '').trim();
}

function cleanGloss(value) {
    return cleanSense(value).replace(/[.。]+$/u, '').trim();
}

// Collects English entries from a wiktextract / kaikki.org JSONL dump, one line at a time.
// glossEdition 'vi' means the dump is the Vietnamese Wiktionary, whose English entries
// carry Vietnamese glosses. Other editions only contribute their Vietnamese translations.
export function createWiktionaryCollector({ glossEdition = 'vi' } = {}) {
    const byWord = new Map();
    function add(line) {
        if (!line || !line.trim()) {
            return;
        }
        let entry;
        try {
            entry = JSON.parse(line);
        } catch (_) {
            return;
        }
        if (!entry || entry.lang_code !== 'en') {
            return;
        }
        const word = normalizeWord(entry.word);
        if (!word) {
            return;
        }
        const pos = String(entry.pos || '');
        const record = byWord.get(word) || { w: word, p: '', senses: [] };
        if (!record.p) {
            record.p = pickIpa(entry.sounds);
        }
        (Array.isArray(entry.translations) ? entry.translations : [])
            .filter((item) => item && (item.code === 'vi' || item.lang_code === 'vi') && item.word)
            .forEach((item) => record.senses.push({ pos, v: cleanGloss(item.word) }));
        if (glossEdition === 'vi') {
            (Array.isArray(entry.senses) ? entry.senses : []).forEach((sense) => {
                const tags = Array.isArray(sense && sense.tags) ? sense.tags : [];
                if (tags.includes('form-of') || tags.includes('alt-of')) {
                    return;
                }
                (Array.isArray(sense && sense.glosses) ? sense.glosses : []).forEach((gloss) => {
                    const text = cleanGloss(gloss);
                    if (text) {
                        record.senses.push({ pos, v: text });
                    }
                });
            });
        }
        byWord.set(word, record);
    }
    return {
        add,
        result: () => Array.from(byWord.values()).filter((record) => record.senses.length || record.p)
    };
}

export function parseWiktionaryLines(text, options) {
    const collector = createWiktionaryCollector(options);
    String(text || '').split(/\r?\n/).forEach(collector.add);
    return collector.result();
}

async function readWiktionaryFile(file, options) {
    const collector = createWiktionaryCollector(options);
    let stream = fs.createReadStream(file);
    if (/\.gz$/i.test(file)) {
        stream = stream.pipe(zlib.createGunzip());
    }
    const lines = readline.createInterface({ input: stream, crlfDelay: Infinity });
    for await (const line of lines) {
        collector.add(line);
    }
    return collector.result();
}

export function loadTargetWords() {
    const words = new Set();
    const context = { globalThis: null };
    context.globalThis = context;
    const ecdictSource = fs.readFileSync(path.join(WORDLIST_DIR, 'ecdict_reading.bundle.js'), 'utf8');
    new Function('globalThis', ecdictSource)(context);
    const ecdict = context.__LOCAL_DICTIONARIES__ && context.__LOCAL_DICTIONARIES__.ecdict;
    (ecdict && ecdict.entries || []).forEach((entry) => words.add(normalizeWord(entry.w)));
    const ielts = JSON.parse(fs.readFileSync(path.join(WORDLIST_DIR, 'ielts_core.json'), 'utf8'));
    (Array.isArray(ielts) ? ielts : []).forEach((entry) => words.add(normalizeWord(entry && entry.word)));
    words.delete('');
    return words;
}

// Flattens articles into bundle entries: one entry per sense, at most
// MAX_SENSES per word, duplicate senses dropped, phonetic on the first.
export function toEntries(articles, targetWords) {
    const out = [];
    const counts = new Map();
    const seen = new Set();
    articles.forEach((article) => {
        const word = normalizeWord(article.w);
        if (!WORD_PATTERN.test(word) || (targetWords && !targetWords.has(word))) {
            return;
        }
        article.senses.forEach((sense) => {
            const count = counts.get(word) || 0;
            const key = `${word}\u0000${sense.v.toLowerCase()}`;
            if (count >= MAX_SENSES || !sense.v || seen.has(key)) {
                return;
            }
            seen.add(key);
            const entry = { w: word, v: sense.v };
            if (sense.pos) entry.pos = sense.pos;
            if (count === 0 && article.p) entry.p = article.p;
            out.push(entry);
            counts.set(word, count + 1);
        });
    });
    out.sort((a, b) => (a.w < b.w ? -1 : a.w > b.w ? 1 : 0));
    return out;
}

function senseKey(word, text) {
    return `${word}\u0000${String(text || '').normalize('NFC').toLowerCase().replace(/[.;\s]+$/u, '')}`;
}

export function readBundleEntries(file, id) {
    if (!fs.existsSync(file)) {
        return [];
    }
    const context = { globalThis: null };
    context.globalThis = context;
    new Function('globalThis', fs.readFileSync(file, 'utf8'))(context);
    const dictionary = context.__LOCAL_DICTIONARIES__ && context.__LOCAL_DICTIONARIES__[id];
    return dictionary && Array.isArray(dictionary.entries) ? dictionary.entries : [];
}

// Drops senses that an earlier source already gives word for word, so the two
// bundles do not ship the same text twice. A pronunciation that the earlier
// source may also have is kept (Wiktionary uses current IPA notation, the older
// source often does not) by moving it to the first remaining sense, or by
// keeping one duplicate sense when nothing else remains.
export function dropDuplicateSenses(entries, existingEntries) {
    const existing = new Set();
    (existingEntries || []).forEach((entry) => {
        existing.add(senseKey(entry.w, entry.v));
    });
    const byWord = new Map();
    entries.forEach((entry) => {
        const list = byWord.get(entry.w) || [];
        list.push(entry);
        byWord.set(entry.w, list);
    });
    const out = [];
    byWord.forEach((list, word) => {
        const ipa = (list.find((entry) => entry.p) || {}).p || '';
        const kept = list.filter((entry) => !existing.has(senseKey(word, entry.v))).map((entry) => {
            const copy = { ...entry };
            delete copy.p;
            return copy;
        });
        if (ipa) {
            if (kept.length) {
                kept[0] = { w: kept[0].w, v: kept[0].v, ...(kept[0].pos ? { pos: kept[0].pos } : {}), p: ipa };
            } else {
                kept.push({ ...list[0], p: ipa });
            }
        }
        out.push(...kept);
    });
    return out;
}

export function renderBundle(id, source, entries) {
    const fnName = id.replace(/(^|_)([a-z])/g, (_, __, letter) => letter.toUpperCase());
    return `(function register${fnName}Dictionary(global) {
    'use strict';
    // Generated by scripts/build-vi-dictionary.mjs. Do not edit by hand.
    // Source: ${source.name} (${source.url}), licence ${source.license}.
    var root = global || globalThis;
    var dictionaries = root.__LOCAL_DICTIONARIES__ || {};
    dictionaries.${id} = { source: ${JSON.stringify({ ...source, derivedAt: new Date().toISOString() })}, entries: ${JSON.stringify(entries)} };
    root.__LOCAL_DICTIONARIES__ = dictionaries;
})(typeof window !== 'undefined' ? window : globalThis);
`;
}

function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i += 1) {
        if (argv[i] === '--hnd' || argv[i] === '--wiktionary' || argv[i] === '--edition') {
            args[argv[i].slice(2)] = argv[i + 1];
            i += 1;
        }
    }
    return args;
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    if (!args.hnd && !args.wiktionary) {
        console.error('Usage: node scripts/build-vi-dictionary.mjs --hnd <file> [--wiktionary <file.jsonl[.gz]> [--edition vi]]');
        process.exit(2);
    }
    const targetWords = loadTargetWords();
    if (args.hnd) {
        const entries = toEntries(readHnd(args.hnd), targetWords);
        const output = path.join(WORDLIST_DIR, 'hnd_anhviet_reading.bundle.js');
        fs.writeFileSync(output, renderBundle('hnd_anhviet', HND_SOURCE, entries));
        console.log(`[build-vi-dictionary] ${entries.length} senses → ${path.relative(root, output)}`);
    }
    if (args.wiktionary) {
        const hndEntries = readBundleEntries(path.join(WORDLIST_DIR, 'hnd_anhviet_reading.bundle.js'), 'hnd_anhviet');
        const entries = dropDuplicateSenses(
            toEntries(await readWiktionaryFile(args.wiktionary, { glossEdition: args.edition || 'vi' }), targetWords),
            hndEntries
        );
        const output = path.join(WORDLIST_DIR, 'wiktionary_vi_reading.bundle.js');
        fs.writeFileSync(output, renderBundle('wiktionary_vi', WIKTIONARY_SOURCE, entries));
        console.log(`[build-vi-dictionary] ${entries.length} senses → ${path.relative(root, output)}`);
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main().catch((error) => {
        console.error(error);
        process.exit(1);
    });
}
