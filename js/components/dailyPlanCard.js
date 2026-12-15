(function initDailyPlanCard(global) {
    'use strict';

    // "Today's plan" card on the overview page. It reads what is already
    // stored (vocabulary schedule, reading review queue, practice records,
    // grammar progress) and lists what is worth doing today. It schedules
    // nothing itself: every count comes from the owning module.

    var GRAMMAR_PROGRESS_KEY = 'ielts-vi.grammar.progress';
    var CARD_SELECTOR = '#daily-plan-card';

    function dpT(key, params, fallback) {
        var i18n = global && global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        var template = String(fallback == null ? key : fallback);
        if (!params || typeof params !== 'object') return template;
        return template.replace(/\{(\w+)\}/g, function (match, name) {
            return params[name] !== undefined && params[name] !== null ? String(params[name]) : match;
        });
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function localDateKey(value) {
        var date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        var month = String(date.getMonth() + 1).padStart(2, '0');
        var day = String(date.getDate()).padStart(2, '0');
        return date.getFullYear() + '-' + month + '-' + day;
    }

    function isToday(value, now) {
        return !!value && localDateKey(value) === localDateKey(now);
    }

    function count(value) {
        var number = Number(value);
        return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
    }

    // Pure: turns the collected facts into plan items. Each item has a kind,
    // a done flag, a label key with its params, and an action id.
    function buildPlan(facts, now) {
        facts = facts || {};
        now = now || new Date();
        var items = [];

        var vocab = facts.vocab;
        if (vocab && vocab.available) {
            var due = count(vocab.due);
            var fresh = count(vocab.fresh);
            var reviewedToday = count(vocab.reviewedToday);
            var vocabItem = { kind: 'vocab', action: 'open-vocab', done: false, key: '', params: {} };
            if (due > 0) {
                vocabItem.key = 'plan.vocab.review';
                vocabItem.params = { count: due };
            } else if (reviewedToday > 0 || fresh === 0) {
                vocabItem.key = 'plan.vocab.done';
                vocabItem.params = { count: reviewedToday };
                vocabItem.done = true;
            } else {
                vocabItem.key = 'plan.vocab.learn';
                vocabItem.params = { count: fresh };
            }
            items.push(vocabItem);
        }

        var review = facts.review;
        if (review && review.available) {
            var dueNow = count(review.dueNow);
            var completedToday = count(review.completedToday);
            if (dueNow > 0) {
                items.push({ kind: 'review', action: 'open-review', done: false, key: 'plan.review.due', params: { count: dueNow } });
            } else if (completedToday > 0) {
                items.push({ kind: 'review', action: 'open-review', done: true, key: 'plan.review.done', params: { count: completedToday } });
            }
        }

        var practice = facts.practice;
        if (practice && practice.available) {
            var practicedToday = count(practice.today);
            items.push(practicedToday > 0
                ? { kind: 'practice', action: 'open-practice', done: true, key: 'plan.practice.done', params: { count: practicedToday } }
                : { kind: 'practice', action: 'open-practice', done: false, key: 'plan.practice.todo', params: {} });
        }

        var grammar = facts.grammar;
        if (grammar && grammar.available && Array.isArray(grammar.lessons) && grammar.lessons.length) {
            var progress = grammar.progress || {};
            var studiedToday = grammar.lessons.filter(function (lesson) {
                return progress[lesson.id] && isToday(progress[lesson.id].completedAt, now);
            });
            if (studiedToday.length) {
                items.push({ kind: 'grammar', action: 'open-grammar', done: true, key: 'plan.grammar.done', params: { title: studiedToday[0].title }, lessonId: studiedToday[0].id });
            } else {
                var next = grammar.lessons.find(function (lesson) { return !progress[lesson.id]; });
                if (!next) {
                    // Every lesson tried once: suggest the one with the lowest share of right answers.
                    next = grammar.lessons.slice().sort(function (a, b) {
                        var ra = progress[a.id], rb = progress[b.id];
                        return (ra.bestScore / (ra.total || 1)) - (rb.bestScore / (rb.total || 1));
                    })[0];
                }
                items.push({ kind: 'grammar', action: 'open-grammar', done: false, key: progress[next.id] ? 'plan.grammar.revisit' : 'plan.grammar.next', params: { title: next.title }, lessonId: next.id });
            }
        }

        var doneCount = items.filter(function (item) { return item.done; }).length;
        return { items: items, done: doneCount, total: items.length };
    }

    function readGrammarProgress() {
        try {
            var raw = global.localStorage && global.localStorage.getItem(GRAMMAR_PROGRESS_KEY);
            var parsed = raw ? JSON.parse(raw) : {};
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (_) {
            return {};
        }
    }

    function ensureGroup(name) {
        if (global.AppLazyLoader && typeof global.AppLazyLoader.ensureGroup === 'function') {
            return Promise.resolve(global.AppLazyLoader.ensureGroup(name));
        }
        return Promise.resolve();
    }

    function settle(promise) {
        return Promise.resolve().then(function () { return promise(); }).catch(function (error) {
            if (global.console && typeof global.console.warn === 'function') {
                global.console.warn('[DailyPlan] 读取数据失败:', error);
            }
            return { available: false };
        });
    }

    var DEFAULT_DAILY_NEW = 20;

    function summarizeWords(words, now, dailyNew) {
        var list = Array.isArray(words) ? words : [];
        var due = 0;
        var fresh = 0;
        var reviewedToday = 0;
        list.forEach(function (word) {
            if (!word) return;
            if (isToday(word.lastReviewed, now)) reviewedToday += 1;
            if (!word.lastReviewed || !word.nextReview) {
                fresh += 1;
                return;
            }
            var next = new Date(word.nextReview);
            if (!Number.isNaN(next.getTime()) && next <= now) due += 1;
        });
        return { available: true, due: due, fresh: Math.min(fresh, dailyNew), reviewedToday: reviewedToday };
    }

    // Uses the vocabulary module when it is already loaded; otherwise reads the
    // stored words directly so the overview does not pull in the whole module.
    function collectVocab(now) {
        var store = global.VocabStore;
        if (store && typeof store.getWords === 'function' && typeof store.getDueWords === 'function') {
            var config = typeof store.getConfig === 'function' ? store.getConfig() : null;
            var dailyNew = config && Number(config.dailyNew) > 0 ? Number(config.dailyNew) : DEFAULT_DAILY_NEW;
            return Promise.resolve(typeof store.init === 'function' ? store.init() : null).then(function () {
                var summary = summarizeWords(store.getWords(), now, dailyNew);
                summary.due = store.getDueWords(now).length;
                return summary;
            });
        }
        var vocab = global.AppData && global.AppData.vocab;
        if (!vocab || typeof vocab.listWords !== 'function') return Promise.resolve({ available: false });
        return Promise.resolve(vocab.listWords()).then(function (result) {
            var words = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
            return summarizeWords(words, now, DEFAULT_DAILY_NEW);
        });
    }

    function collectReview() {
        var practice = global.AppData && global.AppData.practice;
        if (!practice || typeof practice.listReviewQueue !== 'function') return Promise.resolve({ available: false });
        return practice.listReviewQueue().then(function (queue) {
            var stats = (queue && queue.stats) || {};
            return { available: true, dueNow: stats.dueNow, completedToday: stats.completedToday };
        });
    }

    function collectPractice(now) {
        var practice = global.AppData && global.AppData.practice;
        if (!practice || typeof practice.list !== 'function') return Promise.resolve({ available: false });
        return practice.list({ projection: 'light' }).then(function (records) {
            var today = (Array.isArray(records) ? records : []).filter(function (record) {
                return record && isToday(record.completedAt || record.endTime || record.timestamp || record.date, now);
            }).length;
            return { available: true, today: today };
        });
    }

    function collectGrammar() {
        return ensureGroup('grammar-lessons').then(function () {
            var sets = global.__GRAMMAR_LESSONS__ || {};
            var set = sets['vi-VN'];
            if (!set || !Array.isArray(set.lessons)) return { available: false };
            return { available: true, lessons: set.lessons, progress: readGrammarProgress() };
        });
    }

    function collectFacts(now) {
        now = now || new Date();
        return Promise.all([
            settle(function () { return collectVocab(now); }),
            settle(function () { return collectReview(); }),
            settle(function () { return collectPractice(now); }),
            settle(function () { return collectGrammar(); })
        ]).then(function (parts) {
            return { vocab: parts[0], review: parts[1], practice: parts[2], grammar: parts[3] };
        });
    }

    var FALLBACK_TEXT = {
        'plan.vocab.review': 'Review {count} words that are due',
        'plan.vocab.learn': 'Learn {count} new words',
        'plan.vocab.done': 'Vocabulary review done ({count} words today)',
        'plan.review.due': 'Redo {count} readings that are due for review',
        'plan.review.done': 'Reviewed {count} readings today',
        'plan.practice.todo': 'Do one reading or listening test',
        'plan.practice.done': 'Practised {count} times today',
        'plan.grammar.next': 'Grammar lesson: {title}',
        'plan.grammar.revisit': 'Revisit grammar: {title}',
        'plan.grammar.done': 'Grammar done: {title}'
    };

    function itemLabel(item) {
        switch (item.key) {
            case 'plan.vocab.review': return dpT('plan.vocab.review', item.params, FALLBACK_TEXT['plan.vocab.review']);
            case 'plan.vocab.learn': return dpT('plan.vocab.learn', item.params, FALLBACK_TEXT['plan.vocab.learn']);
            case 'plan.vocab.done': return dpT('plan.vocab.done', item.params, FALLBACK_TEXT['plan.vocab.done']);
            case 'plan.review.due': return dpT('plan.review.due', item.params, FALLBACK_TEXT['plan.review.due']);
            case 'plan.review.done': return dpT('plan.review.done', item.params, FALLBACK_TEXT['plan.review.done']);
            case 'plan.practice.todo': return dpT('plan.practice.todo', item.params, FALLBACK_TEXT['plan.practice.todo']);
            case 'plan.practice.done': return dpT('plan.practice.done', item.params, FALLBACK_TEXT['plan.practice.done']);
            case 'plan.grammar.next': return dpT('plan.grammar.next', item.params, FALLBACK_TEXT['plan.grammar.next']);
            case 'plan.grammar.revisit': return dpT('plan.grammar.revisit', item.params, FALLBACK_TEXT['plan.grammar.revisit']);
            case 'plan.grammar.done': return dpT('plan.grammar.done', item.params, FALLBACK_TEXT['plan.grammar.done']);
            default: return item.key;
        }
    }

    function renderPlan(plan) {
        var title = '<div class="daily-plan-head"><h3 class="daily-plan-title">' + escapeHtml(dpT('plan.title', null, "Today's plan")) + '</h3>'
            + (plan.total ? '<span class="daily-plan-count">' + escapeHtml(dpT('plan.progress', { done: plan.done, total: plan.total }, '{done}/{total} done')) + '</span>' : '')
            + '</div>';
        if (!plan.total) {
            return title + '<p class="daily-plan-empty">' + escapeHtml(dpT('plan.empty', null, 'Nothing to plan yet. Start with a test or a vocabulary list.')) + '</p>';
        }
        var rows = plan.items.map(function (item) {
            return '<li class="daily-plan-item' + (item.done ? ' is-done' : '') + '">'
                + '<span class="daily-plan-check" aria-hidden="true">' + (item.done ? '✓' : '○') + '</span>'
                + '<span class="daily-plan-label">' + escapeHtml(itemLabel(item)) + '</span>'
                + '<button type="button" class="btn btn-secondary daily-plan-go" data-plan-action="' + escapeHtml(item.action) + '"'
                + (item.lessonId ? ' data-lesson-id="' + escapeHtml(item.lessonId) + '"' : '') + '>'
                + escapeHtml(item.done ? dpT('plan.again', null, 'Open') : dpT('plan.start', null, 'Start'))
                + '</button></li>';
        }).join('');
        return title + '<ul class="daily-plan-list">' + rows + '</ul>';
    }

    function openVocab() {
        return ensureGroup('vocabulary-tools').then(function () {
            if (global.app && typeof global.app.navigateToView === 'function') global.app.navigateToView('vocab');
            if (global.VocabSessionView && typeof global.VocabSessionView.mount === 'function') {
                global.VocabSessionView.mount('#vocab-view');
            }
        });
    }

    function openReview() {
        if (global.app && typeof global.app.navigateToView === 'function') global.app.navigateToView('practice');
        if (typeof global.togglePracticeReviewMode === 'function'
            && !(typeof global.isPracticeReviewModeEnabled === 'function' && global.isPracticeReviewModeEnabled())) {
            global.togglePracticeReviewMode(true);
        }
        return Promise.resolve();
    }

    function openPractice() {
        if (global.app && typeof global.app.navigateToView === 'function') global.app.navigateToView('browse');
        return Promise.resolve();
    }

    function openGrammar(lessonId) {
        return ensureGroup('more-tools').then(function () {
            if (global.GrammarLessonsView && typeof global.GrammarLessonsView.open === 'function') {
                return global.GrammarLessonsView.open({ fromView: 'overview', lessonId: lessonId || null });
            }
            return null;
        });
    }

    var DailyPlanCard = {
        _sequence: 0,
        _bound: null,

        refresh(options) {
            options = options || {};
            var doc = global.document;
            var container = doc && doc.querySelector(options.selector || CARD_SELECTOR);
            if (!container) return Promise.resolve(null);
            this.bind(container);
            var sequence = ++this._sequence;
            if (!container.innerHTML) {
                container.innerHTML = '<p class="daily-plan-empty">' + escapeHtml(dpT('plan.loading', null, 'Preparing today\'s plan…')) + '</p>';
            }
            var self = this;
            var now = options.now || new Date();
            return collectFacts(now).then(function (facts) {
                if (sequence !== self._sequence) return null;
                var plan = buildPlan(facts, now);
                container.innerHTML = renderPlan(plan);
                return plan;
            });
        },

        bind(container) {
            if (this._bound === container) return;
            this._bound = container;
            container.addEventListener('click', function (event) {
                var button = event.target && event.target.closest ? event.target.closest('[data-plan-action]') : null;
                if (!button) return;
                event.preventDefault();
                var action = button.getAttribute('data-plan-action');
                var run = action === 'open-vocab' ? openVocab()
                    : action === 'open-review' ? openReview()
                        : action === 'open-practice' ? openPractice()
                            : action === 'open-grammar' ? openGrammar(button.getAttribute('data-lesson-id'))
                                : Promise.resolve();
                run.catch(function (error) {
                    if (global.console && typeof global.console.warn === 'function') {
                        global.console.warn('[DailyPlan] 打开失败:', error);
                    }
                    if (typeof global.showMessage === 'function') {
                        global.showMessage(dpT('plan.openFailed', null, 'Could not open this item. Please try again.'), 'warning');
                    }
                });
            });
        }
    };

    DailyPlanCard._internals = { buildPlan: buildPlan, summarizeWords: summarizeWords, renderPlan: renderPlan, collectFacts: collectFacts, localDateKey: localDateKey };
    global.DailyPlanCard = DailyPlanCard;
})(typeof window !== 'undefined' ? window : globalThis);
