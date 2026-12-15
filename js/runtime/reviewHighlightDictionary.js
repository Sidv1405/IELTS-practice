(function initReviewHighlightDictionary(global) {
    'use strict';

    function rhdT(key, params, fallback) {
        const i18n = global && global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        const template = String(fallback == null ? key : fallback);
        if (!params || typeof params !== 'object') return template;
        return template.replace(/\{(\w+)\}/g, (match, name) => (params[name] !== undefined && params[name] !== null ? String(params[name]) : match));
    }

    const STYLE_ID = 'review-highlight-dictionary-style';
    const BUBBLE_ID = 'review-highlight-dictionary-bubble';
    const INTERACTIVE_CLASS = 'review-dictionary-highlight';
    const VOCAB_MESSAGE_TYPE = 'VOCAB_HIGHLIGHT_SAVE';

    let currentOptions = {};
    let activePopup = null;
    let outsideHandlerAttached = false;
    const pendingSaveRequests = new Map();

    function cleanText(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function escapeHtml(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function ensureStyle() {
        if (document.getElementById(STYLE_ID)) {
            return;
        }
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            .${INTERACTIVE_CLASS} {
                cursor: pointer;
                text-decoration: underline;
                text-decoration-thickness: 1px;
                text-decoration-style: dotted;
                text-underline-offset: 3px;
            }
            .${INTERACTIVE_CLASS}:focus {
                outline: 2px solid rgba(37, 99, 235, 0.75);
                outline-offset: 2px;
            }
            #${BUBBLE_ID} {
                position: fixed;
                z-index: 2147483640;
                width: min(340px, calc(100vw - 24px));
                max-height: min(420px, calc(100vh - 24px));
                overflow: auto;
                border: 1px solid rgba(148, 163, 184, 0.45);
                border-radius: 8px;
                background: #ffffff;
                color: #0f172a;
                box-shadow: 0 18px 48px rgba(15, 23, 42, 0.22);
                padding: 12px;
                font-size: 13px;
                line-height: 1.45;
            }
            body.dark-mode #${BUBBLE_ID} {
                background: #111827;
                color: #e5e7eb;
                border-color: rgba(148, 163, 184, 0.35);
                box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
            }
            #${BUBBLE_ID} .vocab-bubble-head {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 10px;
                margin-bottom: 8px;
            }
            #${BUBBLE_ID} .vocab-term {
                margin: 0;
                font-size: 16px;
                font-weight: 700;
                overflow-wrap: anywhere;
            }
            #${BUBBLE_ID} .vocab-meta {
                color: #64748b;
                font-size: 12px;
                margin-top: 2px;
                overflow-wrap: anywhere;
            }
            body.dark-mode #${BUBBLE_ID} .vocab-meta {
                color: #94a3b8;
            }
            #${BUBBLE_ID} .vocab-close {
                width: 28px;
                height: 28px;
                border: 1px solid rgba(148, 163, 184, 0.55);
                border-radius: 6px;
                background: transparent;
                color: inherit;
                cursor: pointer;
                font-size: 18px;
                line-height: 1;
            }
            #${BUBBLE_ID} .vocab-head-actions {
                display: flex;
                gap: 6px;
            }
            #${BUBBLE_ID} .vocab-speak {
                width: 28px;
                height: 28px;
                border: 1px solid rgba(148, 163, 184, 0.55);
                border-radius: 6px;
                background: transparent;
                color: inherit;
                cursor: pointer;
                font-size: 14px;
                line-height: 1;
            }
            #${BUBBLE_ID} .vocab-section {
                margin-top: 8px;
            }
            #${BUBBLE_ID} .vocab-label {
                color: #64748b;
                font-size: 12px;
                font-weight: 700;
                margin-bottom: 2px;
            }
            body.dark-mode #${BUBBLE_ID} .vocab-label {
                color: #94a3b8;
            }
            #${BUBBLE_ID} .vocab-text {
                overflow-wrap: anywhere;
                white-space: pre-wrap;
            }
            #${BUBBLE_ID} .vocab-part {
                border-top: 1px solid rgba(148, 163, 184, 0.25);
                padding-top: 7px;
                margin-top: 7px;
            }
            #${BUBBLE_ID} .vocab-autosave {
                display: flex;
                align-items: center;
                gap: 4px;
                margin-right: auto;
                font-size: 12px;
                color: #64748b;
                cursor: pointer;
            }
            body.dark-mode #${BUBBLE_ID} .vocab-autosave {
                color: #94a3b8;
            }
            #${BUBBLE_ID} .vocab-actions {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 8px;
                margin-top: 12px;
            }
            #${BUBBLE_ID} .vocab-add {
                border: 1px solid rgba(37, 99, 235, 0.85);
                border-radius: 6px;
                background: #2563eb;
                color: #ffffff;
                cursor: pointer;
                font-size: 13px;
                font-weight: 700;
                padding: 6px 10px;
            }
            #${BUBBLE_ID} .vocab-add:disabled {
                cursor: default;
                opacity: 0.75;
            }
            #${BUBBLE_ID} .vocab-translate {
                border: 1px solid rgba(148, 163, 184, 0.55);
                border-radius: 6px;
                background: transparent;
                color: inherit;
                cursor: pointer;
                font-size: 13px;
                padding: 4px 10px;
            }
            #${BUBBLE_ID} .vocab-translate:disabled {
                cursor: default;
                opacity: 0.75;
            }
            #${BUBBLE_ID} .vocab-translate-link {
                color: #2563eb;
                font-size: 13px;
            }
            body.dark-mode #${BUBBLE_ID} .vocab-translate-link {
                color: #93c5fd;
            }
            #${BUBBLE_ID} .vocab-translation .vocab-meta {
                margin-top: 4px;
                font-size: 12px;
                color: #64748b;
            }
        `;
        document.head.appendChild(style);
    }

    const AUTO_SAVE_KEY = 'ielts-vi.dict.autoSaveLookups';

    // Saving every word the reader looks up is on by default; the reader can
    // switch it off from the popup. Stored per browser profile.
    function isAutoSaveEnabled() {
        try {
            return global.localStorage?.getItem(AUTO_SAVE_KEY) !== '0';
        } catch (_) {
            return true;
        }
    }

    function setAutoSaveEnabled(enabled) {
        try {
            global.localStorage?.setItem(AUTO_SAVE_KEY, enabled ? '1' : '0');
        } catch (_) {
            // Storage unavailable: the choice lasts for this popup only.
        }
    }

    function isEnabled() {
        return !currentOptions || typeof currentOptions.isEnabled !== 'function'
            ? true
            : currentOptions.isEnabled() === true;
    }

    function getRoots() {
        const roots = currentOptions && currentOptions.roots && typeof currentOptions.roots === 'object'
            ? currentOptions.roots
            : {};
        return Object.values(roots).filter((node) => node && node.nodeType === Node.ELEMENT_NODE);
    }

    function isManagedHighlight(node) {
        if (!node || !(node instanceof HTMLElement) || !node.matches('.hl')) {
            return false;
        }
        const roots = getRoots();
        return roots.some((root) => root.contains(node));
    }

    function getHighlightFromEvent(event) {
        const target = event && event.target instanceof HTMLElement
            ? event.target.closest('.hl')
            : null;
        return isManagedHighlight(target) ? target : null;
    }

    function getLookupService() {
        return currentOptions.lookupService || global.DictionaryService || null;
    }

    function lookupTerm(term) {
        const service = getLookupService();
        if (!service || typeof service.lookup !== 'function') {
            return {
                found: false,
                requested: cleanText(term),
                term: cleanText(term),
                reason: 'dictionary_unavailable'
            };
        }
        try {
            if (typeof service.init === 'function') {
                service.init();
            }
            return service.lookup(term);
        } catch (error) {
            console.warn('[ReviewHighlightDictionary] lookup failed:', error);
            return {
                found: false,
                requested: cleanText(term),
                term: cleanText(term),
                reason: 'lookup_error'
            };
        }
    }

    function ensureBubble() {
        ensureStyle();
        let bubble = document.getElementById(BUBBLE_ID);
        if (bubble) {
            return bubble;
        }
        bubble = document.createElement('div');
        bubble.id = BUBBLE_ID;
        bubble.setAttribute('role', 'dialog');
        bubble.setAttribute('aria-live', 'polite');
        bubble.style.display = 'none';
        document.body.appendChild(bubble);
        bubble.addEventListener('click', (event) => {
            const closeButton = event.target instanceof HTMLElement
                ? event.target.closest('[data-vocab-close]')
                : null;
            if (closeButton) {
                closeBubble();
                return;
            }
            const autoSaveToggle = event.target instanceof HTMLInputElement
                && event.target.matches('[data-vocab-autosave]')
                ? event.target
                : null;
            if (autoSaveToggle) {
                setAutoSaveEnabled(autoSaveToggle.checked);
                if (autoSaveToggle.checked && activePopup && activePopup.state === 'uncollected'
                    && activePopup.lookup && activePopup.lookup.found) {
                    saveActiveLookup(activePopup.button);
                }
                return;
            }
            const speakButton = event.target instanceof HTMLElement
                ? event.target.closest('[data-vocab-speak]')
                : null;
            if (speakButton) {
                global.WordPronunciation?.speak(speakButton.dataset.vocabSpeak);
                return;
            }
            const translateButton = event.target instanceof HTMLElement
                ? event.target.closest('[data-vocab-translate]')
                : null;
            if (translateButton && !translateButton.disabled) {
                translateActive(translateButton);
                return;
            }
            const addButton = event.target instanceof HTMLElement
                ? event.target.closest('[data-vocab-add]')
                : null;
            if (addButton && activePopup && activePopup.button === addButton && !addButton.disabled) {
                if (activePopup.state === 'read-failed') {
                    refreshCollectionState(activePopup);
                } else {
                    saveActiveLookup(addButton);
                }
            }
        });
        return bubble;
    }

    function activeLocale() {
        const i18n = global && global.AppI18n;
        return i18n && typeof i18n.getLocale === 'function' ? i18n.getLocale() : 'zh-CN';
    }

    // Chinese stays the primary meaning in the zh-CN interface (upstream
    // behaviour). In other interfaces a Vietnamese meaning, when present,
    // replaces the Chinese one; Chinese is still shown when it is all we have.
    function shouldShowZh(lookup) {
        return !!(lookup && lookup.zh) && (activeLocale() === 'zh-CN' || !lookup.vi);
    }

    function renderViSection(lookup) {
        if (!lookup || !lookup.vi) {
            return '';
        }
        return `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.vi', null, '越南语释义')}</div><div class="vocab-text">${escapeHtml(lookup.vi)}</div></div>`;
    }

    function viSourceLine(lookup) {
        const sources = lookup && Array.isArray(lookup.viSources) ? lookup.viSources : [];
        return sources
            .map((meta) => `${meta.name}${meta.license ? ` · ${meta.license}` : ''}`)
            .join('; ');
    }

    function preferredMeaning(lookup) {
        if (!lookup) {
            return '';
        }
        if (activeLocale() !== 'zh-CN' && lookup.vi) {
            return lookup.vi;
        }
        return lookup.zh || lookup.vi || '';
    }

    function renderPart(part) {
        if (!part) {
            return '';
        }
        const meta = [part.phonetic ? `/${part.phonetic}/` : '', part.pos || '', part.sourceLabel || '']
            .filter(Boolean)
            .join(' · ');
        return `
            <div class="vocab-part">
                <div class="vocab-term">${escapeHtml(part.term || part.lemma || part.requested)}</div>
                ${meta ? `<div class="vocab-meta">${escapeHtml(meta)}</div>` : ''}
                ${activeLocale() === 'zh-CN' ? '' : renderViSection(part)}
                ${shouldShowZh(part) ? `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.zh', null, '中文释义')}</div><div class="vocab-text">${escapeHtml(part.zh)}</div></div>` : ''}
                ${activeLocale() === 'zh-CN' ? renderViSection(part) : ''}
                ${part.en ? `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.en', null, '英文释义')}</div><div class="vocab-text">${escapeHtml(part.en)}</div></div>` : ''}
            </div>
        `;
    }

    // Phrases and sentences get a translate action. The on-device translator
    // runs only when the learner presses the button; without one, the popup
    // shows a Google Translate link, so the text leaves the device only if the
    // learner opens it.
    function renderTranslateSection(text) {
        const translator = global.SentenceTranslator;
        if (!translator || !translator.isPhrase(text)) {
            return '';
        }
        const action = translator.hasOnDevice()
            ? `<button class="vocab-translate" type="button" data-vocab-translate>${rhdT('dict.translate', null, '翻译这句话')}</button>`
            : translateLink(text);
        return `
            <div class="vocab-section vocab-translation" data-vocab-translation>
                <div class="vocab-label">${rhdT('dict.label.translation', null, '句子翻译')}</div>
                <div class="vocab-text" data-vocab-translation-text>${action}</div>
            </div>
        `;
    }

    function translateLink(text) {
        const url = global.SentenceTranslator.googleTranslateUrl(text);
        return `<a class="vocab-translate-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${rhdT('dict.translateOnline', null, '在 Google 翻译中打开')}</a>`;
    }

    async function translateActive(button) {
        const popup = activePopup;
        const holder = button.closest('[data-vocab-translation-text]');
        if (!popup || !holder) {
            return;
        }
        const text = cleanText(popup.highlight && popup.highlight.textContent);
        button.disabled = true;
        button.textContent = rhdT('dict.translating', null, '正在翻译…');
        try {
            const result = await global.SentenceTranslator.translate(text);
            if (!isActivePopup(popup)) return;
            holder.innerHTML = `${escapeHtml(result.text)}<div class="vocab-meta">${rhdT('dict.translationNote', null, '机器翻译，在本设备上完成，仅供参考')}</div>`;
        } catch (error) {
            if (!isActivePopup(popup)) return;
            holder.innerHTML = `<div class="vocab-meta">${rhdT('dict.translateFailed', null, '本设备暂时无法翻译。')}</div>${translateLink(text)}`;
        }
    }

    function renderLookup(lookup) {
        const found = lookup && lookup.found;
        const term = cleanText((lookup && (lookup.term || lookup.requested)) || '');
        const meta = found && !Array.isArray(lookup.parts)
            ? [lookup.phonetic ? `/${lookup.phonetic}/` : '', lookup.pos || '', lookup.sourceLabel || rhdT('dict.localSource', null, '本地词典')]
                .filter(Boolean)
                .join(' · ')
            : '';
        const sourceLine = found && lookup.sourceLabel
            ? [`${lookup.sourceLabel}${lookup.license ? ` · ${lookup.license}` : ''}`, viSourceLine(lookup)]
                .filter((line, index, all) => line && all.indexOf(line) === index)
                .join('; ')
            : '';
        const body = !found
            ? `
                <div class="vocab-section">
                    <div class="vocab-label">${rhdT('dict.localSource', null, '本地词典')}</div>
                    <div class="vocab-text">${rhdT('dict.notFound', null, '未收录该高亮内容。可先加入阅读高亮生词，后续手动补充释义。')}</div>
                </div>
            `
            : (Array.isArray(lookup.parts) && lookup.parts.length
                ? lookup.parts.map(renderPart).join('')
                : `
                    ${activeLocale() === 'zh-CN' ? '' : renderViSection(lookup)}
                    ${shouldShowZh(lookup) ? `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.zh', null, '中文释义')}</div><div class="vocab-text">${escapeHtml(lookup.zh)}</div></div>` : ''}
                    ${activeLocale() === 'zh-CN' ? renderViSection(lookup) : ''}
                    ${lookup.en ? `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.en', null, '英文释义')}</div><div class="vocab-text">${escapeHtml(lookup.en)}</div></div>` : ''}
                    ${lookup.example ? `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.example', null, '例句')}</div><div class="vocab-text">${escapeHtml(lookup.example)}</div></div>` : ''}
                    ${sourceLine ? `<div class="vocab-section"><div class="vocab-label">${rhdT('dict.label.source', null, '来源')}</div><div class="vocab-text">${escapeHtml(sourceLine)}</div></div>` : ''}
                `);

        return `
            <div class="vocab-bubble-head">
                <div>
                    <h4 class="vocab-term">${escapeHtml(term || lookup.requested || rhdT('dict.highlightTerm', null, '高亮词'))}</h4>
                    ${meta ? `<div class="vocab-meta">${escapeHtml(meta)}</div>` : ''}
                </div>
                <div class="vocab-head-actions">
                    ${found && (term || lookup.requested) && global.WordPronunciation?.isAvailable?.()
                        ? `<button class="vocab-speak" type="button" data-vocab-speak="${escapeHtml(term || lookup.requested)}" aria-label="${rhdT('rv.speak', null, '发音')}" title="${rhdT('rv.speak', null, '发音')}">🔊</button>`
                        : ''}
                    <button class="vocab-close" type="button" data-vocab-close aria-label="${rhdT('common.close', null, '关闭')}">×</button>
                </div>
            </div>
            ${body}
            ${renderTranslateSection(term || lookup.requested)}
            <div class="vocab-actions">
                <label class="vocab-autosave"><input type="checkbox" data-vocab-autosave ${isAutoSaveEnabled() ? 'checked' : ''}> ${rhdT('dict.autoSave', null, '自动加入查过的词')}</label>
                <button class="vocab-add" type="button" data-vocab-add disabled>${rhdT('dict.reading', null, '正在读取…')}</button>
            </div>
        `;
    }

    function positionBubble(bubble, highlight) {
        const rect = highlight.getBoundingClientRect();
        bubble.style.display = 'block';
        bubble.style.left = '0px';
        bubble.style.top = '0px';
        const margin = 12;
        const bubbleRect = bubble.getBoundingClientRect();
        let left = rect.left + (rect.width / 2) - (bubbleRect.width / 2);
        left = Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - bubbleRect.width - margin));
        let top = rect.bottom + 8;
        if (top + bubbleRect.height + margin > window.innerHeight) {
            top = rect.top - bubbleRect.height - 8;
        }
        top = Math.min(Math.max(margin, top), Math.max(margin, window.innerHeight - bubbleRect.height - margin));
        bubble.style.left = `${Math.round(left)}px`;
        bubble.style.top = `${Math.round(top)}px`;
    }

    function openBubble(highlight) {
        if (!isEnabled() || !highlight) {
            return;
        }
        const term = cleanText(highlight.textContent);
        if (!term) {
            return;
        }
        const popup = { highlight, lookup: null, payload: null, button: null, state: 'loading' };
        activePopup = popup;
        const bubble = ensureBubble();
        if (!getLookupService() && typeof global.ensureReadingDictionary === 'function') {
            bubble.textContent = rhdT('dict.loading', null, '正在加载词典…');
            positionBubble(bubble, highlight);
            global.ensureReadingDictionary().then(() => {
                if (isActivePopup(popup)) openBubble(highlight);
            }).catch(() => {
                if (isActivePopup(popup)) bubble.textContent = rhdT('dict.loadFailed', null, '词典加载失败，请再次点击生词重试。');
            });
        } else {
            popup.lookup = lookupTerm(term);
            bubble.innerHTML = renderLookup(popup.lookup);
            popup.button = bubble.querySelector('[data-vocab-add]');
            positionBubble(bubble, highlight);
            refreshCollectionState(popup);
        }
        if (!outsideHandlerAttached) {
            outsideHandlerAttached = true;
            document.addEventListener('click', handleOutsideClick, true);
            document.addEventListener('keydown', handleDocumentKeydown, true);
            window.addEventListener('resize', closeBubble);
            window.addEventListener('scroll', handleOutsideScroll, true);
        }
    }

    function detachOutsideHandlers() {
        if (outsideHandlerAttached) {
            outsideHandlerAttached = false;
            document.removeEventListener('click', handleOutsideClick, true);
            document.removeEventListener('keydown', handleDocumentKeydown, true);
            window.removeEventListener('resize', closeBubble);
            window.removeEventListener('scroll', handleOutsideScroll, true);
        }
    }

    function closeBubble() {
        const bubble = document.getElementById(BUBBLE_ID);
        if (bubble) {
            bubble.style.display = 'none';
            bubble.innerHTML = '';
        }
        detachOutsideHandlers();
        activePopup = null;
    }

    function isScrollbarClick(event, bubble) {
        if (!bubble || bubble.style.display === 'none') {
            return false;
        }
        const rect = bubble.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) {
            return false;
        }
        const style = window.getComputedStyle(bubble);
        const overflowY = style.overflowY;
        if (overflowY !== 'auto' && overflowY !== 'scroll') {
            return false;
        }
        const clientX = event.clientX != null ? event.clientX : 0;
        const clientY = event.clientY != null ? event.clientY : 0;
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
            return false;
        }
        var scrollbarWidth = bubble.offsetWidth - bubble.clientWidth;
        if (scrollbarWidth > 0 && clientX >= rect.right - scrollbarWidth && clientX <= rect.right) {
            return true;
        }
        var overflowX = style.overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') {
            var scrollbarHeight = bubble.offsetHeight - bubble.clientHeight;
            if (scrollbarHeight > 0 && clientY >= rect.bottom - scrollbarHeight && clientY <= rect.bottom) {
                return true;
            }
        }
        return false;
    }

    function handleOutsideClick(event) {
        const bubble = document.getElementById(BUBBLE_ID);
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (!bubble || bubble.style.display === 'none' || !target) {
            return;
        }
        if (bubble.contains(target) || target.closest(`.${INTERACTIVE_CLASS}`)) {
            return;
        }
        if (isScrollbarClick(event, bubble)) {
            return;
        }
        closeBubble();
    }

    function handleDocumentKeydown(event) {
        if (event.key === 'Escape') {
            closeBubble();
            return;
        }
        if (event.key !== 'Enter' && event.key !== ' ') {
            return;
        }
        const highlight = getHighlightFromEvent(event);
        if (highlight) {
            event.preventDefault();
            openBubble(highlight);
        }
    }

    function handleOutsideScroll(event) {
        const bubble = document.getElementById(BUBBLE_ID);
        if (!bubble || bubble.style.display === 'none') {
            return;
        }
        if (event.target instanceof Node && bubble.contains(event.target)) {
            return;
        }
        closeBubble();
    }

    function isActivePopup(popup) {
        return activePopup === popup && popup.highlight.isConnected && isEnabled();
    }

    function buildVocabPayload(popup) {
        const lookup = popup.lookup || {};
        const context = currentOptions && typeof currentOptions.getContext === 'function'
            ? currentOptions.getContext()
            : {};
        const selectedText = cleanText(popup.highlight.textContent);
        return {
            word: cleanText(lookup.term || lookup.lemma || selectedText),
            selectedText,
            meaning: cleanText(preferredMeaning(lookup)),
            definition: cleanText(lookup.en || ''),
            phonetic: cleanText(lookup.phonetic || ''),
            partOfSpeech: cleanText(lookup.pos || ''),
            source: lookup.source || 'local',
            sourceLabel: lookup.sourceLabel || '本地词典',
            license: lookup.license || '',
            example: cleanText(lookup.example || ''),
            tags: Array.isArray(lookup.tags) ? lookup.tags.slice() : [],
            context: context && typeof context === 'object' ? { ...context } : {}
        };
    }

    function collectionTarget(payload) {
        const context = payload.context || {};
        if (!context.examId || context.libraryConfigurationId === undefined) return null;
        const configurationId = context.libraryConfigurationId;
        return {
            source: configurationId == null || configurationId === ''
                ? { kind: 'builtin', id: 'default' }
                : { kind: 'imported', id: String(configurationId).trim() },
            article: { examId: String(context.examId), title: String(context.title || '') }
        };
    }

    async function refreshCollectionState(popup) {
        if (!isActivePopup(popup)) return;
        const button = popup.button;
        popup.state = 'loading';
        button.textContent = rhdT('dict.reading', null, '正在读取…');
        button.title = '';
        button.disabled = true;
        try {
            // Capture the same term and source/article context that an explicit
            // save will use, before any asynchronous work can change the page.
            if (!popup.payload) popup.payload = buildVocabPayload(popup);
            const target = collectionTarget(popup.payload);
            const appData = global.AppData;
            if (!target || !appData || !appData.vocab) throw new Error('Vocabulary state unavailable');
            await appData.ready;
            const vocab = appData.vocab;
            const model = vocab.readingModel;
            const articleId = model.articleId(target.source, target.article.examId);
            const termId = model.termId(popup.payload.word);
            const { snapshot } = await vocab.getReadingSnapshot();
            // A canonical word in another article or list is not a collection
            // in this article. The shared query also validates its live owner.
            const collected = model.query(snapshot, { articleId }).terms.some(entry => entry.term.id === termId);
            if (!isActivePopup(popup)) return;
            popup.state = collected ? 'collected' : 'uncollected';
            button.textContent = collected ? rhdT('dict.added', null, '已加入') : rhdT('dict.add', null, '加入生词本');
            button.disabled = collected;
            if (!collected && isAutoSaveEnabled() && popup.lookup && popup.lookup.found) {
                await saveActiveLookup(button);
            }
        } catch (error) {
            if (!isActivePopup(popup)) return;
            const unavailable = error && error.code === 'BACKEND_UNAVAILABLE';
            popup.state = unavailable ? 'reload-required' : 'read-failed';
            button.textContent = unavailable ? rhdT('dict.reloadPage', null, '请刷新页面后重试') : rhdT('dict.readFailed', null, '读取失败，点击重试');
            button.title = unavailable ? button.textContent : rhdT('dict.statusUnknown', null, '无法确认收藏状态，请点击重试。');
            button.disabled = unavailable;
        }
    }

    async function writeAppDataVocab(payload) {
        if (!payload || !payload.word || !global.AppData || !global.AppData.vocab) return false;
        const key = String(payload.word).trim().toLowerCase();
        const now = new Date().toISOString();
        await global.AppData.ready;
        const word = {
            id: `reading-highlight-${key.replace(/[^a-z0-9]+/g, '-')}`,
            word: payload.word,
            meaning: payload.meaning || payload.definition || rhdT('vocab.meaningPending', null, '待补充释义'),
            example: payload.example || '',
            note: [
                payload.partOfSpeech ? rhdT('vocab.note.pos', { value: payload.partOfSpeech }, '词性: {value}') : '',
                payload.selectedText && payload.selectedText !== payload.word ? rhdT('vocab.note.highlight', { value: payload.selectedText }, '原高亮: {value}') : '',
                payload.sourceLabel ? rhdT('vocab.note.source', { value: payload.sourceLabel }, '来源: {value}') : ''
            ].filter(Boolean).join(rhdT('vocab.note.separator', null, '；')),
            source: 'reading-highlight',
            updatedAt: now
        };
        if (payload.phonetic) {
            word.phonetic = payload.phonetic;
        }
        const target = collectionTarget(payload);
        if (!target) return false;
        const observed = await global.AppData.vocab.getReadingSnapshot();
        const receipt = await global.AppData.vocab.mutateReading('collect', {
            ...target,
            word,
            manual: true,
            at: now
        }, { observedRevision: observed.revision, observedGeneration: observed.generation });
        return Boolean(receipt && receipt.saved === true);
    }

    function createRequestId() {
        try {
            if (global.crypto && typeof global.crypto.randomUUID === 'function') {
                return `vocab-highlight-${global.crypto.randomUUID()}`;
            }
        } catch (_) {
            // use timestamp fallback
        }
        return `vocab-highlight-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    function settleSaveRequest(requestId, succeeded, errorCode = '') {
        const id = String(requestId || '').trim();
        const pending = pendingSaveRequests.get(id);
        if (!id || !pending) return false;
        pendingSaveRequests.delete(id);
        clearTimeout(pending.timer);
        pending.resolve({ saved: Boolean(succeeded), errorCode: String(errorCode || '') });
        return true;
    }

    function handleSaveOutcome(payload, succeeded) {
        const requestId = payload && payload.requestId != null ? String(payload.requestId).trim() : '';
        return settleSaveRequest(requestId, succeeded, payload && payload.errorCode);
    }

    function postVocabPayload(payload) {
        if (!currentOptions || typeof currentOptions.postMessage !== 'function') return null;
        const requestId = createRequestId();
        const requestPayload = { ...payload, requestId };
        const outcome = new Promise((resolve) => {
            const timer = setTimeout(() => {
                pendingSaveRequests.delete(requestId);
                resolve({ saved: false, errorCode: 'timeout' });
            }, 5000);
            pendingSaveRequests.set(requestId, { resolve, timer });
        });
        let delivered = false;
        try {
            delivered = currentOptions.postMessage(VOCAB_MESSAGE_TYPE, requestPayload) !== false;
        } catch (_) {
            delivered = false;
        }
        if (!delivered) {
            settleSaveRequest(requestId, false);
            return null;
        }
        return outcome;
    }

    async function saveActiveLookup(button) {
        const popup = activePopup;
        if (!popup || !isActivePopup(popup) || popup.button !== button || button.disabled
            || (popup.state !== 'uncollected' && popup.state !== 'save-failed')) return;
        const payload = popup.payload;
        if (!payload.word) {
            return;
        }
        popup.state = 'saving';
        if (button instanceof HTMLButtonElement) {
            button.textContent = rhdT('dict.saving', null, '保存中…');
            button.disabled = true;
        }
        const hostOutcome = postVocabPayload(payload);
        const hostResult = hostOutcome ? await hostOutcome : null;
        let persisted = Boolean(hostResult && hostResult.saved);
        let errorCode = hostResult && hostResult.errorCode || '';
        if (!hostOutcome) {
            try { persisted = await writeAppDataVocab(payload); } catch (error) {
                persisted = false;
                errorCode = error && error.code || '';
            }
        }
        if (isActivePopup(popup) && button instanceof HTMLButtonElement) {
            popup.state = persisted ? 'collected' : 'save-failed';
            const unavailable = errorCode === 'BACKEND_UNAVAILABLE';
            button.textContent = persisted ? rhdT('dict.added', null, '已加入') : unavailable
                ? (hostOutcome ? rhdT('dict.reloadHost', null, '请刷新主页并重开阅读页后重试') : rhdT('dict.reloadPage', null, '请刷新页面后重试'))
                : rhdT('dict.saveFailed', null, '保存失败');
            button.title = !persisted && unavailable ? button.textContent : '';
            button.disabled = persisted;
        }
    }

    function enhance(options = {}) {
        currentOptions = { ...currentOptions, ...options };
        ensureStyle();
        closeBubble();
        const enabled = isEnabled();
        getRoots().forEach((root) => {
            root.querySelectorAll('.hl').forEach((node) => {
                if (!(node instanceof HTMLElement)) {
                    return;
                }
                node.classList.toggle(INTERACTIVE_CLASS, enabled);
                if (enabled) {
                    node.setAttribute('tabindex', '0');
                    node.setAttribute('role', 'button');
                    node.setAttribute('aria-label', rhdT('dict.viewMeaning', { text: cleanText(node.textContent) }, '查看释义：{text}'));
                } else {
                    node.removeAttribute('tabindex');
                    node.removeAttribute('role');
                    node.removeAttribute('aria-label');
                }
            });
        });
    }

    function attach(options = {}) {
        currentOptions = { ...currentOptions, ...options };
        ensureStyle();
        if (attach._attached) {
            enhance(options);
            return;
        }
        attach._attached = true;
        document.addEventListener('click', (event) => {
            const highlight = getHighlightFromEvent(event);
            if (!highlight || !isEnabled()) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            openBubble(highlight);
        });
        enhance(options);
    }

    const api = {
        attach,
        enhance,
        close: closeBubble,
        handleSaveOutcome,
        messageType: VOCAB_MESSAGE_TYPE
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        global.ReviewHighlightDictionary = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
