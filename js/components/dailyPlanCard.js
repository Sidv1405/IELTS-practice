(function initDailyPlanCard(global) {
    'use strict';

    // "Today's plan" card on the overview page. It reads what is already
    // stored (vocabulary schedule, reading review queue, practice records,
    // grammar progress), lists what is worth doing today, and sums up the
    // learning progress below the list. It schedules nothing itself: every
    // count comes from the owning module.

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
    var DEFAULT_MASTERY_COUNT = 4;
    var WEEK_DAYS = 7;

    // Date keys of the last `length` days, oldest first, ending today.
    function recentDayKeys(now, length) {
        var keys = [];
        for (var offset = length - 1; offset >= 0; offset -= 1) {
            var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 12, 0, 0);
            keys.push(localDateKey(day));
        }
        return keys;
    }

    function collectDays(values, now) {
        var range = recentDayKeys(now, WEEK_DAYS);
        var seen = {};
        values.forEach(function (value) {
            if (!value) return;
            var key = localDateKey(value);
            if (key && range.indexOf(key) !== -1) seen[key] = true;
        });
        return Object.keys(seen).sort();
    }

    function summarizeWords(words, now, dailyNew, masteryCount) {
        var list = Array.isArray(words) ? words : [];
        var mastery = Number(masteryCount) > 0 ? Number(masteryCount) : DEFAULT_MASTERY_COUNT;
        var due = 0;
        var fresh = 0;
        var reviewedToday = 0;
        var total = 0;
        var learned = 0;
        var mastered = 0;
        list.forEach(function (word) {
            if (!word) return;
            total += 1;
            var correct = Number(word.correctCount || 0);
            // Same rules as the vocabulary list view: any review counts as learned,
            // and a word is mastered once it was answered right `masteryCount` times.
            if (word.lastReviewed || word.nextReview || correct > 0) learned += 1;
            if (correct >= mastery) mastered += 1;
            if (isToday(word.lastReviewed, now)) reviewedToday += 1;
            if (!word.lastReviewed || !word.nextReview) {
                fresh += 1;
                return;
            }
            var next = new Date(word.nextReview);
            if (!Number.isNaN(next.getTime()) && next <= now) due += 1;
        });
        return {
            available: true,
            due: due,
            fresh: Math.min(fresh, dailyNew),
            reviewedToday: reviewedToday,
            total: total,
            learned: learned,
            mastered: mastered,
            days: collectDays(list.map(function (word) { return word && word.lastReviewed; }), now)
        };
    }

    // Uses the vocabulary module when it is already loaded; otherwise reads the
    // stored words directly so the overview does not pull in the whole module.
    function collectVocab(now) {
        var store = global.VocabStore;
        if (store && typeof store.getWords === 'function' && typeof store.getDueWords === 'function') {
            var config = typeof store.getConfig === 'function' ? store.getConfig() : null;
            var dailyNew = config && Number(config.dailyNew) > 0 ? Number(config.dailyNew) : DEFAULT_DAILY_NEW;
            var mastery = config && Number(config.masteryCount) > 0 ? Number(config.masteryCount) : DEFAULT_MASTERY_COUNT;
            return Promise.resolve(typeof store.init === 'function' ? store.init() : null).then(function () {
                var summary = summarizeWords(store.getWords(), now, dailyNew, mastery);
                summary.due = store.getDueWords(now).length;
                return summary;
            });
        }
        var vocab = global.AppData && global.AppData.vocab;
        if (!vocab || typeof vocab.listWords !== 'function') return Promise.resolve({ available: false });
        return Promise.resolve(vocab.listWords()).then(function (result) {
            var words = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
            return summarizeWords(words, now, DEFAULT_DAILY_NEW, DEFAULT_MASTERY_COUNT);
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

    function recordTime(record) {
        return record && (record.completedAt || record.endTime || record.timestamp || record.date);
    }

    function collectPractice(now) {
        var practice = global.AppData && global.AppData.practice;
        if (!practice || typeof practice.list !== 'function') return Promise.resolve({ available: false });
        return practice.list({ projection: 'light' }).then(function (records) {
            var list = Array.isArray(records) ? records : [];
            var times = list.map(recordTime);
            var thisWeek = recentDayKeys(now, WEEK_DAYS);
            var lastWeek = recentDayKeys(new Date(now.getFullYear(), now.getMonth(), now.getDate() - WEEK_DAYS, 12), WEEK_DAYS);
            var today = 0;
            var thisWeekCount = 0;
            var lastWeekCount = 0;
            times.forEach(function (time) {
                if (!time) return;
                var key = localDateKey(time);
                if (!key) return;
                if (key === localDateKey(now)) today += 1;
                if (thisWeek.indexOf(key) !== -1) thisWeekCount += 1;
                else if (lastWeek.indexOf(key) !== -1) lastWeekCount += 1;
            });
            return {
                available: true,
                today: today,
                thisWeek: thisWeekCount,
                lastWeek: lastWeekCount,
                days: collectDays(times, now)
            };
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

    // Pure: the learning-progress summary shown under the plan. It covers what
    // the practice records page does not (vocabulary, grammar, weekly rhythm);
    // test scores and streaks stay on that page, which the summary links to.
    function buildProgress(facts, now) {
        facts = facts || {};
        now = now || new Date();
        var tiles = [];
        var activeDays = {};
        function mark(days) {
            (Array.isArray(days) ? days : []).forEach(function (key) { activeDays[key] = true; });
        }

        var vocab = facts.vocab;
        if (vocab && vocab.available && count(vocab.total) > 0) {
            tiles.push({
                kind: 'vocab',
                value: count(vocab.mastered) + '/' + count(vocab.total),
                label: 'dash.vocab.label',
                meta: 'dash.vocab.meta',
                params: { count: Math.max(0, count(vocab.learned) - count(vocab.mastered)) }
            });
        }
        if (vocab && vocab.available) mark(vocab.days);

        var grammar = facts.grammar;
        if (grammar && grammar.available && Array.isArray(grammar.lessons) && grammar.lessons.length) {
            var progress = grammar.progress || {};
            var tried = grammar.lessons.filter(function (lesson) { return progress[lesson.id]; });
            var percent = tried.length
                ? Math.round(tried.reduce(function (sum, lesson) {
                    var entry = progress[lesson.id];
                    return sum + (count(entry.bestScore) / (count(entry.total) || 1));
                }, 0) / tried.length * 100)
                : null;
            tiles.push({
                kind: 'grammar',
                value: tried.length + '/' + grammar.lessons.length,
                label: 'dash.grammar.label',
                meta: percent === null ? 'dash.grammar.metaEmpty' : 'dash.grammar.meta',
                params: { percent: percent }
            });
            mark(collectDays(tried.map(function (lesson) { return progress[lesson.id].completedAt; }), now));
        }

        var practice = facts.practice;
        if (practice && practice.available) {
            tiles.push({
                kind: 'practice',
                value: String(count(practice.thisWeek)),
                label: 'dash.practice.label',
                meta: 'dash.practice.meta',
                params: { count: count(practice.lastWeek) }
            });
            mark(practice.days);
        }

        var todayKey = localDateKey(now);
        var week = recentDayKeys(now, WEEK_DAYS).map(function (key) {
            return { key: key, active: !!activeDays[key], today: key === todayKey };
        });
        var activeCount = week.filter(function (day) { return day.active; }).length;
        return { tiles: tiles, week: week, activeCount: activeCount };
    }

    var DASH_FALLBACK = {
        'dash.vocab.label': 'Words mastered',
        'dash.vocab.meta': 'Still learning: {count}',
        'dash.grammar.label': 'Grammar lessons tried',
        'dash.grammar.meta': 'Average best score: {percent}%',
        'dash.grammar.metaEmpty': 'No lesson tried yet',
        'dash.practice.label': 'Tests in the last 7 days',
        'dash.practice.meta': 'The 7 days before: {count}'
    };

    function dashText(key, params) {
        switch (key) {
            case 'dash.vocab.label': return dpT('dash.vocab.label', params, DASH_FALLBACK[key]);
            case 'dash.vocab.meta': return dpT('dash.vocab.meta', params, DASH_FALLBACK[key]);
            case 'dash.grammar.label': return dpT('dash.grammar.label', params, DASH_FALLBACK[key]);
            case 'dash.grammar.meta': return dpT('dash.grammar.meta', params, DASH_FALLBACK[key]);
            case 'dash.grammar.metaEmpty': return dpT('dash.grammar.metaEmpty', params, DASH_FALLBACK[key]);
            case 'dash.practice.label': return dpT('dash.practice.label', params, DASH_FALLBACK[key]);
            case 'dash.practice.meta': return dpT('dash.practice.meta', params, DASH_FALLBACK[key]);
            default: return key;
        }
    }

    function weekdayLabel(key) {
        var parts = key.split('-');
        var day = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12).getDay();
        switch (day) {
            case 0: return dpT('common.weekdayShort.0', null, 'Sun');
            case 1: return dpT('common.weekdayShort.1', null, 'Mon');
            case 2: return dpT('common.weekdayShort.2', null, 'Tue');
            case 3: return dpT('common.weekdayShort.3', null, 'Wed');
            case 4: return dpT('common.weekdayShort.4', null, 'Thu');
            case 5: return dpT('common.weekdayShort.5', null, 'Fri');
            default: return dpT('common.weekdayShort.6', null, 'Sat');
        }
    }

    function renderProgress(progress) {
        if (!progress || !progress.tiles.length) return '';
        var tiles = progress.tiles.map(function (tile) {
            return '<div class="daily-dash-tile" data-dash-kind="' + escapeHtml(tile.kind) + '">'
                + '<span class="daily-dash-value">' + escapeHtml(tile.value) + '</span>'
                + '<span class="daily-dash-label">' + escapeHtml(dashText(tile.label, tile.params)) + '</span>'
                + '<span class="daily-dash-meta">' + escapeHtml(dashText(tile.meta, tile.params)) + '</span>'
                + '</div>';
        }).join('');
        var weekLabel = dpT('dash.week', { count: progress.activeCount }, 'Studied on {count} of the last 7 days');
        var days = progress.week.map(function (day) {
            return '<li class="daily-dash-day' + (day.active ? ' is-active' : '') + (day.today ? ' is-today' : '') + '">'
                + '<span class="daily-dash-dot" aria-hidden="true"></span>'
                + '<span class="daily-dash-day-name">' + escapeHtml(weekdayLabel(day.key)) + '</span></li>';
        }).join('');
        return '<div class="daily-dash">'
            + '<h4 class="daily-dash-title">' + escapeHtml(dpT('dash.title', null, 'Learning progress')) + '</h4>'
            + '<div class="daily-dash-tiles">' + tiles + '</div>'
            + '<div class="daily-dash-week"><span class="daily-dash-week-label">' + escapeHtml(weekLabel) + '</span>'
            + '<ul class="daily-dash-days" aria-label="' + escapeHtml(weekLabel) + '">' + days + '</ul></div>'
            + '<button type="button" class="btn btn-secondary daily-dash-records" data-plan-action="open-records">'
            + escapeHtml(dpT('dash.records', null, 'See test statistics')) + '</button>'
            + '</div>';
    }

    function openRecords() {
        if (global.app && typeof global.app.navigateToView === 'function') global.app.navigateToView('practice');
        return Promise.resolve();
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
                container.innerHTML = renderPlan(plan) + renderProgress(buildProgress(facts, now));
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
                                : action === 'open-records' ? openRecords()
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

    DailyPlanCard._internals = { buildPlan: buildPlan, buildProgress: buildProgress, summarizeWords: summarizeWords, renderPlan: renderPlan, renderProgress: renderProgress, collectFacts: collectFacts, localDateKey: localDateKey, recentDayKeys: recentDayKeys };
    global.DailyPlanCard = DailyPlanCard;
})(typeof window !== 'undefined' ? window : globalThis);
