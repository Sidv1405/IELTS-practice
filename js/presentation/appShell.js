/* App shell: sidebar navigation, mobile drawer and the new/classic layout switch.
 *
 * The sidebar reuses the original .main-nav buttons (overview, browse,
 * practice, more, settings) and adds items that open features that already
 * exist elsewhere in the app (review mode, vocabulary, grammar, bookshelf,
 * notebook). It adds no feature of its own and removes none.
 */
(function initAppShell(global) {
    'use strict';

    var LAYOUT_KEY = 'atlas.shell.layout';
    var LAYOUT_SIDEBAR = 'sidebar';
    var LAYOUT_CLASSIC = 'classic';
    var DRAWER_QUERY = '(max-width: 960px)';

    // Which sidebar entry stands for each view when nothing more specific was chosen.
    var VIEW_ENTRY = {
        overview: 'view:overview',
        browse: 'view:browse',
        practice: 'view:practice',
        more: 'view:more',
        settings: 'view:settings',
        vocab: 'action:vocab',
        grammar: 'action:grammar',
        bookshelf: 'action:bookshelf',
        'reading-notebook': 'action:notebook'
    };

    // The view each shell action ends on, so a click can stay highlighted.
    var ACTION_VIEW = {
        roadmap: 'overview',
        review: 'practice',
        stats: 'practice',
        history: 'practice',
        vocab: 'vocab',
        grammar: 'grammar',
        bookshelf: 'bookshelf',
        notebook: 'reading-notebook',
        search: 'browse'
    };

    var ENTRY_ALIAS = { history: 'view:practice', search: 'view:browse' };

    var state = { lastEntry: null, observer: null, mounted: false };

    function doc() {
        return global.document || null;
    }

    function shellT(key, params, fallback) {
        var i18n = global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        return fallback == null ? key : fallback;
    }

    function readLayout() {
        try {
            var value = global.localStorage && global.localStorage.getItem(LAYOUT_KEY);
            return value === LAYOUT_CLASSIC ? LAYOUT_CLASSIC : LAYOUT_SIDEBAR;
        } catch (_) {
            return LAYOUT_SIDEBAR;
        }
    }

    function writeLayout(layout) {
        try {
            if (global.localStorage) global.localStorage.setItem(LAYOUT_KEY, layout);
        } catch (_) { /* private mode: the choice lasts for this visit only */ }
    }

    function applyLayout(layout) {
        var d = doc();
        if (!d || !d.body) return;
        var sidebar = layout !== LAYOUT_CLASSIC;
        d.body.classList.toggle('app-shell', sidebar);
        if (!sidebar) setDrawer(false);
        var buttons = d.querySelectorAll('[data-shell-layout]');
        for (var i = 0; i < buttons.length; i += 1) {
            buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-shell-layout') === layout));
        }
    }

    function setLayout(layout) {
        var next = layout === LAYOUT_CLASSIC ? LAYOUT_CLASSIC : LAYOUT_SIDEBAR;
        writeLayout(next);
        applyLayout(next);
        return next;
    }

    function isDrawerMode() {
        try {
            return !!(global.matchMedia && global.matchMedia(DRAWER_QUERY).matches);
        } catch (_) {
            return false;
        }
    }

    function setDrawer(open) {
        var d = doc();
        if (!d || !d.body) return;
        d.body.classList.toggle('sidebar-open', !!open);
        var toggle = d.querySelector('[data-shell-action="toggle-sidebar"]');
        if (toggle) toggle.setAttribute('aria-expanded', String(!!open));
    }

    function navigate(view) {
        var app = global.app;
        if (app && typeof app.navigateToView === 'function') {
            app.navigateToView(view);
            return true;
        }
        if (typeof global.showView === 'function') {
            global.showView(view, false);
            return true;
        }
        return false;
    }

    function ensureGroup(name) {
        var loader = global.AppLazyLoader;
        if (loader && typeof loader.ensureGroup === 'function') return Promise.resolve(loader.ensureGroup(name));
        return Promise.resolve();
    }

    function currentView() {
        var app = global.app;
        return (app && app.currentView) || 'overview';
    }

    function scrollToElement(id) {
        var d = doc();
        var element = d && d.getElementById(id);
        if (element && typeof element.scrollIntoView === 'function') {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    function warn(key, fallback) {
        var message = shellT(key, null, fallback);
        if (typeof global.showMessage === 'function') global.showMessage(message, 'warning');
    }

    // Each action reuses the entry point that the rest of the app already uses.
    var ACTIONS = {
        search: function () {
            navigate('browse');
            var d = doc();
            var input = d && d.getElementById('exam-search-input');
            if (input && typeof input.focus === 'function') {
                input.focus();
                if (typeof input.select === 'function') input.select();
            }
            return Promise.resolve();
        },
        roadmap: function () {
            navigate('overview');
            scrollToElement('daily-plan-card');
            return Promise.resolve();
        },
        review: function () {
            navigate('practice');
            if (typeof global.togglePracticeReviewMode === 'function'
                && !(typeof global.isPracticeReviewModeEnabled === 'function' && global.isPracticeReviewModeEnabled())) {
                global.togglePracticeReviewMode(true);
            }
            return Promise.resolve();
        },
        history: function () {
            navigate('practice');
            scrollToElement('history-list');
            return Promise.resolve();
        },
        stats: function () {
            navigate('practice');
            var d = doc();
            var stats = d && d.querySelector('#practice-view .practice-stats');
            if (stats && typeof stats.scrollIntoView === 'function') {
                stats.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return Promise.resolve();
        },
        vocab: function () {
            return ensureGroup('vocabulary-tools').then(function () {
                navigate('vocab');
                if (global.VocabSessionView && typeof global.VocabSessionView.mount === 'function') {
                    global.VocabSessionView.mount('#vocab-view');
                }
            });
        },
        grammar: function () {
            var fromView = currentView();
            return ensureGroup('more-tools').then(function () {
                if (global.GrammarLessonsView && typeof global.GrammarLessonsView.open === 'function') {
                    return global.GrammarLessonsView.open({ fromView: fromView });
                }
                warn('more.grammarFailed', 'Could not open the grammar lessons. Reload the page and try again.');
                return null;
            });
        },
        bookshelf: function () {
            var fromView = currentView();
            if (global.AppActions && typeof global.AppActions.openBookshelf === 'function') {
                return Promise.resolve(global.AppActions.openBookshelf({ fromView: fromView }));
            }
            return Promise.resolve();
        },
        notebook: function () {
            var fromView = currentView();
            return ensureGroup('reading-library').then(function () {
                return ensureGroup('exam-data');
            }).then(function () {
                if (global.ReadingNotebookView && typeof global.ReadingNotebookView.open === 'function') {
                    return global.ReadingNotebookView.open({ fromView: fromView });
                }
                warn('shell.notebookFailed', 'Could not open the notebook. Reload the page and try again.');
                return null;
            });
        }
    };

    function runAction(name) {
        var action = ACTIONS[name];
        if (!action) return Promise.resolve(false);
        // Actions without a sidebar item of their own light up the item they belong to.
        state.lastEntry = ENTRY_ALIAS[name] || ('action:' + name);
        markCurrent();
        return Promise.resolve().then(action).then(function () {
            markCurrent();
            return true;
        }).catch(function (error) {
            console.warn('[AppShell] action failed:', name, error);
            warn('shell.actionFailed', 'Could not open this page. Please try again.');
            return false;
        });
    }

    function activeViewName() {
        var d = doc();
        var active = d && d.querySelector('#app > .view.active');
        if (!active || !active.id) return null;
        return active.id.replace(/-view$/, '');
    }

    function entryKey(element) {
        var view = element.getAttribute('data-view');
        if (view) return 'view:' + view;
        var action = element.getAttribute('data-shell-action');
        return action ? 'action:' + action : null;
    }

    function entryView(key) {
        if (!key) return null;
        var parts = key.split(':');
        return parts[0] === 'view' ? parts[1] : (ACTION_VIEW[parts[1]] || null);
    }

    // Prefer the entry the learner clicked while it still matches the visible view.
    function currentEntry(view) {
        if (!view) return null;
        if (state.lastEntry && entryView(state.lastEntry) === view) return state.lastEntry;
        return VIEW_ENTRY[view] || null;
    }

    function markCurrent() {
        var d = doc();
        if (!d) return;
        var current = currentEntry(activeViewName());
        var entries = d.querySelectorAll('.main-nav .nav-btn[data-view], .main-nav [data-shell-action]');
        for (var i = 0; i < entries.length; i += 1) {
            if (entryKey(entries[i]) === current) {
                entries[i].setAttribute('aria-current', 'page');
            } else {
                entries[i].removeAttribute('aria-current');
            }
        }
    }

    function handleClick(event) {
        var target = event.target && event.target.closest
            ? event.target.closest('[data-shell-action], [data-shell-layout], .main-nav .nav-btn[data-view]')
            : null;
        if (!target) return;

        var layout = target.getAttribute('data-shell-layout');
        if (layout) {
            setLayout(layout);
            return;
        }

        var action = target.getAttribute('data-shell-action');
        if (action === 'toggle-sidebar') {
            setDrawer(!doc().body.classList.contains('sidebar-open'));
            return;
        }
        if (action === 'close-sidebar') {
            setDrawer(false);
            return;
        }
        if (action) {
            event.preventDefault();
            runAction(action);
        } else {
            // An original nav button: the navigation controller handles it.
            state.lastEntry = entryKey(target);
        }
        if (isDrawerMode()) setDrawer(false);
    }

    function handleKeydown(event) {
        if (!event) return;
        if (event.key === 'Escape' && doc().body.classList.contains('sidebar-open')) {
            setDrawer(false);
            return;
        }
        var key = String(event.key || '').toLowerCase();
        if (key === 'k' && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
            if (!doc().body.classList.contains('app-shell')) return;
            event.preventDefault();
            runAction('search');
        }
    }

    function observeViews() {
        var d = doc();
        var root = d && d.getElementById('app');
        if (!root || typeof global.MutationObserver !== 'function') return;
        state.observer = new global.MutationObserver(markCurrent);
        var views = root.querySelectorAll(':scope > .view');
        for (var i = 0; i < views.length; i += 1) {
            state.observer.observe(views[i], { attributes: true, attributeFilter: ['class'] });
        }
    }

    function mount() {
        var d = doc();
        if (state.mounted || !d || !d.body) return false;
        state.mounted = true;
        applyLayout(readLayout());
        d.addEventListener('click', handleClick);
        d.addEventListener('keydown', handleKeydown);
        observeViews();
        markCurrent();
        return true;
    }

    global.AppShell = {
        mount: mount,
        setLayout: setLayout,
        getLayout: readLayout,
        openSidebar: function () { setDrawer(true); },
        closeSidebar: function () { setDrawer(false); },
        runAction: runAction,
        refresh: markCurrent,
        _internals: { currentEntry: currentEntry, entryView: entryView, state: state, ACTIONS: ACTIONS }
    };

    var d = doc();
    if (d) {
        if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mount);
        else mount();
    }
})(typeof window !== 'undefined' ? window : globalThis);
