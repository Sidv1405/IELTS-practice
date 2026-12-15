(function initGrammarLessonsView(global) {
    'use strict';

    // Grammar lessons explained in Vietnamese. The lesson text lives in
    // assets/lessons/grammar_vi.lessons.js (data, loaded on demand); this file
    // only renders it. Interface strings go through AppI18n.

    var PROGRESS_KEY = 'ielts-vi.grammar.progress';
    var LESSON_SCRIPT = 'assets/lessons/grammar_vi.lessons.js';
    var DEFAULT_CONTENT_LOCALE = 'vi-VN';

    function glT(key, params, fallback) {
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

    function activeLocale() {
        var i18n = global && global.AppI18n;
        return i18n && typeof i18n.getLocale === 'function' ? String(i18n.getLocale() || '') : '';
    }

    function readProgress() {
        try {
            var raw = global.localStorage && global.localStorage.getItem(PROGRESS_KEY);
            var parsed = raw ? JSON.parse(raw) : {};
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (_) {
            return {};
        }
    }

    function writeProgress(progress) {
        try {
            if (global.localStorage) global.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
            return true;
        } catch (_) {
            return false;
        }
    }

    // Picks the lesson set for the interface language. Only Vietnamese lessons
    // exist so far, so other languages get them with a note saying so.
    function resolveLessonSet() {
        var sets = global.__GRAMMAR_LESSONS__ || {};
        var locale = activeLocale();
        if (locale && sets[locale]) return { set: sets[locale], translatedForLocale: true };
        if (sets[DEFAULT_CONTENT_LOCALE]) {
            return { set: sets[DEFAULT_CONTENT_LOCALE], translatedForLocale: !locale || locale === DEFAULT_CONTENT_LOCALE };
        }
        return { set: null, translatedForLocale: false };
    }

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var doc = global.document;
            if (!doc || !doc.createElement) {
                reject(new Error('no document'));
                return;
            }
            var script = doc.createElement('script');
            script.src = src;
            script.async = true;
            script.onload = function () { resolve(); };
            script.onerror = function () {
                if (typeof script.remove === 'function') script.remove();
                reject(new Error('load failed: ' + src));
            };
            (doc.head || doc.documentElement).appendChild(script);
        });
    }

    function ensureLessons() {
        if (global.__GRAMMAR_LESSONS__ && global.__GRAMMAR_LESSONS__[DEFAULT_CONTENT_LOCALE]) {
            return Promise.resolve();
        }
        if (global.AppLazyLoader && typeof global.AppLazyLoader.ensureGroup === 'function') {
            return Promise.resolve(global.AppLazyLoader.ensureGroup('grammar-lessons'));
        }
        return loadScript(LESSON_SCRIPT);
    }

    function scoreQuiz(lesson, answers) {
        var quiz = Array.isArray(lesson && lesson.quiz) ? lesson.quiz : [];
        var correct = 0;
        quiz.forEach(function (item, index) {
            if (answers[index] === item.answer) correct += 1;
        });
        return { correct: correct, total: quiz.length };
    }

    var GrammarLessonsView = {
        containerSelector: '#grammar-root',
        state: {
            fromView: 'more',
            lessonId: null,
            answers: {},
            checked: false,
            loading: false,
            error: null
        },
        _root: null,
        _bound: false,

        open(options) {
            options = options || {};
            this.state.fromView = options.fromView || 'more';
            if (global.app && typeof global.app.navigateToView === 'function') {
                global.app.navigateToView('grammar');
            } else {
                this.activateFallbackView();
            }
            return this.mount('#grammar-view', options);
        },

        activateFallbackView() {
            var doc = global.document;
            var target = doc && doc.getElementById('grammar-view');
            if (!target) return;
            doc.querySelectorAll('.view').forEach(function (view) {
                view.classList.remove('active');
            });
            target.classList.add('active');
            target.removeAttribute('hidden');
            var moreNavBtn = doc.querySelector('.nav-btn[data-view="more"]');
            if (moreNavBtn) moreNavBtn.classList.add('active');
        },

        mount(targetSelector, options) {
            var self = this;
            options = options || {};
            if (options.fromView) this.state.fromView = options.fromView;
            if (options.lessonId) {
                this.state.lessonId = String(options.lessonId);
                this.state.answers = {};
                this.state.checked = false;
            }
            var doc = global.document;
            var view = doc && doc.querySelector(targetSelector || '#grammar-view');
            if (!view) return Promise.resolve();
            view.removeAttribute('hidden');
            var root = view.querySelector(this.containerSelector);
            if (!root) {
                root = doc.createElement('div');
                root.id = 'grammar-root';
                root.className = 'grammar-view-shell';
                view.appendChild(root);
            }
            if (this._root !== root) {
                this._root = root;
                this._bound = false;
            }
            this.bind();
            this.state.loading = true;
            this.state.error = null;
            this.render();
            return ensureLessons().then(function () {
                self.state.loading = false;
                self.render();
            }).catch(function (error) {
                self.state.loading = false;
                self.state.error = error;
                self.render();
            });
        },

        bind() {
            var self = this;
            if (!this._root || this._bound) return;
            this._bound = true;
            this._root.addEventListener('click', function (event) {
                var target = event.target && event.target.closest ? event.target.closest('[data-grammar-action]') : null;
                if (!target) return;
                var action = target.getAttribute('data-grammar-action');
                if (action === 'open-lesson') {
                    self.openLesson(target.getAttribute('data-lesson-id'));
                } else if (action === 'back-to-list') {
                    self.openLesson(null);
                } else if (action === 'back-to-more') {
                    self.leave();
                } else if (action === 'check-quiz') {
                    self.checkQuiz();
                } else if (action === 'retry-quiz') {
                    self.state.answers = {};
                    self.state.checked = false;
                    self.render();
                }
            });
            this._root.addEventListener('change', function (event) {
                var input = event.target;
                if (!input || input.type !== 'radio' || !input.name || input.name.indexOf('grammar-q-') !== 0) return;
                if (self.state.checked) return;
                self.state.answers[Number(input.name.slice('grammar-q-'.length))] = Number(input.value);
            });
        },

        leave() {
            var fromView = this.state.fromView || 'more';
            if (global.app && typeof global.app.navigateToView === 'function') {
                global.app.navigateToView(fromView);
                return;
            }
            var doc = global.document;
            var grammarView = doc && doc.getElementById('grammar-view');
            var back = doc && doc.getElementById(fromView + '-view');
            if (grammarView) grammarView.classList.remove('active');
            if (back) back.classList.add('active');
        },

        openLesson(lessonId) {
            this.state.lessonId = lessonId || null;
            this.state.answers = {};
            this.state.checked = false;
            this.render();
            if (this._root && typeof this._root.scrollIntoView === 'function') {
                this._root.scrollIntoView({ block: 'start' });
            }
        },

        findLesson(lessonId) {
            var resolved = resolveLessonSet();
            var lessons = resolved.set && Array.isArray(resolved.set.lessons) ? resolved.set.lessons : [];
            for (var i = 0; i < lessons.length; i += 1) {
                if (lessons[i].id === lessonId) return lessons[i];
            }
            return null;
        },

        checkQuiz() {
            var lesson = this.findLesson(this.state.lessonId);
            if (!lesson) return;
            var result = scoreQuiz(lesson, this.state.answers);
            this.state.checked = true;
            var progress = readProgress();
            var previous = progress[lesson.id] || {};
            progress[lesson.id] = {
                bestScore: Math.max(Number(previous.bestScore) || 0, result.correct),
                total: result.total,
                lastScore: result.correct,
                completedAt: new Date().toISOString()
            };
            writeProgress(progress);
            this.render();
        },

        render() {
            if (!this._root) return;
            if (this.state.loading) {
                this._root.innerHTML = '<div class="grammar-status">' + escapeHtml(glT('grammar.loading', null, 'Loading lessons…')) + '</div>';
                return;
            }
            var resolved = resolveLessonSet();
            if (this.state.error || !resolved.set) {
                this._root.innerHTML = this.renderHeader(false)
                    + '<div class="grammar-status grammar-status--error">'
                    + escapeHtml(glT('grammar.loadFailed', null, 'Could not load the grammar lessons. Please try again.'))
                    + '</div>';
                return;
            }
            var lesson = this.state.lessonId ? this.findLesson(this.state.lessonId) : null;
            this._root.innerHTML = lesson
                ? this.renderLesson(lesson, resolved)
                : this.renderList(resolved);
        },

        renderHeader(inLesson) {
            var backAction = inLesson ? 'back-to-list' : 'back-to-more';
            var backLabel = inLesson
                ? glT('grammar.backToList', null, 'All lessons')
                : glT('grammar.backToMore', null, 'Back');
            return '<header class="grammar-header">'
                + '<button type="button" class="shui-glass-btn grammar-back-btn" data-grammar-action="' + backAction + '">'
                + '<span aria-hidden="true">←</span><span>' + escapeHtml(backLabel) + '</span></button>'
                + '<h2 class="grammar-title">' + escapeHtml(glT('grammar.title', null, 'Grammar lessons')) + '</h2>'
                + '</header>';
        },

        renderContentNote(resolved) {
            var parts = [];
            if (!resolved.translatedForLocale) {
                parts.push(escapeHtml(glT('grammar.contentLanguageNote', null, 'These lessons are written in Vietnamese.')));
            }
            var source = resolved.set && resolved.set.source;
            if (source && source.name) {
                parts.push(escapeHtml(glT('grammar.source', { name: source.name, license: source.license || '' }, 'Source: {name} ({license})')));
            }
            return parts.length ? '<p class="grammar-note">' + parts.join(' · ') + '</p>' : '';
        },

        renderList(resolved) {
            var progress = readProgress();
            var lessons = Array.isArray(resolved.set.lessons) ? resolved.set.lessons : [];
            var done = lessons.filter(function (lesson) { return progress[lesson.id]; }).length;
            var cards = lessons.map(function (lesson) {
                var record = progress[lesson.id];
                var badge = record
                    ? '<span class="grammar-badge grammar-badge--done">'
                        + escapeHtml(glT('grammar.bestScore', { score: record.bestScore, total: record.total }, 'Best: {score}/{total}'))
                        + '</span>'
                    : '';
                return '<button type="button" class="grammar-card" data-grammar-action="open-lesson" data-lesson-id="' + escapeHtml(lesson.id) + '">'
                    + '<span class="grammar-card-meta"><span class="grammar-badge">' + escapeHtml(lesson.level || '') + '</span>'
                    + (lesson.skill ? '<span class="grammar-card-skill">' + escapeHtml(lesson.skill) + '</span>' : '')
                    + badge + '</span>'
                    + '<span class="grammar-card-title">' + escapeHtml(lesson.title) + '</span>'
                    + '<span class="grammar-card-summary">' + escapeHtml(lesson.summary || '') + '</span>'
                    + '</button>';
            }).join('');
            return this.renderHeader(false)
                + '<p class="grammar-progress">' + escapeHtml(glT('grammar.progress', { done: done, total: lessons.length }, 'Completed {done} of {total} lessons')) + '</p>'
                + '<div class="grammar-list">' + cards + '</div>'
                + this.renderContentNote(resolved);
        },

        renderLesson(lesson, resolved) {
            var self = this;
            var sections = (lesson.sections || []).map(function (section) {
                var examples = (section.examples || []).map(function (example) {
                    return '<li class="grammar-example"><span class="grammar-example-en" lang="en">' + escapeHtml(example.en) + '</span>'
                        + '<span class="grammar-example-vi" lang="vi">' + escapeHtml(example.vi) + '</span></li>';
                }).join('');
                return '<section class="grammar-section"><h4>' + escapeHtml(section.heading) + '</h4>'
                    + '<p>' + escapeHtml(section.body) + '</p>'
                    + (examples ? '<ul class="grammar-examples">' + examples + '</ul>' : '')
                    + '</section>';
            }).join('');
            var mistakes = (lesson.mistakes || []).map(function (item) {
                return '<li class="grammar-mistake">'
                    + '<span class="grammar-mistake-wrong" lang="en"><span class="grammar-mark" aria-hidden="true">✗</span> ' + escapeHtml(item.wrong) + '</span>'
                    + '<span class="grammar-mistake-right" lang="en"><span class="grammar-mark" aria-hidden="true">✓</span> ' + escapeHtml(item.right) + '</span>'
                    + '<span class="grammar-mistake-note">' + escapeHtml(item.note) + '</span></li>';
            }).join('');
            return this.renderHeader(true)
                + '<article class="grammar-lesson">'
                + '<h3 class="grammar-lesson-title">' + escapeHtml(lesson.title) + '</h3>'
                + '<p class="grammar-lesson-summary">' + escapeHtml(lesson.summary || '') + '</p>'
                + sections
                + (mistakes ? '<section class="grammar-section"><h4>' + escapeHtml(glT('grammar.commonMistakes', null, 'Common mistakes')) + '</h4><ul class="grammar-mistakes">' + mistakes + '</ul></section>' : '')
                + self.renderQuiz(lesson)
                + '</article>'
                + this.renderContentNote(resolved);
        },

        renderQuiz(lesson) {
            var quiz = Array.isArray(lesson.quiz) ? lesson.quiz : [];
            if (!quiz.length) return '';
            var state = this.state;
            var items = quiz.map(function (item, index) {
                var chosen = state.answers[index];
                var options = item.options.map(function (option, optionIndex) {
                    var classes = ['grammar-option'];
                    if (state.checked && optionIndex === item.answer) classes.push('is-correct');
                    if (state.checked && optionIndex === chosen && chosen !== item.answer) classes.push('is-wrong');
                    return '<label class="' + classes.join(' ') + '"><input type="radio" name="grammar-q-' + index + '" value="' + optionIndex + '"'
                        + (chosen === optionIndex ? ' checked' : '') + (state.checked ? ' disabled' : '') + '>'
                        + '<span lang="en">' + escapeHtml(option) + '</span></label>';
                }).join('');
                var explanation = state.checked
                    ? '<p class="grammar-explain">' + escapeHtml(item.explain || '') + '</p>'
                    : '';
                return '<li class="grammar-question"><p class="grammar-question-text" lang="en">' + escapeHtml(item.question) + '</p>'
                    + '<div class="grammar-options">' + options + '</div>' + explanation + '</li>';
            }).join('');
            var footer;
            if (state.checked) {
                var result = scoreQuiz(lesson, state.answers);
                footer = '<p class="grammar-score">' + escapeHtml(glT('grammar.score', { score: result.correct, total: result.total }, 'You got {score}/{total} right')) + '</p>'
                    + '<button type="button" class="btn btn-secondary" data-grammar-action="retry-quiz">' + escapeHtml(glT('grammar.retry', null, 'Try again')) + '</button>';
            } else {
                footer = '<button type="button" class="btn btn-primary" data-grammar-action="check-quiz">' + escapeHtml(glT('grammar.check', null, 'Check answers')) + '</button>';
            }
            return '<section class="grammar-section grammar-quiz"><h4>' + escapeHtml(glT('grammar.practice', null, 'Practice')) + '</h4>'
                + '<ol class="grammar-questions">' + items + '</ol>'
                + '<div class="grammar-quiz-footer">' + footer + '</div></section>';
        }
    };

    GrammarLessonsView._internals = { scoreQuiz: scoreQuiz, resolveLessonSet: resolveLessonSet, readProgress: readProgress, PROGRESS_KEY: PROGRESS_KEY };
    global.GrammarLessonsView = GrammarLessonsView;
})(typeof window !== 'undefined' ? window : globalThis);
