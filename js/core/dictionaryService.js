(function initDictionaryService(global) {
    'use strict';

    const ECDICT_SOURCE_ID = 'ecdict';
    const IELTS_SOURCE_ID = 'ielts_core';
    // English–Vietnamese sources, in priority order. Each one is an optional
    // bundle that registers itself on __LOCAL_DICTIONARIES__ with its own
    // source/licence metadata (see scripts/build-vi-dictionary.mjs).
    const VI_SOURCE_IDS = ['hnd_anhviet', 'wiktionary_vi'];
    const VI_MAX_SENSES_PER_SOURCE = 6;
    const WORD_PATTERN = /^[a-z][a-z0-9 .'-]{1,80}$/;
    const FILLER_WORDS = new Set([
        'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'has', 'had',
        'are', 'was', 'were', 'been', 'being', 'will', 'would', 'could', 'should',
        'not', 'but', 'you', 'your', 'their', 'they', 'them', 'then', 'than',
        'into', 'onto', 'over', 'under', 'about', 'which', 'when', 'where', 'what',
        'who', 'whose', 'how', 'can', 'may', 'might', 'must', 'also', 'such'
    ]);

    function dsT(key, params, fallback) {
        const i18n = global && global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        const template = String(fallback == null ? key : fallback);
        if (!params || typeof params !== 'object') return template;
        return template.replace(/\{(\w+)\}/g, (match, name) => (params[name] !== undefined && params[name] !== null ? String(params[name]) : match));
    }

    let ready = false;
    let exactIndex = new Map();
    let variantIndex = new Map();
    let viIndex = new Map();
    let viSourceMeta = new Map();

    function cleanText(value) {
        return String(value || '')
            .replace(/[’‘]/g, "'")
            .replace(/[“”]/g, '"')
            .replace(/[‐‑‒–—]/g, '-')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeTerm(value) {
        return cleanText(value)
            .toLowerCase()
            .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
            .replace(/'s$/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function isValidLookupTerm(value) {
        return WORD_PATTERN.test(value);
    }

    function splitTerms(value) {
        const normalized = normalizeTerm(value);
        if (!normalized) {
            return [];
        }
        return normalized
            .split(/[^a-z0-9'-]+/)
            .map((word) => normalizeTerm(word))
            .filter((word) => word.length > 1 && !FILLER_WORDS.has(word));
    }

    function addCandidate(list, seen, value) {
        const normalized = normalizeTerm(value);
        if (!normalized || seen.has(normalized) || !isValidLookupTerm(normalized)) {
            return;
        }
        seen.add(normalized);
        list.push(normalized);
    }

    function buildLemmaCandidates(term) {
        const candidates = [];
        const seen = new Set();
        const normalized = normalizeTerm(term);
        addCandidate(candidates, seen, normalized);
        if (!normalized) {
            return candidates;
        }
        if (normalized.includes('-')) {
            addCandidate(candidates, seen, normalized.replace(/-/g, ' '));
        }
        if (normalized.includes(' ')) {
            addCandidate(candidates, seen, normalized.replace(/\s+/g, '-'));
        }
        if (/ies$/.test(normalized) && normalized.length > 4) {
            addCandidate(candidates, seen, normalized.replace(/ies$/, 'y'));
        }
        if (/ves$/.test(normalized) && normalized.length > 4) {
            addCandidate(candidates, seen, normalized.replace(/ves$/, 'f'));
            addCandidate(candidates, seen, normalized.replace(/ves$/, 'fe'));
        }
        if (/ied$/.test(normalized) && normalized.length > 4) {
            addCandidate(candidates, seen, normalized.replace(/ied$/, 'y'));
        }
        if (/ing$/.test(normalized) && normalized.length > 5) {
            const stem = normalized.replace(/ing$/, '');
            addCandidate(candidates, seen, stem);
            addCandidate(candidates, seen, `${stem}e`);
            if (/([a-z])\1$/.test(stem)) {
                addCandidate(candidates, seen, stem.slice(0, -1));
            }
        }
        if (/ed$/.test(normalized) && normalized.length > 4) {
            const stem = normalized.replace(/ed$/, '');
            addCandidate(candidates, seen, stem);
            addCandidate(candidates, seen, `${stem}e`);
            if (/([a-z])\1$/.test(stem)) {
                addCandidate(candidates, seen, stem.slice(0, -1));
            }
        }
        if (/es$/.test(normalized) && normalized.length > 4) {
            addCandidate(candidates, seen, normalized.replace(/es$/, ''));
            addCandidate(candidates, seen, normalized.replace(/s$/, ''));
        }
        if (/s$/.test(normalized) && normalized.length > 3 && !/ss$/.test(normalized)) {
            addCandidate(candidates, seen, normalized.replace(/s$/, ''));
        }
        return candidates;
    }

    function normalizeECDICTEntry(entry) {
        if (!entry || typeof entry !== 'object') {
            return null;
        }
        const word = normalizeTerm(entry.w || entry.word);
        const translation = cleanText(entry.t || entry.translation || entry.meaning);
        const definition = cleanText(entry.d || entry.definition);
        if (!word || (!translation && !definition)) {
            return null;
        }
        return {
            word,
            lemma: word,
            source: ECDICT_SOURCE_ID,
            sourceLabel: 'ECDICT',
            license: 'MIT',
            zh: translation,
            en: definition,
            phonetic: cleanText(entry.p || entry.phonetic),
            pos: cleanText(entry.pos),
            tags: Array.isArray(entry.tags) ? entry.tags.map(String).filter(Boolean) : [],
            rank: {
                collins: Number.isFinite(Number(entry.c)) ? Number(entry.c) : null,
                bnc: Number.isFinite(Number(entry.b)) ? Number(entry.b) : null,
                frq: Number.isFinite(Number(entry.f)) ? Number(entry.f) : null
            },
            exchange: cleanText(entry.x || entry.exchange)
        };
    }

    function normalizeIeltsEntry(entry) {
        if (!entry || typeof entry !== 'object') {
            return null;
        }
        const word = normalizeTerm(entry.word);
        const meaning = cleanText(entry.meaning);
        if (!word || !meaning) {
            return null;
        }
        return {
            word,
            lemma: word,
            source: IELTS_SOURCE_ID,
            sourceLabel: 'IELTS 核心词表',
            license: '',
            zh: meaning,
            en: '',
            phonetic: '',
            pos: '',
            example: cleanText(entry.example),
            tags: ['ielts-core'],
            rank: {
                collins: null,
                bnc: null,
                frq: Number.isFinite(Number(entry.freq)) ? Number(entry.freq) : null
            },
            exchange: ''
        };
    }

    function normalizeViEntry(entry) {
        if (!entry || typeof entry !== 'object') {
            return null;
        }
        const word = normalizeTerm(entry.w || entry.word);
        const vi = cleanText(entry.v || entry.vi || entry.meaning);
        if (!word || !vi || !isValidLookupTerm(word)) {
            return null;
        }
        return {
            word,
            vi,
            phonetic: cleanText(entry.p || entry.phonetic),
            pos: cleanText(entry.pos)
        };
    }

    function readViSourceMeta(id, dictionary) {
        const source = dictionary && dictionary.source && typeof dictionary.source === 'object'
            ? dictionary.source
            : {};
        return {
            id,
            name: cleanText(source.name) || id,
            license: cleanText(source.license),
            url: cleanText(source.url)
        };
    }

    function indexViDictionaries(dictionaries) {
        VI_SOURCE_IDS.forEach((id) => {
            const dictionary = dictionaries[id];
            if (!dictionary || !Array.isArray(dictionary.entries)) {
                return;
            }
            const meta = readViSourceMeta(id, dictionary);
            viSourceMeta.set(id, meta);
            dictionary.entries.forEach((raw) => {
                const entry = normalizeViEntry(raw);
                if (!entry) {
                    return;
                }
                const hits = viIndex.get(entry.word) || [];
                if (hits.filter((hit) => hit.source === id).length >= VI_MAX_SENSES_PER_SOURCE) {
                    return;
                }
                hits.push({ ...entry, source: id });
                viIndex.set(entry.word, hits);
                if (!exactIndex.has(entry.word)) {
                    // Word only known to a Vietnamese source: still make it findable.
                    putEntry({
                        word: entry.word,
                        lemma: entry.word,
                        source: id,
                        sourceLabel: meta.name,
                        license: meta.license,
                        zh: '',
                        en: '',
                        // Filled from the Vietnamese sources at lookup time (best IPA wins).
                        phonetic: '',
                        pos: entry.pos,
                        tags: [],
                        rank: {},
                        exchange: ''
                    }, false);
                }
            });
        });
    }

    function collectVi(word) {
        const hits = viIndex.get(word) || [];
        const seen = new Set();
        const senses = [];
        const sources = [];
        hits.forEach((hit) => {
            const key = hit.vi.normalize('NFC').toLowerCase().replace(/[.;\s]+$/u, '');
            if (seen.has(key)) {
                return;
            }
            seen.add(key);
            senses.push({ text: hit.vi, pos: hit.pos, source: hit.source });
            if (!sources.some((meta) => meta.id === hit.source) && viSourceMeta.has(hit.source)) {
                sources.push({ ...viSourceMeta.get(hit.source) });
            }
        });
        // Prefer a pronunciation written in current IPA (with stress marks ˈ ˌ).
        const phoneticHit = hits.find((hit) => hit.phonetic && /[ˈˌ]/.test(hit.phonetic))
            || hits.find((hit) => hit.phonetic);
        return {
            vi: senses.map((sense) => sense.text).join('; '),
            viSenses: senses,
            viSources: sources,
            viPhonetic: phoneticHit ? phoneticHit.phonetic : ''
        };
    }

    function parseExchangeVariants(exchange) {
        if (!exchange) {
            return [];
        }
        const variants = [];
        exchange.split('/').forEach((segment) => {
            const body = segment.includes(':') ? segment.slice(segment.indexOf(':') + 1) : segment;
            body.split(/[,\s]+/).forEach((item) => {
                const term = normalizeTerm(item);
                if (term && isValidLookupTerm(term)) {
                    variants.push(term);
                }
            });
        });
        return variants;
    }

    function putEntry(entry, overwrite = false) {
        if (!entry || !entry.word) {
            return;
        }
        if (overwrite || !exactIndex.has(entry.word)) {
            exactIndex.set(entry.word, entry);
        }
        parseExchangeVariants(entry.exchange).forEach((variant) => {
            if (!variantIndex.has(variant)) {
                variantIndex.set(variant, entry.word);
            }
        });
    }

    function init() {
        if (ready) {
            return true;
        }
        exactIndex = new Map();
        variantIndex = new Map();
        viIndex = new Map();
        viSourceMeta = new Map();
        const dictionaries = global.__LOCAL_DICTIONARIES__ || {};
        const ecdictEntries = dictionaries.ecdict && Array.isArray(dictionaries.ecdict.entries)
            ? dictionaries.ecdict.entries
            : [];
        ecdictEntries
            .map(normalizeECDICTEntry)
            .filter(Boolean)
            .forEach((entry) => putEntry(entry, true));

        const embeddedWordlists = global.__EMBEDDED_WORDLISTS__ || {};
        const ieltsEntries = Array.isArray(embeddedWordlists.ielts_core)
            ? embeddedWordlists.ielts_core
            : [];
        ieltsEntries
            .map(normalizeIeltsEntry)
            .filter(Boolean)
            .forEach((entry) => putEntry(entry, false));

        indexViDictionaries(dictionaries);

        ready = true;
        return true;
    }

    function findEntry(term) {
        init();
        const candidates = buildLemmaCandidates(term);
        for (let index = 0; index < candidates.length; index += 1) {
            const candidate = candidates[index];
            if (exactIndex.has(candidate)) {
                const entry = exactIndex.get(candidate);
                return { entry, matched: candidate };
            }
            const lemma = variantIndex.get(candidate);
            if (lemma && exactIndex.has(lemma)) {
                const entry = exactIndex.get(lemma);
                return { entry, matched: candidate };
            }
        }
        return null;
    }

    // Inflected headwords (e.g. "governments") often have no Vietnamese
    // article of their own; fall back to the lemma's meaning.
    function collectViWithLemma(entry) {
        const own = collectVi(entry.word);
        if (own.vi) {
            return own;
        }
        const lemmaMatch = /(?:^|\/)0:([^/]+)/.exec(entry.exchange || '');
        const candidates = (lemmaMatch ? [normalizeTerm(lemmaMatch[1])] : [])
            .concat(buildLemmaCandidates(entry.word).slice(1));
        for (let index = 0; index < candidates.length; index += 1) {
            if (candidates[index] && candidates[index] !== entry.word && viIndex.has(candidates[index])) {
                return collectVi(candidates[index]);
            }
        }
        return own;
    }

    function cloneLookupResult(entry, requested, matched) {
        const vi = collectViWithLemma(entry);
        return {
            found: true,
            requested: cleanText(requested),
            term: entry.word,
            lemma: entry.lemma || entry.word,
            matched,
            source: entry.source,
            sourceLabel: entry.source === IELTS_SOURCE_ID
                ? dsT('dict.source.ieltsCore', null, entry.sourceLabel)
                : entry.sourceLabel,
            license: entry.license,
            zh: entry.zh,
            en: entry.en,
            vi: vi.vi,
            viSenses: vi.viSenses,
            viSources: vi.viSources,
            phonetic: entry.phonetic || vi.viPhonetic,
            pos: entry.pos,
            example: entry.example || '',
            tags: Array.isArray(entry.tags) ? entry.tags.slice() : [],
            rank: entry.rank ? { ...entry.rank } : {}
        };
    }

    function lookup(term) {
        const requested = cleanText(term);
        const normalized = normalizeTerm(requested);
        if (!normalized) {
            return {
                found: false,
                requested,
                term: '',
                source: 'local',
                reason: 'empty'
            };
        }

        const direct = findEntry(normalized);
        if (direct) {
            return cloneLookupResult(direct.entry, requested, direct.matched);
        }

        const parts = splitTerms(normalized)
            .map((part) => {
                const hit = findEntry(part);
                return hit ? cloneLookupResult(hit.entry, part, hit.matched) : null;
            })
            .filter(Boolean);

        if (parts.length) {
            return {
                found: true,
                requested,
                term: normalized,
                source: 'compound',
                sourceLabel: dsT('dict.localSource', null, '本地词典'),
                zh: '',
                en: '',
                vi: '',
                viSenses: [],
                viSources: [],
                phonetic: '',
                pos: '',
                parts
            };
        }

        return {
            found: false,
            requested,
            term: normalized,
            source: 'local',
            reason: 'not_found'
        };
    }

    function stats() {
        init();
        return {
            entries: exactIndex.size,
            variants: variantIndex.size,
            viEntries: viIndex.size,
            viSources: Array.from(viSourceMeta.values()).map((meta) => ({ ...meta }))
        };
    }

    const api = {
        init,
        lookup,
        normalizeTerm,
        buildLemmaCandidates,
        stats
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.DictionaryService = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
