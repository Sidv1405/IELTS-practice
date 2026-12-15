(function installVocabMeaning(global) {
    'use strict';

    // The built-in word lists from upstream carry Chinese glosses only. Outside
    // the zh-CN interface the learner sees the meaning from the bundled
    // English–Vietnamese dictionaries instead. Stored words are never rewritten,
    // so switching back to zh-CN still shows the original gloss.
    const HAN_PATTERN = /[㐀-䶿一-鿿豈-﫿]/;
    const POS_PREFIX = /^\s*([a-z]{1,5}\.)/i;
    const MAX_SENSES = 3;
    const POS_CLASSES = {
        'n.': 'noun',
        'a.': 'adj',
        'adj.': 'adj',
        'v.': 'verb',
        'vt.': 'verb',
        'vi.': 'verb',
        'ad.': 'adv',
        'adv.': 'adv',
        'prep.': 'prep',
        'conj.': 'conj'
    };
    let pending = null;
    let loadFailed = false;

    function vmT(key, params, fallback) {
        const i18n = global && global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        return String(fallback == null ? key : fallback);
    }

    function activeLocale() {
        const i18n = global && global.AppI18n;
        return i18n && typeof i18n.getLocale === 'function' ? i18n.getLocale() : 'zh-CN';
    }

    function needsLocalMeaning(text) {
        return activeLocale() !== 'zh-CN' && HAN_PATTERN.test(String(text || ''));
    }

    function getService() {
        const service = global.DictionaryService;
        return service && typeof service.lookup === 'function' ? service : null;
    }

    function isReady() {
        return !!getService();
    }

    // Loads the Vietnamese dictionaries once. Never rejects: on failure the
    // caller shows the "no meaning" text and a later call may try again.
    function ensure() {
        if (getService()) return Promise.resolve(true);
        if (activeLocale() === 'zh-CN') return Promise.resolve(false);
        if (!pending) {
            const loader = global.AppLazyLoader;
            const request = loader && typeof loader.ensureGroup === 'function'
                ? loader.ensureGroup('vi-dictionary')
                : Promise.reject(new Error('AppLazyLoader is not available'));
            pending = request.then(() => {
                loadFailed = !getService();
                return !loadFailed;
            }).catch((error) => {
                pending = null;
                loadFailed = true;
                try { console.warn('[VocabMeaning] Vietnamese dictionary not loaded:', error && error.message ? error.message : error); } catch (_) { }
                return false;
            });
        }
        return pending;
    }

    function senseClass(pos) {
        const text = String(pos || '').toLowerCase();
        if (/danh từ|^noun/.test(text)) return 'noun';
        if (/tính từ|^adj/.test(text)) return 'adj';
        if (/động từ|^verb/.test(text)) return 'verb';
        if (/phó từ|trạng từ|^adv/.test(text)) return 'adv';
        if (/giới từ|^prep/.test(text)) return 'prep';
        if (/liên từ|^conj/.test(text)) return 'conj';
        return '';
    }

    function isUsableSense(sense) {
        const text = String(sense && sense.text || '').trim();
        // Skip stray pronunciations ("pri'zent/") and empty glosses (";...").
        return !!text && !/\/\s*$/.test(text) && !/^[;,]/.test(text);
    }

    function lookupSenses(term) {
        const service = getService();
        if (!service || !term) return [];
        const variants = [term, term.replace(/[-_]+/g, ' ')];
        for (let index = 0; index < variants.length; index += 1) {
            if (index > 0 && variants[index] === variants[0]) continue;
            let result = null;
            try { result = service.lookup(variants[index]); } catch (_) { result = null; }
            const senses = result && result.found && Array.isArray(result.viSenses)
                ? result.viSenses.filter(isUsableSense)
                : [];
            if (senses.length) return senses;
        }
        return [];
    }

    function compareKey(text) {
        return String(text || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[\u0111\u0110]/g, 'd')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '');
    }

    function pickSenses(senses, wantedClass) {
        const general = senses.filter((sense) => !/^chuyên ngành/i.test(String(sense.pos || '').trim()));
        const pool = general.length ? general : senses;
        const matching = wantedClass ? pool.filter((sense) => senseClass(sense.pos) === wantedClass) : [];
        const chosen = matching.length ? matching : pool;
        const keys = [];
        const texts = [];
        for (let index = 0; index < chosen.length && texts.length < MAX_SENSES; index += 1) {
            const text = String(chosen[index].text).trim();
            const key = compareKey(text);
            // The two sources often repeat a sense with other casing, spacing or
            // a longer wording; keep the first one.
            if (!key || keys.some((seen) => seen.includes(key) || key.includes(seen))) continue;
            keys.push(key);
            texts.push(text);
        }
        return texts.join('; ');
    }

    // Returns the meaning to show for a stored word: the stored text when it
    // has no Chinese (or the interface is zh-CN), otherwise the Vietnamese one.
    function display(word) {
        const raw = String(word && word.meaning || '').trim();
        if (!needsLocalMeaning(raw)) return raw;
        const term = String(word && word.word || '').trim();
        const senses = lookupSenses(term);
        if (!senses.length) {
            return getService() || loadFailed
                ? vmT('vocab.meaning.noVi', null, 'No Vietnamese meaning yet')
                : vmT('vocab.meaning.loading', null, 'Loading the meaning…');
        }
        const prefix = POS_PREFIX.exec(raw);
        const posLabel = prefix ? prefix[1].toLowerCase() : '';
        const text = pickSenses(senses, POS_CLASSES[posLabel] || '');
        return posLabel ? `${posLabel} ${text}` : text;
    }

    global.VocabMeaning = {
        display,
        ensure,
        isReady,
        needsLocalMeaning
    };
})(typeof window !== 'undefined' ? window : globalThis);
