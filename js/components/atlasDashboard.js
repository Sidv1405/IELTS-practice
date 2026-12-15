/* Overview dashboard: a grid of colored cards at the top of the overview page.
 *
 * This is the frame. render(container, data) draws every card; any part of
 * `data` that is missing shows a placeholder, so the cards can be filled one
 * at a time from AppData later without changing the layout.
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

    var state = { lastData: null };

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

    function card(kind, title, body, link) {
        var head = '<div class="atlas-card__head"><h3 class="atlas-card__title">' + escapeHtml(title) + '</h3>'
            + (link ? '<button type="button" class="atlas-card__link" data-shell-action="' + escapeHtml(link.action) + '">'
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
        var band = isNumber(data.targetBand) ? data.targetBand.toFixed(1) : '—';
        return card('target', atlasT('dash.target.title', null, 'Target band'),
            valueHtml(band) + hint(isNumber(data.targetBand)
                ? atlasT('dash.target.set', null, 'Your target for the real test.')
                : atlasT('dash.target.empty', null, 'Not set yet. You will be able to set it here.')));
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
        var left = daysUntil(data.examDate, now);
        var body;
        if (left === null) {
            body = valueHtml('—') + hint(atlasT('dash.exam.empty', null, 'No test date yet. You will be able to set it here.'));
        } else if (left >= 0) {
            body = valueHtml(String(left), atlasT('dash.exam.unit', null, 'days left'))
                + hint(atlasT('dash.exam.on', { date: data.examDate }, 'Test day: {date}'));
        } else {
            body = valueHtml('✓') + hint(atlasT('dash.exam.past', { date: data.examDate }, 'The test on {date} has passed.'));
        }
        return card('exam', atlasT('dash.exam.title', null, 'Test date'), body);
    }

    function renderSkills(data) {
        var skills = data.skills || {};
        function supported(name, label) {
            var info = skills[name] || {};
            var band = isNumber(info.band) ? info.band.toFixed(1) : '—';
            var meta = isNumber(info.count)
                ? atlasT('dash.skills.count', { count: info.count }, '{count} tests done')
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

    function refresh() {
        return render('#atlas-dashboard', state.lastData);
    }

    global.AtlasDashboard = {
        render: render,
        refresh: refresh,
        _internals: { weekDays: weekDays, monthCells: monthCells, daysUntil: daysUntil, dateKey: dateKey }
    };

    var d = global.document;
    if (d) {
        var start = function () { refresh(); };
        if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start);
        else start();
        d.addEventListener('app:locale-changed', start);
    }
})(typeof window !== 'undefined' ? window : globalThis);
