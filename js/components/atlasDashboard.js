/* Overview dashboard: a grid of colored cards at the top of the overview page.
 *
 * render(container, data) draws every card; any part of `data` that is
 * missing shows a placeholder. collect() reads the learner's own data:
 *   - practice records (AppData.practice) for the streak, calendar and skills;
 *   - vocabulary words (VocabStore or AppData.vocab) for the memory buckets;
 *   - one AppData goal, id GOAL_ID, for the target band and test date, so both
 *     travel with backups.
 *
 * data = {
 *   targetBand: number|null,
 *   streak: { days: number, week: [{ key: 'YYYY-MM-DD', active: bool }] },
 *   activeDays: ['YYYY-MM-DD', ...],          // days with a finished test
 *   vocab: { solid, fuzzy, shaky, fresh },    // word counts by memory strength
 *   examDate: 'YYYY-MM-DD'|null,
 *   skills: { listening: { band, count }, reading: { band, count } }
 * }
 */
(function initAtlasDashboard(global) {
    'use strict';

    var state = { lastData: null, editing: null, sequence: 0, bound: null };

    function atlasT(key, params, fallback) {
        var i18n = global.AppI18n;
        if (i18n && typeof i18n.t === 'function') return i18n.t(key, params, fallback);
        var template = String(fallback == null ? key : fallback);
        if (!params) return template;
        return template.replace(/\{(\w+)\}/g, function (match, name) {
            return params[name] != null ? String(params[name]) : match;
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

    function htmlLang() {
        var i18n = global.AppI18n;
        try {
            if (i18n && typeof i18n.getLocaleInfo === 'function') return i18n.getLocaleInfo().htmlLang || 'vi';
            if (i18n && typeof i18n.getLocale === 'function') return i18n.getLocale();
        } catch (_) { /* fall through */ }
        return 'vi';
    }

    function pad(value) {
        return value < 10 ? '0' + value : String(value);
    }

    function dateKey(date) {
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    }

    function formatDate(date, options) {
        try {
            return new Intl.DateTimeFormat(htmlLang(), options).format(date);
        } catch (_) {
            return dateKey(date);
        }
    }

    // Monday-first week that contains `now`.
    function weekDays(now) {
        var monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7), 12);
        var days = [];
        for (var i = 0; i < 7; i += 1) {
            days.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12));
        }
        return days;
    }

    function monthCells(now) {
        var first = new Date(now.getFullYear(), now.getMonth(), 1, 12);
        var count = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        var lead = (first.getDay() + 6) % 7;
        var cells = [];
        for (var i = 0; i < lead; i += 1) cells.push(null);
        for (var day = 1; day <= count; day += 1) cells.push(new Date(now.getFullYear(), now.getMonth(), day, 12));
        return cells;
    }

    function daysUntil(isoDate, now) {
        var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
        if (!match) return null;
        var target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
        var today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
        return Math.round((target - today) / 86400000);
    }

    function isNumber(value) {
        return typeof value === 'number' && isFinite(value);
    }


    var GOAL_ID = 'ielts-plan';
    var DEFAULT_MASTERY_COUNT = 4;
    var RECENT_FOR_BAND = 10;
    var BAND_CHOICES = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

    // Widely published IELTS Academic conversion tables: lowest raw score
    // (out of 40) for each band. Used only to give an estimate.
    var BAND_TABLE = {
        listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]],
        reading: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]]
    };

    function estimateBand(skill, ratio) {
        var table = BAND_TABLE[skill];
        if (!table || !isNumber(ratio)) return null;
        var raw = Math.round(Math.max(0, Math.min(1, ratio)) * 40);
        for (var i = 0; i < table.length; i += 1) {
            if (raw >= table[i][0]) return table[i][1];
        }
        return 2;
    }

    function recordTime(record) {
        var value = record && (record.completedAt || record.endTime || record.timestamp || record.date);
        if (!value) return null;
        var date = value instanceof Date ? value : new Date(value);
        return isNaN(date.getTime()) ? null : date;
    }

    function recordSkill(record) {
        var type = String((record && (record.type || (record.metadata && record.metadata.type))) || '').toLowerCase();
        type = type.replace(/-suite$/, '');
        return type === 'reading' || type === 'listening' ? type : null;
    }

    function recordRatio(record) {
        if (!record) return null;
        var total = Number(record.totalQuestions) || 0;
        if (total > 0) return (Number(record.correctAnswers) || 0) / total;
        var accuracy = Number(record.accuracy);
        return isFinite(accuracy) && accuracy > 0 ? Math.min(1, accuracy) : null;
    }

    // Consecutive days with practice, ending today or, if today has none yet, yesterday.
    function streakDays(daySet, now) {
        var cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
        if (!daySet[dateKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
        var days = 0;
        while (daySet[dateKey(cursor)]) {
            days += 1;
            cursor.setDate(cursor.getDate() - 1);
        }
        return days;
    }

    function summarizePractice(records, now) {
        var list = Array.isArray(records) ? records : [];
        var source = global.PracticeRecordSource;
        if (source && typeof source.filterRealPracticeRecords === 'function') {
            list = source.filterRealPracticeRecords(list);
        }
        var daySet = {};
        var bySkill = { listening: [], reading: [] };
        list.forEach(function (record) {
            var time = recordTime(record);
            if (!time) return;
            daySet[dateKey(time)] = true;
            var skill = recordSkill(record);
            if (skill) bySkill[skill].push({ time: time, ratio: recordRatio(record) });
        });
        var monthPrefix = dateKey(now).slice(0, 8);
        var skills = {};
        Object.keys(bySkill).forEach(function (skill) {
            var entries = bySkill[skill].sort(function (a, b) { return b.time - a.time; });
            var scored = entries.filter(function (entry) { return isNumber(entry.ratio); }).slice(0, RECENT_FOR_BAND);
            var average = scored.length
                ? scored.reduce(function (sum, entry) { return sum + entry.ratio; }, 0) / scored.length
                : null;
            skills[skill] = { count: entries.length, band: average === null ? null : estimateBand(skill, average), estimated: true };
        });
        return {
            streak: {
                days: streakDays(daySet, now),
                week: weekDays(now).map(function (day) { return { key: dateKey(day), active: !!daySet[dateKey(day)] }; })
            },
            activeDays: Object.keys(daySet).filter(function (key) { return key.indexOf(monthPrefix) === 0; }).sort(),
            skills: skills
        };
    }

    // Same rules as the vocabulary list and today's plan: a word is learned once
    // reviewed and mastered after `masteryCount` right answers.
    function summarizeVocab(words, now, masteryCount) {
        var mastery = Number(masteryCount) > 0 ? Number(masteryCount) : DEFAULT_MASTERY_COUNT;
        var counts = { solid: 0, fuzzy: 0, shaky: 0, fresh: 0 };
        (Array.isArray(words) ? words : []).forEach(function (word) {
            if (!word) return;
            var correct = Number(word.correctCount || 0);
            if (!word.lastReviewed && correct <= 0) { counts.fresh += 1; return; }
            if (correct >= mastery) { counts.solid += 1; return; }
            var next = word.nextReview ? new Date(word.nextReview) : null;
            if (next && !isNaN(next.getTime()) && next > now) counts.fuzzy += 1;
            else counts.shaky += 1;
        });
        return counts;
    }

    function settle(task) {
        return Promise.resolve().then(task).catch(function (error) {
            if (global.console && typeof global.console.warn === 'function') global.console.warn('[AtlasDashboard]', error);
            return null;
        });
    }

    function readPractice(now) {
        var practice = global.AppData && global.AppData.practice;
        if (!practice || typeof practice.list !== 'function') return Promise.resolve(null);
        return Promise.resolve(practice.list({ projection: 'light' })).then(function (records) {
            return summarizePractice(records, now);
        });
    }

    function readVocab(now) {
        var store = global.VocabStore;
        if (store && typeof store.getWords === 'function') {
            var config = typeof store.getConfig === 'function' ? store.getConfig() : null;
            return Promise.resolve(typeof store.init === 'function' ? store.init() : null).then(function () {
                return summarizeVocab(store.getWords(), now, config && config.masteryCount);
            });
        }
        var vocab = global.AppData && global.AppData.vocab;
        if (!vocab || typeof vocab.listWords !== 'function') return Promise.resolve(null);
        return Promise.all([
            vocab.listWords(),
            typeof vocab.getConfig === 'function' ? vocab.getConfig() : null
        ]).then(function (parts) {
            var result = parts[0];
            var words = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
            return summarizeVocab(words, now, parts[1] && parts[1].masteryCount);
        });
    }

    function readGoal() {
        var goals = global.AppData && global.AppData.goals;
        if (!goals || typeof goals.list !== 'function') return Promise.resolve(null);
        return Promise.resolve(goals.list()).then(function (result) {
            var items = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
            for (var i = 0; i < items.length; i += 1) {
                if (items[i] && items[i].id === GOAL_ID) return items[i];
            }
            return null;
        });
    }

    function normalizeBand(value) {
        var band = Number(value);
        return BAND_CHOICES.indexOf(band) !== -1 ? band : null;
    }

    function normalizeExamDate(value) {
        return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : null;
    }

    function saveGoal(patch) {
        var goals = global.AppData && global.AppData.goals;
        if (!goals || typeof goals.save !== 'function') return Promise.reject(new Error('AppData.goals is unavailable'));
        return readGoal().then(function (current) {
            var next = Object.assign({ id: GOAL_ID, kind: 'ielts-plan', targetBand: null, examDate: null }, current || {}, patch, {
                id: GOAL_ID,
                updatedAt: new Date().toISOString()
            });
            next.targetBand = normalizeBand(next.targetBand);
            next.examDate = normalizeExamDate(next.examDate);
            return goals.save(next);
        });
    }

    function collect(now) {
        now = now || new Date();
        return Promise.all([
            settle(function () { return readPractice(now); }),
            settle(function () { return readVocab(now); }),
            settle(readGoal)
        ]).then(function (parts) {
            var practice = parts[0] || {};
            var goal = parts[2] || {};
            return {
                targetBand: normalizeBand(goal.targetBand),
                examDate: normalizeExamDate(goal.examDate),
                streak: practice.streak,
                activeDays: practice.activeDays,
                skills: practice.skills,
                vocab: parts[1]
            };
        });
    }

    function editButton(field, isSet) {
        return { action: 'edit-' + field, label: isSet ? atlasT('dash.edit', null, 'Change') : atlasT('dash.set', null, 'Set') };
    }

    function targetForm(data) {
        var options = '<option value="">' + escapeHtml(atlasT('dash.target.none', null, 'Not set')) + '</option>'
            + BAND_CHOICES.map(function (band) {
                return '<option value="' + band + '"' + (data.targetBand === band ? ' selected' : '') + '>' + band.toFixed(1) + '</option>';
            }).join('');
        return '<form class="atlas-card__form" data-atlas-form="target">'
            + '<label class="atlas-card__label">' + escapeHtml(atlasT('dash.target.title', null, 'Target band'))
            + '<select name="targetBand" class="atlas-card__input">' + options + '</select></label>'
            + formButtons() + '</form>';
    }

    function examForm(data) {
        return '<form class="atlas-card__form" data-atlas-form="exam">'
            + '<label class="atlas-card__label">' + escapeHtml(atlasT('dash.exam.title', null, 'Test date'))
            + '<input type="date" name="examDate" class="atlas-card__input" value="' + escapeHtml(data.examDate || '') + '"></label>'
            + formButtons() + '</form>';
    }

    function formButtons() {
        return '<div class="atlas-card__actions">'
            + '<button type="submit" class="atlas-card__save">' + escapeHtml(atlasT('dash.save', null, 'Save')) + '</button>'
            + '<button type="button" class="atlas-card__link" data-atlas-action="cancel">' + escapeHtml(atlasT('dash.cancel', null, 'Cancel')) + '</button>'
            + '</div>';
    }

    function card(kind, title, body, link) {
        var head = '<div class="atlas-card__head"><h3 class="atlas-card__title">' + escapeHtml(title) + '</h3>'
            + (link ? '<button type="button" class="atlas-card__link" '
                + (/^edit-/.test(link.action) ? 'data-atlas-action="' : 'data-shell-action="') + escapeHtml(link.action) + '">'
                + escapeHtml(link.label) + '</button>' : '')
            + '</div>';
        return '<article class="atlas-card atlas-card--' + kind + '" data-atlas-card="' + kind + '">' + head + body + '</article>';
    }

    function valueHtml(value, unit) {
        return '<div class="atlas-card__value">' + escapeHtml(value)
            + (unit ? '<span class="atlas-card__unit">' + escapeHtml(unit) + '</span>' : '') + '</div>';
    }

    function hint(text) {
        return '<p class="atlas-card__hint">' + escapeHtml(text) + '</p>';
    }

    function renderTarget(data) {
        var title = atlasT('dash.target.title', null, 'Target band');
        if (state.editing === 'target') return card('target', title, targetForm(data));
        var band = isNumber(data.targetBand) ? data.targetBand.toFixed(1) : '—';
        return card('target', title,
            valueHtml(band) + hint(isNumber(data.targetBand)
                ? atlasT('dash.target.set', null, 'Your target for the real test.')
                : atlasT('dash.target.empty', null, 'Not set yet. Choose a band to aim for.')),
            editButton('target', isNumber(data.targetBand)));
    }

    function renderStreak(data, now) {
        var streak = data.streak || {};
        var active = {};
        (streak.week || []).forEach(function (day) { if (day && day.active) active[day.key] = true; });
        var todayKey = dateKey(now);
        var dots = weekDays(now).map(function (day) {
            var key = dateKey(day);
            return '<li class="atlas-week__day' + (active[key] ? ' is-active' : '') + (key === todayKey ? ' is-today' : '') + '">'
                + '<span class="atlas-week__dot" aria-hidden="true"></span>'
                + '<span>' + escapeHtml(formatDate(day, { weekday: 'short' })) + '</span></li>';
        }).join('');
        var days = isNumber(streak.days) ? streak.days : 0;
        return card('streak', atlasT('dash.streak.title', null, 'Study streak'),
            valueHtml(String(days), atlasT('dash.streak.unit', null, 'days'))
            + '<ul class="atlas-week" aria-label="' + escapeHtml(atlasT('dash.streak.week', null, 'This week')) + '">' + dots + '</ul>',
            { action: 'stats', label: atlasT('dash.link.details', null, 'Details') });
    }

    function renderCalendar(data, now) {
        var active = {};
        (data.activeDays || []).forEach(function (key) { active[key] = true; });
        var todayKey = dateKey(now);
        var head = weekDays(now).map(function (day) {
            return '<li class="atlas-calendar__weekday" aria-hidden="true">' + escapeHtml(formatDate(day, { weekday: 'narrow' })) + '</li>';
        }).join('');
        var cells = monthCells(now).map(function (day) {
            if (!day) return '<li class="atlas-calendar__day is-blank" aria-hidden="true"></li>';
            var key = dateKey(day);
            return '<li class="atlas-calendar__day' + (active[key] ? ' is-active' : '') + (key === todayKey ? ' is-today' : '') + '">'
                + day.getDate() + '</li>';
        }).join('');
        return card('calendar', formatDate(now, { month: 'long', year: 'numeric' }),
            '<ul class="atlas-calendar">' + head + cells + '</ul>'
            + hint(atlasT('dash.calendar.hint', null, 'Green days are days you finished a test.')),
            { action: 'history', label: atlasT('dash.link.history', null, 'History') });
    }

    function renderVocab(data) {
        var vocab = data.vocab || {};
        var buckets = [
            ['solid', atlasT('dash.vocab.solid', null, 'Know well')],
            ['fuzzy', atlasT('dash.vocab.fuzzy', null, 'Fairly sure')],
            ['shaky', atlasT('dash.vocab.shaky', null, 'Unsure')],
            ['fresh', atlasT('dash.vocab.fresh', null, 'Not learned')]
        ].map(function (bucket) {
            var count = isNumber(vocab[bucket[0]]) ? String(vocab[bucket[0]]) : '—';
            return '<li class="atlas-buckets__item"><span class="atlas-buckets__count">' + escapeHtml(count) + '</span>'
                + '<span class="atlas-buckets__label">' + escapeHtml(bucket[1]) + '</span></li>';
        }).join('');
        return card('vocab', atlasT('dash.vocab.title', null, 'Vocabulary'),
            '<ul class="atlas-buckets">' + buckets + '</ul>',
            { action: 'vocab', label: atlasT('dash.link.study', null, 'Study') });
    }

    function renderExam(data, now) {
        var title = atlasT('dash.exam.title', null, 'Test date');
        if (state.editing === 'exam') return card('exam', title, examForm(data));
        var left = daysUntil(data.examDate, now);
        var body;
        if (left === null) {
            body = valueHtml('—') + hint(atlasT('dash.exam.empty', null, 'No test date yet. Add it to see a countdown.'));
        } else if (left >= 0) {
            body = valueHtml(String(left), atlasT('dash.exam.unit', null, 'days left'))
                + hint(atlasT('dash.exam.on', { date: data.examDate }, 'Test day: {date}'));
        } else {
            body = valueHtml('✓') + hint(atlasT('dash.exam.past', { date: data.examDate }, 'The test on {date} has passed.'));
        }
        return card('exam', title, body, editButton('exam', left !== null));
    }

    function renderSkills(data) {
        var skills = data.skills || {};
        function supported(name, label) {
            var info = skills[name] || {};
            var band = isNumber(info.band) ? info.band.toFixed(1) : '—';
            var meta = isNumber(info.count) && info.count > 0
                ? atlasT(isNumber(info.band) ? 'dash.skills.estimate' : 'dash.skills.count', { count: info.count },
                    isNumber(info.band) ? 'Estimated from your recent tests ({count} done)' : '{count} tests done')
                : atlasT('dash.skills.none', null, 'No tests yet');
            return '<li class="atlas-skills__item" data-skill="' + name + '"><span class="atlas-skills__name">' + escapeHtml(label) + '</span>'
                + '<span class="atlas-skills__band">' + escapeHtml(band) + '</span>'
                + '<span class="atlas-skills__meta">' + escapeHtml(meta) + '</span></li>';
        }
        function unsupported(name, label) {
            return '<li class="atlas-skills__item is-unsupported" data-skill="' + name + '"><span class="atlas-skills__name">' + escapeHtml(label) + '</span>'
                + '<span class="atlas-skills__band">—</span>'
                + '<span class="atlas-skills__meta">' + escapeHtml(atlasT('dash.skills.unsupported', null, 'Not in the app yet')) + '</span></li>';
        }
        // Skill names stay in English: they are the IELTS paper names.
        return card('skills', atlasT('dash.skills.title', null, 'Skills overview'),
            '<ul class="atlas-skills">'
            + supported('listening', 'Listening') + supported('reading', 'Reading')
            + unsupported('writing', 'Writing') + unsupported('speaking', 'Speaking')
            + '</ul>',
            { action: 'stats', label: atlasT('dash.link.details', null, 'Details') });
    }

    function render(container, data, now) {
        var d = global.document;
        var root = typeof container === 'string' ? (d && d.querySelector(container)) : container;
        if (!root) return null;
        data = data || {};
        now = now || new Date();
        root.innerHTML = renderTarget(data)
            + renderStreak(data, now)
            + renderCalendar(data, now)
            + renderVocab(data)
            + renderExam(data, now)
            + renderSkills(data);
        state.lastData = data;
        return root;
    }

    function host() {
        var d = global.document;
        return d ? d.getElementById('atlas-dashboard') : null;
    }

    // Draw at once from what is known, then again from the learner's data.
    function refresh(options) {
        options = options || {};
        var root = host();
        if (!root) return Promise.resolve(null);
        bind(root);
        var now = options.now || new Date();
        render(root, state.lastData, now);
        var sequence = ++state.sequence;
        return collect(now).then(function (data) {
            if (sequence !== state.sequence) return null;
            return render(root, data, now);
        });
    }

    function readForm(form) {
        var field = form.getAttribute('data-atlas-form');
        var input = form.querySelector(field === 'target' ? '[name="targetBand"]' : '[name="examDate"]');
        var value = input ? input.value : '';
        return field === 'target' ? { targetBand: value === '' ? null : Number(value) } : { examDate: value || null };
    }

    function bind(root) {
        if (state.bound === root) return;
        state.bound = root;
        root.addEventListener('click', function (event) {
            var button = event.target && event.target.closest ? event.target.closest('[data-atlas-action]') : null;
            if (!button) return;
            event.preventDefault();
            var action = button.getAttribute('data-atlas-action');
            state.editing = action === 'edit-target' ? 'target' : action === 'edit-exam' ? 'exam' : null;
            render(root, state.lastData);
            var field = root.querySelector('.atlas-card__input');
            if (field && typeof field.focus === 'function') field.focus();
        });
        root.addEventListener('submit', function (event) {
            var form = event.target && event.target.closest ? event.target.closest('[data-atlas-form]') : null;
            if (!form) return;
            event.preventDefault();
            var patch = readForm(form);
            saveGoal(patch).then(function () {
                state.editing = null;
                state.lastData = Object.assign({}, state.lastData, {
                    targetBand: 'targetBand' in patch ? normalizeBand(patch.targetBand) : (state.lastData || {}).targetBand,
                    examDate: 'examDate' in patch ? normalizeExamDate(patch.examDate) : (state.lastData || {}).examDate
                });
                return refresh();
            }).catch(function (error) {
                if (global.console && typeof global.console.warn === 'function') global.console.warn('[AtlasDashboard] save failed:', error);
                if (typeof global.showMessage === 'function') {
                    global.showMessage(atlasT('dash.saveFailed', null, 'Could not save. Please try again.'), 'warning');
                }
            });
        });
    }

    global.AtlasDashboard = {
        render: render,
        refresh: refresh,
        collect: collect,
        _internals: {
            weekDays: weekDays, monthCells: monthCells, daysUntil: daysUntil, dateKey: dateKey,
            estimateBand: estimateBand, streakDays: streakDays, summarizePractice: summarizePractice,
            summarizeVocab: summarizeVocab, saveGoal: saveGoal, state: state, GOAL_ID: GOAL_ID
        }
    };

    // The first draw has no data yet; app.refreshOverviewData() fills it once AppData is ready.
    var d = global.document;
    if (d) {
        var start = function () { render(host(), state.lastData); };
        if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
        else start();
        d.addEventListener('app:locale-changed', start);
    }
})(typeof window !== 'undefined' ? window : globalThis);
